"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, count } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";
import type {
  TestSubmissionResponse,
  TestEvaluationSummary,
  SubjectBreakdown,
} from "@/types/test-prep";

export async function submitTest(testId: string) {
  const result = await tryCatch(
    (async () => {
      // 1. Authenticate user
      const headersList = await headers();
      const session = await auth.api.getSession({ headers: headersList });

      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const currentUser = session.user;

      // 2. Validate test exists and user has access
      const testData = await db
        .select()
        .from(schema.tests)
        .where(eq(schema.tests.id, testId))
        .limit(1);

      if (!testData.length) {
        throw new Error("Test not found");
      }

      const test = testData[0];

      if (test.visibility === "PRIVATE" && test.createdBy !== currentUser.id) {
        throw new Error("Not authorized to access this test");
      }

      if (test.deletedAt) {
        throw new Error("Test has been deleted");
      }

      // 3. Get user test session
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

      if (!userTestData.length) {
        throw new Error("Test session not found. Please start the test first.");
      }

      const userTest = userTestData[0];

      // 4. Check if test is already completed
      if (userTest.status === "COMPLETED") {
        throw new Error("Test has already been submitted and completed.");
      }

      // 5. Get all test questions and user responses
      const [testQuestions, userResponses] = await Promise.all([
        db
          .select({
            questionId: schema.testQuestions.questionId,
            question: schema.questions,
          })
          .from(schema.testQuestions)
          .innerJoin(
            schema.questions,
            eq(schema.testQuestions.questionId, schema.questions.id)
          )
          .where(eq(schema.testQuestions.testId, testId)),

        db
          .select()
          .from(schema.testResponses)
          .where(
            and(
              eq(schema.testResponses.userId, currentUser.id),
              eq(schema.testResponses.testId, testId)
            )
          ),
      ]);

      // 6. Calculate duration
      const finishedAt = new Date().toISOString();
      let duration = 0;

      if (userTest.startedAt) {
        // Handle timezone: legacy timestamps without 'Z' are UTC
        let startedAtStr = userTest.startedAt;
        if (
          typeof startedAtStr === "string" &&
          !startedAtStr.endsWith("Z") &&
          !startedAtStr.includes("+")
        ) {
          startedAtStr += "Z";
        }
        const startedTime = new Date(startedAtStr).getTime();
        const finishedTime = new Date(finishedAt).getTime();
        duration = Math.floor((finishedTime - startedTime) / 1000);
      }

      // 7. Evaluate responses that haven't been evaluated yet
      const now = new Date().toISOString();

      for (const response of userResponses) {
        if (response.isCorrect === null || response.evaluatedAt === null) {
          // Find the question to get correct answer
          const questionData = testQuestions.find(
            (tq) => tq.questionId === response.questionId
          );
          if (questionData) {
            const questionContent = questionData.question.content as any;
            const correctAnswer =
              questionContent?.correct_answer || questionContent?.correctAnswer;
            const userAnswer = (response.response as any)?.ans || [];

            let isCorrect: boolean | null = null;
            if (
              correctAnswer &&
              Array.isArray(correctAnswer) &&
              Array.isArray(userAnswer)
            ) {
              const sortedUserAnswer = [...userAnswer].sort();
              const sortedCorrectAnswer = [...correctAnswer].sort();

              isCorrect =
                sortedUserAnswer.length === sortedCorrectAnswer.length &&
                sortedUserAnswer.every(
                  (val, index) => val === sortedCorrectAnswer[index]
                );
            }

            // Update response with evaluation
            await db
              .update(schema.testResponses)
              .set({
                isCorrect,
                evaluatedAt: now,
                evaluationMetadata: {
                  correct_answer: correctAnswer,
                  user_answer: userAnswer,
                  evaluation_method: "exact_match",
                },
                updatedAt: now,
              })
              .where(
                and(
                  eq(schema.testResponses.userId, currentUser.id),
                  eq(schema.testResponses.testId, testId),
                  eq(schema.testResponses.questionId, response.questionId)
                )
              );
          }
        }
      }

      // 8. Calculate final score and statistics
      const totalQuestions = testQuestions.length;
      const answeredQuestions = userResponses.length;

      // Refresh responses to get updated evaluation data
      const updatedResponses = await db
        .select()
        .from(schema.testResponses)
        .where(
          and(
            eq(schema.testResponses.userId, currentUser.id),
            eq(schema.testResponses.testId, testId)
          )
        );

      const correctAnswers = updatedResponses.filter(
        (r) => r.isCorrect === true
      ).length;
      const incorrectAnswers = updatedResponses.filter(
        (r) => r.isCorrect === false
      ).length;
      const unansweredQuestions = totalQuestions - answeredQuestions;

      const scorePercentage =
        totalQuestions > 0
          ? Math.round((correctAnswers / totalQuestions) * 100)
          : 0;

      // 9. Calculate subject breakdown
      const questionsBySubject: Record<string, string[]> = {};
      for (const tq of testQuestions) {
        const subject = tq.question.subject.toLowerCase();
        if (!questionsBySubject[subject]) {
          questionsBySubject[subject] = [];
        }
        questionsBySubject[subject].push(tq.questionId);
      }

      const subjectBreakdown: Record<string, SubjectBreakdown> = {};
      for (const [subject, questionIds] of Object.entries(questionsBySubject)) {
        const subjectResponses = updatedResponses.filter((r) =>
          questionIds.includes(r.questionId)
        );
        const subjectCorrect = subjectResponses.filter(
          (r) => r.isCorrect === true
        ).length;
        const subjectIncorrect = subjectResponses.filter(
          (r) => r.isCorrect === false
        ).length;
        const subjectTotal = questionIds.length;

        subjectBreakdown[subject] = {
          total: subjectTotal,
          correct: subjectCorrect,
          incorrect: subjectIncorrect,
          percentage:
            subjectTotal > 0
              ? Math.round((subjectCorrect / subjectTotal) * 100)
              : 0,
        };
      }

      // 10. Update user test record with final results
      const finalScore = scorePercentage; // Using percentage as final score

      await db
        .update(schema.userTests)
        .set({
          status: "COMPLETED",
          finishedAt,
          duration,
          finalScore,
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.userTests.userId, currentUser.id),
            eq(schema.userTests.testId, testId)
          )
        );

      // 11. Build evaluation summary
      const evaluationSummary: TestEvaluationSummary = {
        total_questions: totalQuestions,
        questions_answered: answeredQuestions,
        questions_correct: correctAnswers,
        questions_incorrect: incorrectAnswers,
        questions_unanswered: unansweredQuestions,
        score_percentage: scorePercentage,
        subject_breakdown: subjectBreakdown,
        evaluation_completed_at: now,
      };

      // 12. Return comprehensive submission response
      return {
        success: true,
        message: "Test submitted successfully and evaluation completed.",
        test_id: testId,
        final_score: finalScore,
        evaluation_summary: evaluationSummary,
        submitted_at: finishedAt,
        duration_seconds: duration,
      } as TestSubmissionResponse;
    })()
  );

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data;
}
