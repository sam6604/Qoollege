"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { PIQObject } from "./types";

/**
 * Error handling wrapper for server actions
 */
export async function withErrorHandling<T>(
  operation: () => Promise<T>
): Promise<{ success: true; data: T } | { success: false; error: string }> {
  try {
    const data = await operation();
    return { success: true, data };
  } catch (error) {
    console.error("Essay Genie Action Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Add UCQ generation flags to PIQ objects
 */
export async function addUcqFlags(
  piqs: any[],
  userId: string
): Promise<PIQObject[]> {
  if (!piqs?.length) return [];

  const result: PIQObject[] = [];

  for (const piq of piqs) {
    try {
      // Check if user has a submission for this PIQ
      const submission = await db
        .select()
        .from(schema.piqSubmissions)
        .where(
          and(
            eq(schema.piqSubmissions.userId, userId),
            eq(schema.piqSubmissions.piqId, piq.id)
          )
        )
        .limit(1);

      let ucqGenerated = false;
      if (submission.length > 0) {
        // Check if UCQs have been generated for this submission
        const ucqs = await db
          .select()
          .from(schema.userContextQnas)
          .where(eq(schema.userContextQnas.piqSubmissionId, submission[0].id))
          .limit(1);
        ucqGenerated = ucqs.length > 0;
      }

      result.push({
        id: piq.id,
        university_id: piq.universityId,
        program_id: piq.programId,
        question: piq.question,
        word_limit: piq.wordLimit,
        is_active: piq.isActive,
        created_by: piq.createdBy,
        created_at: piq.createdAt,
        extra_data: piq.extraData,
        ucq_generated: ucqGenerated,
      });
    } catch (error) {
      console.error(`Error processing PIQ ${piq.id}:`, error);
      // Continue with next PIQ rather than failing entirely
      result.push({
        id: piq.id,
        university_id: piq.universityId,
        program_id: piq.programId,
        question: piq.question,
        word_limit: piq.wordLimit,
        is_active: piq.isActive,
        created_by: piq.createdBy,
        created_at: piq.createdAt,
        extra_data: piq.extraData,
        ucq_generated: false,
      });
    }
  }

  return result;
}

/**
 * Get user education data in the format expected by Gemini
 */
export async function getUserEducationData(userId: string) {
  try {
    const educations = await db
      .select()
      .from(schema.education)
      .where(eq(schema.education.ownerId, userId));

    return educations.map((edu) => ({
      graduation_year: edu.graduationYear,
      act_score: edu.act,
      currently_studying: edu.currentlyStudying,
      sat_score: edu.sat,
      cgpa: edu.cgpa,
    }));
  } catch (error) {
    console.error("Error fetching user education data:", error);
    return [];
  }
}

/**
 * Get user roles from database
 */
export async function getUserRoles(userId: string): Promise<string[]> {
  try {
    const userRoles = await db
      .select()
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, userId));

    return userRoles.map((role) => role.role);
  } catch (error) {
    console.error("Error fetching user roles:", error);
    return [];
  }
}