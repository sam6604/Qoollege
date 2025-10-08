"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";
import type {
  TestSessionResponse,
  Subject,
  UserTestStatus,
} from "@/types/test-prep";

export async function getTestResults(testId: string) {
  const result = await tryCatch(
    (async () => {
      // 1. Authenticate user
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      if (!session?.user) {
        throw new Error("Unauthorized");
      }

      const currentUser = session.user;
      if (!currentUser) {
        throw new Error("Unauthorized");
      }

      // 2. Fetch test data
      const test = await db
        .select()
        .from(schema.tests)
        .where(eq(schema.tests.id, testId))
        .limit(1)
        .then((rows) => rows[0]);

      if (!test) {
        throw new Error("Test not found");
      }

      // 3. Fetch user test data
      const userTest = await db
        .select()
        .from(schema.userTests)
        .where(
          and(
            eq(schema.userTests.testId, testId),
            eq(schema.userTests.userId, currentUser.id)
          )
        )
        .limit(1)
        .then((rows) => rows[0]);

      if (!userTest) {
        throw new Error("Test not started");
      }

      // 4. Check if test is completed
      if (userTest.status !== "COMPLETED" && userTest.status !== "EXPIRED") {
        // Return data indicating test is not ready for results
        const response: TestSessionResponse = {
          test_info: {
            test_id: testId,
            test_type: test.testType.toLowerCase() as any,
            subjects: (test.config as any)?.subjects || [],
            total_duration: test.totalDuration || 0,
            total_questions: 0,
            answered_questions: 0,
            progress_percentage: 0,
            subject_progress: [],
            time_remaining_seconds: 0,
            started_at: userTest.startedAt || null,
            current_status: userTest.status.toLowerCase() as UserTestStatus,
          },
          questions_by_subject: {},
          answered_question_ids: [],
          answered_questions_data: {},
        };
        return response;
      }

      // 5. Fetch test questions
      const testQuestions = await db
        .select({
          questionId: schema.testQuestions.questionId,
          question: {
            id: schema.questions.id,
            content: schema.questions.content,
            testType: schema.questions.testType,
            subject: schema.questions.subject,
          },
        })
        .from(schema.testQuestions)
        .innerJoin(
          schema.questions,
          eq(schema.testQuestions.questionId, schema.questions.id)
        )
        .where(eq(schema.testQuestions.testId, testId));

      // 6. Fetch user responses
      const userResponses = await db
        .select()
        .from(schema.testResponses)
        .where(
          and(
            eq(schema.testResponses.testId, testId),
            eq(schema.testResponses.userId, currentUser.id)
          )
        );

      // 7. Calculate statistics
      const totalQuestions = testQuestions.length;
      const correctAnswers = userResponses.filter(
        (r) => r.isCorrect === true
      ).length;
      const incorrectAnswers = userResponses.filter(
        (r) => r.isCorrect === false
      ).length;
      const unansweredQuestions = totalQuestions - userResponses.length;

      const finalScore = userTest.finalScore || 0;

      // 8. Calculate subject breakdown
      const questionsBySubject: Record<string, string[]> = {};
      for (const tq of testQuestions) {
        const subject = tq.question.subject.toLowerCase();
        if (!questionsBySubject[subject]) {
          questionsBySubject[subject] = [];
        }
        questionsBySubject[subject].push(tq.questionId);
      }

      const subjectBreakdown: Record<string, any> = {};
      for (const [subject, questionIds] of Object.entries(questionsBySubject)) {
        const subjectResponses = userResponses.filter((r) =>
          questionIds.includes(r.questionId)
        );
        const correct = subjectResponses.filter(
          (r) => r.isCorrect === true
        ).length;
        const total = questionIds.length;
        const percentage = total > 0 ? (correct / total) * 100 : 0;

        subjectBreakdown[subject] = {
          total,
          correct,
          incorrect: subjectResponses.filter((r) => r.isCorrect === false)
            .length,
          percentage: Math.round(percentage),
        };
      }

      // 9. Build response
      const response: TestSessionResponse = {
        test_info: {
          test_id: testId,
          test_type: test.testType.toLowerCase() as any,
          subjects: (test.config as any)?.subjects || [],
          total_duration: test.totalDuration || 0,
          total_questions: totalQuestions,
          answered_questions: userResponses.length,
          progress_percentage: 100, // Completed tests are 100%
          subject_progress: [],
          time_remaining_seconds: 0,
          started_at: userTest.startedAt || null,
          current_status: userTest.status.toLowerCase() as UserTestStatus,
        },
        questions_by_subject: {},
        answered_question_ids: userResponses.map((r) => r.questionId),
        answered_questions_data: {},
        results: {
          final_score: finalScore,
          questions_correct: correctAnswers,
          questions_incorrect: incorrectAnswers,
          duration_seconds: userTest.duration || 0,
          finished_at: userTest.finishedAt || undefined,
          evaluation_timestamp: userTest.finishedAt || undefined,
          subject_breakdown: subjectBreakdown,
          // Note: percentile calculation would require additional data/logic
          // percentile: null,
        },
      };

      return response;
    })()
  );

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data;
}
