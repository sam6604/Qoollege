"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";
import type {
  SingleQuestionResponse,
  QuestionWithResponse,
  UserTestStatus,
  QuestionContent,
  Difficulty,
} from "@/types/test-prep";

export async function getQuestion(testId: string, questionId: string) {
  const result = await tryCatch(
    (async () => {
      // 1. Authenticate user
      const headersList = await headers();
      const session = await auth.api.getSession({ headers: headersList });

      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const currentUser = session.user;

      // 2. Get test data
      const testData = await db
        .select()
        .from(schema.tests)
        .where(eq(schema.tests.id, testId))
        .limit(1);

      if (!testData.length) {
        throw new Error("Test not found");
      }

      const test = testData[0];

      // 3. Check if user can access this test
      if (test.visibility === "PRIVATE" && test.createdBy !== currentUser.id) {
        throw new Error("Not authorized to access this test");
      }

      if (test.deletedAt) {
        throw new Error("Test has been deleted");
      }

      // 4. Validate question belongs to test
      const testQuestion = await db
        .select()
        .from(schema.testQuestions)
        .where(
          and(
            eq(schema.testQuestions.testId, testId),
            eq(schema.testQuestions.questionId, questionId)
          )
        )
        .limit(1);

      if (!testQuestion.length) {
        throw new Error("Question not found in this test");
      }

      // 5. Get question data
      const questionData = await db
        .select()
        .from(schema.questions)
        .where(eq(schema.questions.id, questionId))
        .limit(1);

      if (!questionData.length) {
        throw new Error("Question not found");
      }

      const question = questionData[0];

      // 6. Get user response
      const userResponseData = await db
        .select()
        .from(schema.testResponses)
        .where(
          and(
            eq(schema.testResponses.userId, currentUser.id),
            eq(schema.testResponses.testId, testId),
            eq(schema.testResponses.questionId, questionId)
          )
        )
        .limit(1);

      const userResponse = userResponseData[0];

      // 7. Get all test questions to determine question number
      const allTestQuestions = await db
        .select({
          questionId: schema.testQuestions.questionId,
          question: {
            id: schema.questions.id,
            subject: schema.questions.subject,
          },
        })
        .from(schema.testQuestions)
        .innerJoin(
          schema.questions,
          eq(schema.testQuestions.questionId, schema.questions.id)
        )
        .where(eq(schema.testQuestions.testId, testId));

      // 8. Group questions by subject and find question number
      const questionsBySubject: Record<string, string[]> = {};
      for (const tq of allTestQuestions) {
        const subject = tq.question.subject.toLowerCase();
        if (!questionsBySubject[subject]) {
          questionsBySubject[subject] = [];
        }
        questionsBySubject[subject].push(tq.questionId);
      }

      // Find question number across all subjects
      let questionNumber = 1;
      let totalQuestions = 0;
      let currentPosition = 0;

      for (const [subject, questionList] of Object.entries(
        questionsBySubject
      )) {
        totalQuestions += questionList.length;
        const indexInSubject = questionList.indexOf(questionId);
        if (indexInSubject >= 0) {
          questionNumber = currentPosition + indexInSubject + 1;
        }
        currentPosition += questionList.length;
      }

      // 9. Get user test status
      const userTestData = await db
        .select()
        .from(schema.userTests)
        .where(
          and(
            eq(schema.userTests.userId, currentUser.id),
            eq(schema.userTests.testId, testId)
          )
        )
        .limit(1);

      let userTest = userTestData[0];

      // Initialize test session if this is the first question access
      if (!userTest) {
        const now = new Date().toISOString();
        const newUserTest = await db
          .insert(schema.userTests)
          .values({
            userId: currentUser.id,
            testId: testId,
            status: "IN_PROGRESS",
            startedAt: now,
            createdAt: now,
            updatedAt: now,
          })
          .returning();
        userTest = newUserTest[0];
      }

      // 10. Filter sensitive fields for active tests
      const questionContent = question.content
        ? { ...(question.content as Record<string, any>) }
        : {};

      // Remove sensitive fields if test is still active
      if (userTest.status !== "COMPLETED" && userTest.status !== "EXPIRED") {
        const sensitiveFields = [
          "correct_answer",
          "correctAnswer",
          "hint",
          "explanation",
        ];
        for (const field of sensitiveFields) {
          delete questionContent[field];
        }
      }

      // 11. Build question response data
      const questionResponseData: QuestionWithResponse = {
        question_id: question.id,
        question_number: questionNumber,
        total_questions: totalQuestions,
        content: questionContent as QuestionContent,
        visual_type: questionContent.visual_type || "mcq",
        subject: question.subject.toLowerCase(),
        difficulty: (question.difficulty?.toLowerCase() as Difficulty) || null,
        user_response: userResponse
          ? {
              qType: (userResponse.response as any)?.qType || "mcq",
              ans: (userResponse.response as any)?.ans || [],
              timestamp:
                (userResponse.response as any)?.timestamp ||
                userResponse.createdAt,
            }
          : null,
        time_spent: userResponse?.timeSpent || null,
      };

      // 12. Add correctness info only if test is completed or expired
      if (userTest.status === "COMPLETED" || userTest.status === "EXPIRED") {
        if (userResponse) {
          questionResponseData.is_correct = userResponse.isCorrect;
        }
        // Add correct answer from question content
        const contentObj = question.content as Record<string, any>;
        if (contentObj && "correctAnswer" in contentObj) {
          questionResponseData.correct_answer = contentObj.correctAnswer;
        }
      }

      // 13. Determine if user can modify response
      const canModify =
        userTest.status === "NOT_STARTED" || userTest.status === "IN_PROGRESS";

      return {
        question_data: questionResponseData,
        test_status: userTest.status,
        can_modify_response: canModify,
      } as SingleQuestionResponse;
    })()
  );

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data;
}
