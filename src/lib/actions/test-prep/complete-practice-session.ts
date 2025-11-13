"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function completePracticeSession(practiceSessionId: string) {
  return tryCatch((async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });
    if (!session) throw new Error("Unauthorized");
    
    // Find all unanswered questions (not answered and not skipped)
    // userAnswer is JSON, so we check for SQL NULL
    const unansweredQuestions = await db
      .select({
        questionId: schema.practiceQuestionDetails.questionId,
      })
      .from(schema.practiceQuestionDetails)
      .where(
        and(
          eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId),
          sql`${schema.practiceQuestionDetails.userAnswer} IS NULL`,
          eq(schema.practiceQuestionDetails.isSkipped, false)
        )
      );
    
    // Mark all unanswered questions as skipped
    if (unansweredQuestions.length > 0) {
      const now = new Date().toISOString();
      
      await db
        .update(schema.practiceQuestionDetails)
        .set({
          isSkipped: true,
          skippedAt: now,
        })
        .where(
          and(
            eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId),
            sql`${schema.practiceQuestionDetails.userAnswer} IS NULL`,
            eq(schema.practiceQuestionDetails.isSkipped, false)
          )
        );
      
      // Update skipped counter
      await db
        .update(schema.practiceSessions)
        .set({
          questionsSkipped: sql`${schema.practiceSessions.questionsSkipped} + ${unansweredQuestions.length}`,
        })
        .where(eq(schema.practiceSessions.id, practiceSessionId));
    }
    
    // Mark as completed
    await db
      .update(schema.practiceSessions)
      .set({ completedAt: new Date().toISOString() })
      .where(eq(schema.practiceSessions.id, practiceSessionId));
    
    return { success: true };
  })());
}

