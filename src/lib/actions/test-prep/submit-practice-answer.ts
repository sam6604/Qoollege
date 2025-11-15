"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function submitPracticeAnswer(
  practiceSessionId: string,
  questionId: string,
  userAnswer: number[]
) {
  return tryCatch((async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });
    if (!session) throw new Error("Unauthorized");
    
    // Check if already skipped or answered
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
    
    if (existing.isSkipped) {
      throw new Error("Cannot answer question after revealing explanation/answer");
    }
    
    // Prevent duplicate submissions - if already answered, return the existing result
    if (existing.userAnswer !== null) {
      // Get correct answer to return feedback
      const [question] = await db
        .select()
        .from(schema.questions)
        .where(eq(schema.questions.id, questionId));
      
      if (!question) {
        throw new Error("Question not found");
      }
      
      const content = question.content as any;
      const correctAnswer = content.correct_answer as number[];
      
      return {
        isCorrect: existing.isCorrect ?? false,
        correctAnswer,
        explanation: content.explanation || null,
      };
    }
    
    // Get correct answer
    const [question] = await db
      .select()
      .from(schema.questions)
      .where(eq(schema.questions.id, questionId));
    
    if (!question) {
      throw new Error("Question not found");
    }
    
    const content = question.content as any;
    const correctAnswer = content.correct_answer as number[];
    
    // Evaluate correctness - sort once and compare directly
    const sortedUserAnswer = [...userAnswer].sort();
    const sortedCorrectAnswer = [...correctAnswer].sort();
    
    const isCorrect = 
      sortedUserAnswer.length === sortedCorrectAnswer.length &&
      sortedUserAnswer.every((val, idx) => val === sortedCorrectAnswer[idx]);
    
    // Update practiceQuestionDetails
    await db
      .update(schema.practiceQuestionDetails)
      .set({
        userAnswer,
        isCorrect,
        answeredAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId),
          eq(schema.practiceQuestionDetails.questionId, questionId)
        )
      );
    
    // Update session totals
    if (isCorrect) {
      await db
        .update(schema.practiceSessions)
        .set({
          questionsAttempted: sql`${schema.practiceSessions.questionsAttempted} + 1`,
          questionsCorrect: sql`${schema.practiceSessions.questionsCorrect} + 1`,
        })
        .where(eq(schema.practiceSessions.id, practiceSessionId));
    } else {
      await db
        .update(schema.practiceSessions)
        .set({
          questionsAttempted: sql`${schema.practiceSessions.questionsAttempted} + 1`,
          questionsIncorrect: sql`${schema.practiceSessions.questionsIncorrect} + 1`,
        })
        .where(eq(schema.practiceSessions.id, practiceSessionId));
    }
    
    return {
      isCorrect,
      correctAnswer,
      explanation: content.explanation || null,
    };
  })());
}

