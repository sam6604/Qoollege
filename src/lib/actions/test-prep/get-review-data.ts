"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";
import type {
  TestSessionResponse,
  SingleQuestionResponse,
  Subject,
  TestType,
  UserTestStatus,
} from "@/types/test-prep";

export interface ReviewData {
  session: TestSessionResponse;
  allQuestions: SingleQuestionResponse[];
}

export async function getReviewData(testId: string) {
  const result = await tryCatch(
    (async () => {
      // 1. Authenticate user
      const headersList = await headers();
      const authSession = await auth.api.getSession({
        headers: headersList,
      });

      if (!authSession?.user) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const currentUser = authSession.user;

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

      // Check access permissions
      if (test.visibility === "PRIVATE" && test.createdBy !== currentUser.id) {
        throw new Error("Not authorized to access this test");
      }

      if (test.deletedAt) {
        throw new Error("Test has been deleted");
      }

      // 3. Fetch user test session
      const userTest = await db
        .select()
        .from(schema.userTests)
        .where(
          and(
            eq(schema.userTests.userId, currentUser.id),
            eq(schema.userTests.testId, testId)
          )
        )
        .limit(1)
        .then((rows) => rows[0]);

      if (!userTest) {
        throw new Error("Test session not found. Please start the test first.");
      }

      // 4. Fetch all test questions with question details
      const testQuestions = await db
        .select({
          questionId: schema.testQuestions.questionId,
          question: schema.questions,
        })
        .from(schema.testQuestions)
        .innerJoin(
          schema.questions,
          eq(schema.testQuestions.questionId, schema.questions.id)
        )
        .where(eq(schema.testQuestions.testId, testId));

      if (!testQuestions.length) {
        throw new Error("No questions found for this test");
      }

      // 5. Fetch all user responses
      const userResponses = await db
        .select()
        .from(schema.testResponses)
        .where(
          and(
            eq(schema.testResponses.userId, currentUser.id),
            eq(schema.testResponses.testId, testId)
          )
        );

      // Create a map of responses by question ID
      const responsesMap = new Map(userResponses.map((r) => [r.questionId, r]));

      // 6. Group questions by subject
      const questionsBySubject: Record<string, string[]> = {};
      for (const tq of testQuestions) {
        const subject = tq.question.subject.toLowerCase();
        if (!questionsBySubject[subject]) {
          questionsBySubject[subject] = [];
        }
        questionsBySubject[subject].push(tq.questionId);
      }

      // 7. Build session data
      const config = test.config as any;
      const subjects = (config?.subjects || []).map(
        (s: string) => s.toLowerCase() as Subject
      );

      const totalQuestions = testQuestions.length;
      const answeredQuestions = userResponses.length;
      const progressPercentage =
        totalQuestions > 0
          ? Math.round((answeredQuestions / totalQuestions) * 100)
          : 0;

      const session: TestSessionResponse = {
        test_info: {
          test_id: test.id,
          test_type: test.testType.toLowerCase() as TestType,
          subjects,
          total_duration: test.totalDuration || 0,
          total_questions: totalQuestions,
          answered_questions: answeredQuestions,
          progress_percentage: progressPercentage,
          subject_progress: [],
          time_remaining_seconds: 0,
          started_at: userTest.startedAt || null,
          current_status: userTest.status.toLowerCase() as UserTestStatus,
        },
        questions_by_subject: questionsBySubject,
        answered_question_ids: userResponses.map((r) => r.questionId),
        answered_questions_data: {},
      };

      // 8. Build all questions data
      const allQuestions: SingleQuestionResponse[] = testQuestions.map(
        (tq, index) => {
          const response = responsesMap.get(tq.questionId);
          const content = tq.question.content as any;

          // For review, we always show correct answers and explanations
          return {
            question_data: {
              question_id: tq.questionId,
              question_number: index + 1,
              total_questions: totalQuestions,
              subject: tq.question.subject.toLowerCase() as Subject,
              difficulty: tq.question.difficulty as any,
              visual_type: content?.visual_type || "mcq",
              content: content,
              correct_answer: content?.correct_answer || [],
              user_response: response ? (response.response as any) : undefined,
              is_correct: response?.isCorrect ?? null,
            },
            test_status: userTest.status.toLowerCase(),
            can_modify_response: false, // Review mode - no modifications
          };
        }
      );

      return {
        session,
        allQuestions,
      };
    })()
  );

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data;
}
