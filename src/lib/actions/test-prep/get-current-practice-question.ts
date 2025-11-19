"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function getCurrentPracticeQuestion(practiceSessionId: string) {
  return tryCatch((async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });
    if (!session) throw new Error("Unauthorized");
    
    // Get practice config
    const [practice] = await db
      .select()
      .from(schema.tests)
      .where(eq(schema.tests.id, practiceSessionId));
    
    if (!practice) throw new Error("Practice session not found");
    
    const config = practice.config as any;
    const maxQuestions = config.maxQuestions || 100;
    
    // Get current stats
    const [stats] = await db
      .select()
      .from(schema.practiceSessions)
      .where(eq(schema.practiceSessions.id, practiceSessionId));
    
    // Check if session is completed - redirect to results
    if (stats?.completedAt) {
      return {
        done: true,
        reason: "completed" as const
      };
    }
    
    // Get the last served question (highest orderIndex)
    const lastQuestion = await db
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
      .orderBy(sql`${schema.practiceQuestionDetails.orderIndex} DESC`)
      .limit(1);
    
    // If no questions served yet, return null (will trigger getNextPracticeQuestion)
    if (lastQuestion.length === 0) {
      return { 
        hasCurrent: false,
        shouldLoadNext: true
      };
    }
    
    const { detail, question } = lastQuestion[0];
    
    // Check if the last question is answered or skipped
    const isAnswered = detail.userAnswer !== null;
    const isSkipped = detail.isSkipped === true;
    
    // If last question is answered/skipped, check if we can serve more
    if (isAnswered || isSkipped) {
      // Check if max reached
      if (stats.questionsServed >= maxQuestions) {
        return { 
          done: true, 
          reason: "max_reached" as const
        };
      }
      // Can serve more, but need to load next
      return { 
        hasCurrent: false,
        shouldLoadNext: true
      };
    }
    
    // Return the current unanswered question
    const content = question.content as any;
    const safeContent = {
      ...content,
      hint: content.hint || null,
      correct_answer: undefined,
      explanation: undefined,
    };
    
    // Get user's answer state if answered
    let userState = null;
    if (detail.userAnswer !== null) {
      // Question was answered - get feedback
      const correctAnswer = content.correct_answer as number[];
      const isCorrect = detail.isCorrect === true;
      userState = {
        selectedOption: Array.isArray(detail.userAnswer) ? detail.userAnswer[0] : detail.userAnswer,
        answered: true,
        skipped: detail.isSkipped || false,
        feedback: {
          isCorrect,
          correctAnswer,
          explanation: content.explanation || null,
        },
        revealedHint: detail.hintRevealed ? content.hint : null,
        revealedExplanation: detail.explanationRevealed ? content.explanation : null,
      };
    } else if (detail.isSkipped) {
      // Question was skipped
      userState = {
        selectedOption: null,
        answered: false,
        skipped: true,
        feedback: null,
        revealedHint: detail.hintRevealed ? content.hint : null,
        revealedExplanation: detail.explanationRevealed ? content.explanation : null,
      };
    } else {
      // Question not answered yet - restore hint/explanation if revealed
      const correctAnswer = content.correct_answer as number[];
      userState = {
        selectedOption: null,
        answered: false,
        skipped: false,
        feedback: detail.explanationRevealed ? {
          isCorrect: false,
          correctAnswer,
          explanation: content.explanation || null,
        } : null,
        revealedHint: detail.hintRevealed ? content.hint : null,
        revealedExplanation: detail.explanationRevealed ? content.explanation : null,
      };
    }
    
    return {
      hasCurrent: true,
      shouldLoadNext: false,
      question: {
        question_id: question.id,
        question_number: detail.orderIndex + 1,
        content: safeContent,
        subject: question.subject,
        difficulty: question.difficulty,
        hint_revealed: detail.hintRevealed || false,
        explanation_revealed: detail.explanationRevealed || false,
        answer_revealed: detail.answerRevealed || false,
        is_skipped: detail.isSkipped || false,
      },
      userState,
      progress: {
        current: detail.orderIndex + 1,
        served: stats.questionsServed,
        attempted: stats.questionsAttempted,
        correct: stats.questionsCorrect,
        incorrect: stats.questionsIncorrect,
        skipped: stats.questionsSkipped,
      },
    };
  })());
}

