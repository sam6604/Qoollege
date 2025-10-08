"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";
import type { SaveResponseResponse } from "@/types/test-prep";

export async function submitAnswer(
  testId: string,
  questionId: string,
  answer: number[],
  qType: "mcq" | "paragraph_mcq"
) {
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

      // 3. Validate question belongs to test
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

      // 4. Get question data for validation
      const questionData = await db
        .select()
        .from(schema.questions)
        .where(eq(schema.questions.id, questionId))
        .limit(1);

      if (!questionData.length) {
        throw new Error("Question not found");
      }

      const question = questionData[0];

      // 5. Get or create user test session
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

      if (!userTest) {
        // Initialize test session on first response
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

      // 6. Validate test status - can only save responses during active test
      if (
        userTest.status !== "NOT_STARTED" &&
        userTest.status !== "IN_PROGRESS"
      ) {
        throw new Error(
          `Cannot save response. Test status is: ${userTest.status}`
        );
      }

      // 7. Check for test expiry
      if (userTest.startedAt && test.totalDuration) {
        // Fix timezone issue: ensure consistent UTC handling
        let startedTime: number;

        // Check if startedAt is in ISO format or needs UTC conversion
        if (
          userTest.startedAt.includes("T") &&
          userTest.startedAt.includes("Z")
        ) {
          // Already in ISO UTC format
          startedTime = new Date(userTest.startedAt).getTime();
        } else if (userTest.startedAt.includes("T")) {
          // ISO format without Z, assume UTC
          startedTime = new Date(userTest.startedAt + "Z").getTime();
        } else {
          // Legacy format: '2025-09-29 15:09:20.118' - assume this is UTC
          const isoString = userTest.startedAt.replace(" ", "T") + "Z";
          startedTime = new Date(isoString).getTime();
        }

        const currentTime = Date.now();
        const elapsed = Math.floor((currentTime - startedTime) / 1000);
        const timeRemaining = Math.max(0, test.totalDuration - elapsed);

        // Validation checks
        if (isNaN(startedTime)) {
          console.error("Invalid startedAt timestamp:", userTest.startedAt);
          return; // Skip expiry check
        } else if (test.totalDuration < 60) {
          console.error(
            "Suspiciously low test duration:",
            test.totalDuration,
            "seconds"
          );
          return; // Skip expiry check
        } else if (elapsed < 0) {
          console.error(
            "Negative elapsed time - clock skew detected:",
            elapsed
          );
          return; // Skip expiry check
        }

        if (timeRemaining === 0) {
          // Update test status to expired
          await db
            .update(schema.userTests)
            .set({
              status: "EXPIRED",
              updatedAt: new Date().toISOString(),
            })
            .where(
              and(
                eq(schema.userTests.userId, currentUser.id),
                eq(schema.userTests.testId, testId)
              )
            );
          throw new Error("Test has expired. Cannot save response.");
        }
      }

      // 8. Validate response format
      if (!Array.isArray(answer) || answer.some((a) => typeof a !== "number")) {
        throw new Error(
          "Invalid response format. Answer must be an array of numbers."
        );
      }

      // 9. Get question content to validate answer
      const questionContent = question.content as any;
      const options = questionContent?.options;

      if (options && Array.isArray(options)) {
        // Validate answer indices are within range
        for (const answerIndex of answer) {
          if (answerIndex < 0 || answerIndex >= options.length) {
            throw new Error(
              `Invalid answer index: ${answerIndex}. Must be between 0 and ${options.length - 1}.`
            );
          }
        }
      }

      // 10. Calculate correctness
      let isCorrect: boolean | null = null;
      const correctAnswer =
        questionContent?.correct_answer || questionContent?.correctAnswer;

      if (correctAnswer && Array.isArray(correctAnswer)) {
        // Sort both arrays for comparison
        const sortedUserAnswer = [...answer].sort();
        const sortedCorrectAnswer = [...correctAnswer].sort();

        isCorrect =
          sortedUserAnswer.length === sortedCorrectAnswer.length &&
          sortedUserAnswer.every(
            (val, index) => val === sortedCorrectAnswer[index]
          );
      }

      // 11. Prepare response data
      const responseData = {
        qType,
        ans: answer,
        timestamp: new Date().toISOString(),
      };

      const evaluationMetadata = {
        correct_answer: correctAnswer,
        user_answer: answer,
        evaluation_method: "exact_match",
      };

      // 12. Save or update the response
      const now = new Date().toISOString();

      // Check if response already exists
      const existingResponse = await db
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

      if (existingResponse.length > 0) {
        // Update existing response
        await db
          .update(schema.testResponses)
          .set({
            response: responseData,
            isCorrect,
            evaluationMetadata,
            evaluatedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.testResponses.userId, currentUser.id),
              eq(schema.testResponses.testId, testId),
              eq(schema.testResponses.questionId, questionId)
            )
          );
      } else {
        // Create new response
        await db.insert(schema.testResponses).values({
          userId: currentUser.id,
          testId: testId,
          questionId: questionId,
          response: responseData,
          isCorrect,
          evaluationMetadata,
          evaluatedAt: now,
          createdAt: now,
          updatedAt: now,
        });
      }

      const responseId = `${currentUser.id}-${testId}-${questionId}`;

      return {
        success: true,
        message: "Response saved successfully",
        response_id: responseId,
      } as SaveResponseResponse;
    })()
  );

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data;
}
