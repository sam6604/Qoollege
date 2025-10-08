"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, isNotNull, inArray } from "drizzle-orm";
import { withErrorHandling } from "./server-utils";
import type { essayPiq } from "@/types/essay-genie";

export interface UserPiqWithDetails {
  // PIQ Submission details
  submissionId: string;
  generationStatus: string | null;

  // PIQ details
  piqId: string;
  question: string;
  wordLimit: number | null;

  // University details (can be null for standalone PIQs)
  universityId: string | null;
  universityName: string | null;

  // Program details (can be null)
  programId: string | null;
  programName: string | null;

  // UCQ generation status
  ucqGenerated: boolean;
}

export async function getUserPiqsAction(userId?: string) {
  return await withErrorHandling(async (): Promise<UserPiqWithDetails[]> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;
    const targetUserId = userId || currentUser.id;

    // 2. Fetch user's PIQ submissions with all related data in a single query
    const userPiqs = await db
      .select({
        // PIQ Submission
        submissionId: schema.piqSubmissions.id,
        generationStatus: schema.piqSubmissions.generationStatus,

        // PIQ
        piqId: schema.piqs.id,
        question: schema.piqs.question,
        wordLimit: schema.piqs.wordLimit,

        // University (can be null)
        universityId: schema.universities.id,
        universityName: schema.universities.name,

        // Program (can be null)
        programId: schema.programs.id,
        programName: schema.programs.title,
      })
      .from(schema.piqSubmissions)
      .innerJoin(schema.piqs, eq(schema.piqSubmissions.piqId, schema.piqs.id))
      .leftJoin(
        schema.universities,
        eq(schema.piqs.universityId, schema.universities.id)
      )
      .leftJoin(schema.programs, eq(schema.piqs.programId, schema.programs.id))
      .where(
        and(
          eq(schema.piqSubmissions.userId, targetUserId),
          eq(schema.piqs.isActive, true)
        )
      )
      .orderBy(schema.piqSubmissions.id);

    // 3. Get UCQ generation status for each submission
    const submissionIds = userPiqs.map((piq) => piq.submissionId);

    let ucqStatuses: Record<string, boolean> = {};

    if (submissionIds.length > 0) {
      // Get all UCQ submissions in a single optimized query
      const ucqResults = await db
        .select({
          submissionId: schema.userContextQnas.piqSubmissionId,
        })
        .from(schema.userContextQnas)
        .where(inArray(schema.userContextQnas.piqSubmissionId, submissionIds));

      // Create a set of submission IDs that have UCQs for O(1) lookup
      const submissionsWithUcqs = new Set(
        ucqResults.map((result) => result.submissionId)
      );

      // Create the status map
      ucqStatuses = submissionIds.reduce(
        (acc, submissionId) => {
          acc[submissionId] = submissionsWithUcqs.has(submissionId);
          return acc;
        },
        {} as Record<string, boolean>
      );
    }

    // 4. Transform the results
    const result: UserPiqWithDetails[] = userPiqs.map((piq) => ({
      submissionId: piq.submissionId,
      generationStatus: piq.generationStatus,
      piqId: piq.piqId,
      question: piq.question,
      wordLimit: piq.wordLimit,
      universityId: piq.universityId,
      universityName: piq.universityName,
      programId: piq.programId,
      programName: piq.programName,
      ucqGenerated: ucqStatuses[piq.submissionId] || false,
    }));

    return result;
  });
}

// Helper function to get PIQs in the format expected by the existing components
export async function getUserPiqsForClientAction(userId?: string): Promise<{
  success: boolean;
  data: essayPiq[];
  error?: string;
}> {
  const result = await getUserPiqsAction(userId);

  if (!result.success) {
    return { success: false, error: result.error, data: [] };
  }

  // Transform to match the existing essayPiq interface
  const transformedPiqs = result.data.map((piq) => ({
    id: piq.piqId, // Keep as string since PIQ IDs are UUIDs
    universityId: piq.universityId,
    programId: piq.programId,
    question: piq.question,
    wordLimit: piq.wordLimit || 0,
    ucq_generated: piq.ucqGenerated,
    universityName: piq.universityName,
    programName: piq.programName,
  }));

  return { success: true, data: transformedPiqs };
}
