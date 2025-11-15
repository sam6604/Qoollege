"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function getPracticeReview(practiceSessionId: string) {
  return tryCatch((async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });
    if (!session) throw new Error("Unauthorized");
    
    // Get session stats
    const [sessionStats] = await db
      .select()
      .from(schema.practiceSessions)
      .where(eq(schema.practiceSessions.id, practiceSessionId));
    
    if (!sessionStats) {
      throw new Error("Practice session not found");
    }
    
    // Get practice config
    const [practice] = await db
      .select()
      .from(schema.tests)
      .where(eq(schema.tests.id, practiceSessionId));
    
    if (!practice) {
      throw new Error("Practice test not found");
    }
    
    const config = practice.config as any;
    
    // Get all questions with details
    const questionsData = await db
      .select({
        detail: schema.practiceQuestionDetails,
        question: schema.questions,
      })
      .from(schema.practiceQuestionDetails)
      .innerJoin(
        schema.questions,
        eq(schema.practiceQuestionDetails.questionId, schema.questions.id)
      )
      .where(eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId))
      .orderBy(schema.practiceQuestionDetails.orderIndex);
    
    const questions = questionsData.map(({ detail, question }) => ({
      question_id: question.id,
      question_number: detail.orderIndex + 1,
      content: question.content,
      subject: question.subject,
      difficulty: question.difficulty,
      hint_revealed: detail.hintRevealed,
      explanation_revealed: detail.explanationRevealed,
      answer_revealed: detail.answerRevealed,
      is_skipped: detail.isSkipped,
      user_answer: detail.userAnswer,
      is_correct: detail.isCorrect,
    }));
    
    // Calculate accuracy (excluding skipped)
    const accuracyPercentage = 
      sessionStats.questionsAttempted > 0
        ? Math.round((sessionStats.questionsCorrect / sessionStats.questionsAttempted) * 100)
        : 0;
    
    return {
      sessionId: practiceSessionId,
      subjects: config.subjects,
      totalServed: sessionStats.questionsServed,
      totalAttempted: sessionStats.questionsAttempted,
      totalCorrect: sessionStats.questionsCorrect,
      totalIncorrect: sessionStats.questionsIncorrect,
      totalSkipped: sessionStats.questionsSkipped,
      accuracyPercentage,
      questions,
      completedAt: sessionStats.completedAt,
    };
  })());
}

