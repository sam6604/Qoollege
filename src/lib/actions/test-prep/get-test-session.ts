"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, sql, inArray } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";
import { isSubscriptionActive } from "@/lib/utils/subscription";
import type {
  TestSessionResponse,
  Subject,
  TestType,
  UserTestStatus,
  SubjectBreakdown,
} from "@/types/test-prep";

// Helper function to calculate question count based on subscription status
function calculateQuestionCount(user: any, subject: string): number {
  // Check if user has active Stripe subscription
  const hasActiveSubscription = isSubscriptionActive(user.stripeSubscriptionStatus);
  
  if (hasActiveSubscription) {
    if (subject.toLowerCase() === "ebrw") {
      return 54;
    }
    if (subject.toLowerCase() === "math") {
      return 44;
    }
    return 30;
  } else {
    return 10;
  }
}

// Helper function to shuffle array (Fisher-Yates shuffle)
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export async function getTestSession(testId: string) {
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

      // 3. Check if user can access this test (assuming private tests are only accessible by creator)
      if (test.visibility === "PRIVATE" && test.createdBy !== currentUser.id) {
        throw new Error("Not authorized to access this test");
      }

      if (test.deletedAt) {
        throw new Error("Test has been deleted");
      }

      // 4. Get or create user test session data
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

      const userTest = userTestData[0];

      // 4.1. Early status check for immediate redirect cases
      if (userTest?.status === "COMPLETED" || userTest?.status === "EXPIRED") {
        // Return minimal data needed for redirect - no need to process questions
        const currentStatus = userTest.status.toLowerCase() as UserTestStatus;

        // For completed tests, we still need basic test info for the results page
        const config = test.config as any;
        const subjects = config?.subjects || [];

        return {
          test_info: {
            test_id: test.id,
            test_type: test.testType.toLowerCase() as TestType,
            subjects: subjects,
            total_duration: test.totalDuration || 0,
            total_questions: 0, // Will be calculated on results page if needed
            answered_questions: 0, // Will be calculated on results page if needed
            progress_percentage: 100, // Completed tests are 100%
            subject_progress: [],
            time_remaining_seconds: 0,
            started_at: userTest.startedAt || null,
            current_status: currentStatus,
          },
          questions_by_subject: {},
          answered_question_ids: [],
          answered_questions_data: {},
        };
      }

      // 5. Get test questions with race condition protection (no transactions - using unique constraint)
      // First, check if questions already exist (fast path)
      let testQuestions = await db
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
        // Double-check to prevent race condition (another request might have just generated)
        const recheckQuestions = await db
          .select({ questionId: schema.testQuestions.questionId })
          .from(schema.testQuestions)
          .where(eq(schema.testQuestions.testId, testId))
          .limit(1);

        if (recheckQuestions.length > 0) {
          // Another request already generated questions, re-fetch them
          testQuestions = await db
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
        } else {
          // Safe to generate - no other request beat us to it
          const config = test.config as any;
          const subjects = config?.subjects || [];
          const subjectQuestionCounts = config?.subject_question_counts || {};

          const generatedQuestions = [];

          for (const subjectStr of subjects) {
            const subject = subjectStr.toLowerCase();

            // Determine number of questions for this subject
            let numQuestions: number;
            if (subjectQuestionCounts && subjectQuestionCounts[subjectStr]) {
              numQuestions = subjectQuestionCounts[subjectStr];
            } else {
              numQuestions = calculateQuestionCount(currentUser, subject);
            }

            // Query available questions for this subject
            const availableQuestions = await db
              .select()
              .from(schema.questions)
              .where(
                and(
                  eq(schema.questions.testType, test.testType),
                  eq(schema.questions.subject, subject.toUpperCase() as any),
                  eq(schema.questions.status, "PUBLISHED"),
                  sql`${schema.questions.deletedAt} IS NULL`
                )
              );

            if (!availableQuestions.length) {
              console.warn(`No questions available for subject: ${subject}`);
              continue; // Skip if no questions available for this subject
            }

            // Randomly select questions
            const shuffledQuestions = shuffleArray(availableQuestions);
            const selectedQuestions = shuffledQuestions.slice(
              0,
              Math.min(numQuestions, availableQuestions.length)
            );

            // Create TestQuestion entries for this subject
            const subjectTestQuestions = selectedQuestions.map((question) => ({
              testId: testId,
              questionId: question.id,
              createdAt: new Date().toISOString(),
            }));

            if (subjectTestQuestions.length > 0) {
              // Insert test questions for this subject
              // The unique constraint (testId, questionId) will prevent duplicates
              // If another request inserted the same questions, we'll catch the error and re-fetch
              try {
                await db.insert(schema.testQuestions).values(subjectTestQuestions);
                generatedQuestions.push(...subjectTestQuestions);
              } catch (error: any) {
                // If unique constraint violation, another request inserted questions
                // This handles the race condition gracefully
                if (
                  error?.code === "23505" ||
                  error?.message?.includes("unique constraint") ||
                  error?.message?.includes("duplicate key")
                ) {
                  // Questions were inserted by another request - stop generating and re-fetch
                  // Re-fetch all questions that exist now
                  const existingAfterConflict = await db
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

                  if (existingAfterConflict.length > 0) {
                    testQuestions = existingAfterConflict;
                    // Exit the loop since questions now exist (another request completed generation)
                    break;
                  }
                  // If no questions found after conflict, continue trying other subjects
                  // (edge case: conflict on partial insert)
                } else {
                  // Re-throw if it's not a duplicate key error
                  throw error;
                }
              }
            }
          }

          if (!generatedQuestions.length && !testQuestions.length) {
            throw new Error(
              "No questions could be generated. Please ensure questions are available for the selected subjects."
            );
          }

          // If we generated questions, re-fetch them with full question data
          if (generatedQuestions.length > 0 && !testQuestions.length) {
            testQuestions = await db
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
          }
        }
      }

      // 6. Group questions by subject
      const questionsBySubject: Record<string, string[]> = {};
      for (const tq of testQuestions) {
        const subject = tq.question.subject.toLowerCase();
        if (!questionsBySubject[subject]) {
          questionsBySubject[subject] = [];
        }
        questionsBySubject[subject].push(tq.questionId);
      }

      // 7. Get user responses
      const userResponses = await db
        .select()
        .from(schema.testResponses)
        .where(
          and(
            eq(schema.testResponses.userId, currentUser.id),
            eq(schema.testResponses.testId, testId)
          )
        );

      const answeredQuestionIds = userResponses.map((r) => r.questionId);

      // 7b. Build answered questions data for client-side state
      const answeredQuestionsData: Record<
        string,
        { ans: number[]; timestamp: string }
      > = {};
      for (const response of userResponses) {
        const responseData = response.response as any;
        if (responseData?.ans && Array.isArray(responseData.ans)) {
          answeredQuestionsData[response.questionId] = {
            ans: responseData.ans,
            timestamp: responseData.timestamp || response.createdAt,
          };
        }
      }

      // 8. Calculate progress
      const totalQuestions = testQuestions.length;
      const answeredQuestions = answeredQuestionIds.length;
      const progressPercentage =
        totalQuestions > 0
          ? Math.round((answeredQuestions / totalQuestions) * 100)
          : 0;

      // 9. Calculate subject progress
      const subjectProgress = Object.entries(questionsBySubject).map(
        ([subject, questionIds]) => {
          const subjectAnswered = userResponses.filter((r) =>
            questionIds.includes(r.questionId)
          ).length;
          const subjectTotal = questionIds.length;
          const percentage =
            subjectTotal > 0
              ? Math.round((subjectAnswered / subjectTotal) * 100)
              : 0;

          return {
            subject: subject as Subject,
            total_questions: subjectTotal,
            answered_questions: subjectAnswered,
            progress_percentage: percentage,
          };
        }
      );

      // 10. Calculate time remaining
      let timeRemainingSeconds = 0;
      if (userTest && userTest.startedAt && test.totalDuration) {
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

        // Validation checks
        if (isNaN(startedTime)) {
          console.error("Invalid startedAt timestamp:", userTest.startedAt);
          timeRemainingSeconds = test.totalDuration; // Assume full time remaining
        } else if (test.totalDuration < 60) {
          console.error(
            "Suspiciously low test duration:",
            test.totalDuration,
            "seconds"
          );
          timeRemainingSeconds = test.totalDuration;
        } else if (elapsed < 0) {
          console.error(
            "Negative elapsed time - clock skew detected:",
            elapsed
          );
          timeRemainingSeconds = test.totalDuration;
        } else if (elapsed >= test.totalDuration) {
          timeRemainingSeconds = 0;
        } else {
          timeRemainingSeconds = Math.max(0, test.totalDuration - elapsed);
        }
      } else if (userTest && userTest.status === "IN_PROGRESS" && test.totalDuration) {
        // If test is IN_PROGRESS but no startedAt (shouldn't happen, but handle it)
        // Give full time remaining
        timeRemainingSeconds = test.totalDuration;
      }

      // 11. Determine current status
      let currentStatus: UserTestStatus = "not_started";
      if (userTest) {
        currentStatus = userTest.status as UserTestStatus;
      }

      // 12. Get test config subjects and convert to lowercase
      const config = test.config as any;
      const subjects = (config?.subjects || []).map(
        (s: string) => s.toLowerCase() as Subject
      );

      // 13. Build response
      const response: TestSessionResponse = {
        test_info: {
          test_id: test.id,
          test_type: test.testType.toLowerCase() as TestType,
          subjects,
          total_duration: test.totalDuration || 0,
          total_questions: totalQuestions,
          answered_questions: answeredQuestions,
          progress_percentage: progressPercentage,
          subject_progress: subjectProgress,
          time_remaining_seconds: timeRemainingSeconds,
          started_at: userTest?.startedAt || null,
          current_status: currentStatus,
        },
        questions_by_subject: questionsBySubject,
        answered_question_ids: answeredQuestionIds,
        answered_questions_data: answeredQuestionsData,
      };

      // Note: Results for completed tests are handled in the early return above

      return response;
    })()
  );

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data;
}
