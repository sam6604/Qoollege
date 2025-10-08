"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { withErrorHandling, getUserRoles } from "./server-utils";
import { hasRequiredPermissions } from "./utils";
import { DashboardGroup } from "./types";

export async function getDetailedDashboardAction(user_id?: string) {
  return await withErrorHandling(async (): Promise<DashboardGroup[]> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;
    let targetUserId = currentUser.id;

    // 2. Check if user can access other user's data
    if (user_id && user_id !== currentUser.id) {
      const userRoles = await getUserRoles(currentUser.id);
      const hasPermission = hasRequiredPermissions(userRoles, [
        "SUPERUSER",
        "STAFF",
      ]);

      if (!hasPermission) {
        throw new Error("Not authorized to access other users' data");
      }
      targetUserId = user_id;
    }

    // 3. Get all PIQ submissions for the target user with related data
    const submissions = await db
      .select({
        submission: schema.piqSubmissions,
        piq: schema.piqs,
        university: schema.universities,
        program: schema.programs,
      })
      .from(schema.piqSubmissions)
      .innerJoin(schema.piqs, eq(schema.piqSubmissions.piqId, schema.piqs.id))
      .leftJoin(
        schema.universities,
        eq(schema.piqs.universityId, schema.universities.id)
      )
      .leftJoin(schema.programs, eq(schema.piqs.programId, schema.programs.id))
      .where(eq(schema.piqSubmissions.userId, targetUserId));

    if (!submissions.length) {
      return [];
    }

    // 4. Group by university and program
    const groupedData = new Map<string, DashboardGroup>();

    for (const { submission, piq, university, program } of submissions) {
      // Handle standalone PIQs (no university/program)
      const universityId = university?.id || "standalone";
      const universityName = university?.name || "General PIQs";
      const programId = program?.id || "standalone";
      const programName = program?.title || "Standalone Questions";

      const key = `${universityId}_${programId}`;

      if (!groupedData.has(key)) {
        groupedData.set(key, {
          university_id: universityId,
          university_name: universityName,
          program_id: programId,
          program_name: programName,
          piqs: [],
        });
      }

      // 5. Get UCQs for this submission
      const ucqs = await db
        .select()
        .from(schema.userContextQnas)
        .where(eq(schema.userContextQnas.piqSubmissionId, submission.id))
        .orderBy(schema.userContextQnas.createdAt);

      // 6. Get drafts for this submission
      const drafts = await db
        .select()
        .from(schema.piqDrafts)
        .where(eq(schema.piqDrafts.submissionId, submission.id))
        .orderBy(schema.piqDrafts.createdAt);

      // 7. Determine status
      let status:
        | "not_started"
        | "ucqs_generated"
        | "in_progress"
        | "ready_for_draft"
        | "completed" = "not_started";

      if (ucqs.length > 0) {
        const answeredUcqs = ucqs.filter(
          (ucq) => ucq.answer && ucq.answer.trim()
        ).length;

        if (drafts.length > 0) {
          status = "completed";
        } else if (answeredUcqs === ucqs.length && answeredUcqs > 0) {
          status = "ready_for_draft";
        } else if (answeredUcqs > 0) {
          status = "in_progress";
        } else {
          status = "ucqs_generated";
        }
      }

      // 8. Build PIQ data
      const piqData = {
        piq_id: piq.id,
        submission_id: submission.id,
        question: piq.question,
        word_limit: piq.wordLimit || undefined,
        status,
        generation_status: submission.generationStatus as
          | "processing"
          | "complete"
          | "error"
          | undefined,
        ucqs: ucqs.map((ucq) => ({
          id: ucq.id,
          question: ucq.question,
          answer: ucq.answer || undefined,
          is_answered: !!(ucq.answer && ucq.answer.trim()),
          created_at: ucq.createdAt,
          updated_at: ucq.updatedAt || undefined,
        })),
        drafts: drafts.map((draft) => ({
          id: draft.id,
          content: draft.content,
          created_at: draft.createdAt,
          word_count: draft.content.split(/\s+/).length,
        })),
        stats: {
          total_ucqs: ucqs.length,
          answered_ucqs: ucqs.filter((ucq) => ucq.answer && ucq.answer.trim())
            .length,
          total_drafts: drafts.length,
        },
      };

      groupedData.get(key)!.piqs.push(piqData);
    }

    return Array.from(groupedData.values());
  });
}
