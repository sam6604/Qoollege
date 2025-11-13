"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import type { RevealType } from "@/types/test-prep";

export async function revealPracticeContent(
  practiceSessionId: string,
  questionId: string,
  revealType: RevealType
) {
  return tryCatch((async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });
    if (!session) throw new Error("Unauthorized");
    
    // Get question
    const [question] = await db
      .select()
      .from(schema.questions)
      .where(eq(schema.questions.id, questionId));
    
    if (!question) {
      throw new Error("Question not found");
    }
    
    const content = question.content as any;
    
    // Check if already answered
    const [existing] = await db
      .select()
      .from(schema.practiceQuestionDetails)
      .where(
        and(
          eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId),
          eq(schema.practiceQuestionDetails.questionId, questionId)
        )
      );
    
    if (!existing) {
      throw new Error("Question not found in practice session");
    }
    
    const isAlreadyAnswered = existing.userAnswer !== null;
    
    // HINT: reveal but don't skip
    if (revealType === "hint") {
      await db
        .update(schema.practiceQuestionDetails)
        .set({ hintRevealed: true })
        .where(
          and(
            eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId),
            eq(schema.practiceQuestionDetails.questionId, questionId)
          )
        );
      
      return {
        content: content.hint || null,
        isSkipped: false,
      };
    }
    
    // EXPLANATION or ANSWER: 
    // - If already answered: just reveal, don't mark as skipped
    // - If NOT answered: mark as skipped (prevents answering)
    if (isAlreadyAnswered) {
      // Already answered - just reveal explanation/answer, don't skip
      await db
        .update(schema.practiceQuestionDetails)
        .set({
          [revealType === "explanation" ? "explanationRevealed" : "answerRevealed"]: true,
        })
        .where(
          and(
            eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId),
            eq(schema.practiceQuestionDetails.questionId, questionId)
          )
        );
      
      return {
        content: content[revealType === "explanation" ? "explanation" : "correct_answer"],
        correctAnswer: content.correct_answer,
        explanation: content.explanation || null,
        isSkipped: false, // Not skipped because already answered
      };
    } else {
      // NOT answered yet - mark as skipped (prevents answering)
      const now = new Date().toISOString();
      
      await db
        .update(schema.practiceQuestionDetails)
        .set({
          [revealType === "explanation" ? "explanationRevealed" : "answerRevealed"]: true,
          isSkipped: true,
          skippedAt: now,
        })
        .where(
          and(
            eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId),
            eq(schema.practiceQuestionDetails.questionId, questionId)
          )
        );
      
      // Increment skipped counter
      await db
        .update(schema.practiceSessions)
        .set({ questionsSkipped: sql`${schema.practiceSessions.questionsSkipped} + 1` })
        .where(eq(schema.practiceSessions.id, practiceSessionId));
      
      return {
        content: content[revealType === "explanation" ? "explanation" : "correct_answer"],
        correctAnswer: content.correct_answer,
        explanation: content.explanation || null,
        isSkipped: true,
      };
    }
  })());
}

