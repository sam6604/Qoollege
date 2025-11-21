"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, notInArray, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { isPaidUser } from "@/lib/utils/subscription";

export async function getNextPracticeQuestion(practiceSessionId: string) {
  return tryCatch((async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });
    if (!session) throw new Error("Unauthorized");
    
    // Get user data to check subscription status
    const [userData] = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, session.user.id))
      .limit(1);
    
    const isPaid = isPaidUser(userData?.stripeSubscriptionStatus);
    
    // Get practice config
    const [practice] = await db
      .select()
      .from(schema.tests)
      .where(eq(schema.tests.id, practiceSessionId));
    
    if (!practice) throw new Error("Practice session not found");
    
    const config = practice.config as any;
    const subjects = config.subjects as string[];
    const maxQuestions = config.maxQuestions || 100;
    
    // Get already served questions from practiceQuestionDetails
    const servedQuestions = await db
      .select({
        questionId: schema.practiceQuestionDetails.questionId,
      })
      .from(schema.practiceQuestionDetails)
      .where(eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId));
    
    // Check if max reached
    if (servedQuestions.length >= maxQuestions) {
      return { 
        done: true, 
        reason: "max_reached" as const,
        isPaidUser: isPaid
      };
    }
    
    const excludeIds = servedQuestions.map(q => q.questionId);
    
    // Determine subject (50:50 balancing if both subjects)
    let targetSubject: string;
    if (subjects.length === 2) {
      // Get count per subject from already served questions
      const subjectCounts = await db
        .select({
          subject: schema.questions.subject,
          count: sql<number>`count(*)`,
        })
        .from(schema.practiceQuestionDetails)
        .innerJoin(
          schema.questions,
          eq(schema.practiceQuestionDetails.questionId, schema.questions.id)
        )
        .where(eq(schema.practiceQuestionDetails.practiceSessionId, practiceSessionId))
        .groupBy(schema.questions.subject);
      
      const ebrwCount = subjectCounts.find(sc => sc.subject === "EBRW")?.count || 0;
      const mathCount = subjectCounts.find(sc => sc.subject === "MATH")?.count || 0;
      
      // Alternate to maintain 50:50 balance
      targetSubject = ebrwCount <= mathCount ? "EBRW" : "MATH";
    } else {
      targetSubject = subjects[0].toUpperCase();
    }
    
    // Get random question NOT IN excludeIds
    const questionQuery = db
      .select()
      .from(schema.questions)
      .where(
        and(
          eq(schema.questions.testType, "SAT"),
          eq(schema.questions.subject, targetSubject as any),
          eq(schema.questions.status, "PUBLISHED"),
          excludeIds.length > 0 
            ? notInArray(schema.questions.id, excludeIds)
            : sql`true`,
          sql`${schema.questions.deletedAt} IS NULL`
        )
      )
      .orderBy(sql`RANDOM()`)
      .limit(1);
    
    const [newQuestion] = await questionQuery;
    
    if (!newQuestion) {
      return { 
        done: true, 
        reason: "no_questions_available" as const,
        isPaidUser: isPaid
      };
    }
    
    // Create practiceQuestionDetails entry
    await db.insert(schema.practiceQuestionDetails).values({
      practiceSessionId: practiceSessionId,
      questionId: newQuestion.id,
      orderIndex: servedQuestions.length,
      servedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
    
    // Increment served counter
    await db
      .update(schema.practiceSessions)
      .set({ questionsServed: sql`${schema.practiceSessions.questionsServed} + 1` })
      .where(eq(schema.practiceSessions.id, practiceSessionId));
    
    // Get current stats
    const [stats] = await db
      .select()
      .from(schema.practiceSessions)
      .where(eq(schema.practiceSessions.id, practiceSessionId));
    
    // Return question WITHOUT correct_answer (security)
    const content = newQuestion.content as any;
    const safeContent = {
      ...content,
      hint: content.hint || null, // Include hint
      correct_answer: undefined, // Remove correct answer
      explanation: undefined, // Remove explanation
    };
    
    return {
      done: false,
      question: {
        question_id: newQuestion.id,
        question_number: servedQuestions.length + 1,
        content: safeContent,
        subject: newQuestion.subject,
        difficulty: newQuestion.difficulty,
        hint_revealed: false,
        explanation_revealed: false,
        answer_revealed: false,
        is_skipped: false,
      },
      progress: {
        current: servedQuestions.length + 1,
        served: stats.questionsServed, // Fixed: Already incremented in DB, no need to add 1
        attempted: stats.questionsAttempted,
        correct: stats.questionsCorrect,
        incorrect: stats.questionsIncorrect,
        skipped: stats.questionsSkipped,
      },
      isLastQuestion: servedQuestions.length + 1 >= maxQuestions,
      isPaidUser: isPaid,
    };
  })());
}

