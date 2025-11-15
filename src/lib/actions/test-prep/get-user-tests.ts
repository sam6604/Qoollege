"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, desc, count, sql } from "drizzle-orm";
import { headers } from "next/headers";

export type TestType = "SAT" | "ACT" | "PSAT";
export type Subject = "EBRW" | "MATH";
export type UserTestStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "EXPIRED";

export interface TestWithUserData {
  id: string;
  test_type: TestType;
  total_duration: number;
  subjects: Subject[];
  created_at: string;
  updated_at: string;
  user_status: string;
  total_questions: number;
  answered_questions: number;
  final_score: number | null;
  started_at: string | null;
  finished_at: string | null;
  is_practice_mode?: boolean; // NEW: indicates if this is a practice test
  practice_status?: "not_started" | "in_progress" | "completed"; // NEW: practice-specific status
}

export interface TestsWithUserDataPublic {
  data: TestWithUserData[];
  count: number;
}

export async function getUserTests({
  skip = 0,
  limit = 10,
  test_type = "SAT",
}: {
  skip?: number;
  limit?: number;
  test_type?: TestType;
} = {}): Promise<TestsWithUserDataPublic> {
  try {
    // Get the current session using Better Auth
    const headersList = await headers();
    const session = await auth.api.getSession({
      headers: headersList,
    });

    // Check if user is authenticated
    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const userId = session.user.id;

    // Get user's tests filtered by test_type, sorted by latest first
    const userTests = await db
      .select({
        id: schema.tests.id,
        testType: schema.tests.testType,
        totalDuration: schema.tests.totalDuration,
        config: schema.tests.config,
        createdAt: schema.tests.createdAt,
        updatedAt: schema.tests.updatedAt,
        // User test data
        userTestStatus: schema.userTests.status,
        userTestFinalScore: schema.userTests.finalScore,
        userTestStartedAt: schema.userTests.startedAt,
        userTestFinishedAt: schema.userTests.finishedAt,
      })
      .from(schema.tests)
      .leftJoin(
        schema.userTests,
        and(
          eq(schema.userTests.testId, schema.tests.id),
          eq(schema.userTests.userId, userId)
        )
      )
      .where(
        and(
          eq(schema.tests.createdBy, userId),
          eq(schema.tests.testType, test_type),
          sql`${schema.tests.deletedAt} IS NULL`
        )
      )
      .orderBy(desc(schema.tests.createdAt))
      .limit(limit)
      .offset(skip);

    // Get total count for pagination
    const totalCountResult = await db
      .select({ count: count() })
      .from(schema.tests)
      .where(
        and(
          eq(schema.tests.createdBy, userId),
          eq(schema.tests.testType, test_type),
          sql`${schema.tests.deletedAt} IS NULL`
        )
      );

    const totalCount = totalCountResult[0]?.count || 0;

    // Process the tests to match the expected format
    const processedTests: TestWithUserData[] = [];

    for (const test of userTests) {
      // Extract subjects from config
      const config = test.config as any;
      const subjects = config?.subjects || [];
      const isPracticeMode = config?.isPracticeMode === true;

      // For practice tests, check practice session status
      let practiceStatus: "not_started" | "in_progress" | "completed" | undefined;
      if (isPracticeMode) {
        const [practiceSession] = await db
          .select()
          .from(schema.practiceSessions)
          .where(eq(schema.practiceSessions.id, test.id))
          .limit(1);
        
        if (practiceSession) {
          if (practiceSession.completedAt) {
            practiceStatus = "completed";
          } else if (practiceSession.questionsServed > 0) {
            practiceStatus = "in_progress";
          } else {
            practiceStatus = "not_started";
          }
        } else {
          practiceStatus = "not_started";
        }
      }

      // Calculate total questions from config
      let totalQuestions = config?.number_of_questions || 0;
      if (isPracticeMode) {
        // For practice mode, use maxQuestions from config
        totalQuestions = config?.maxQuestions || 0;
      } else if (Array.isArray(subjects) && subjects.length > 0) {
        totalQuestions = totalQuestions * subjects.length;
      }

      // Count answered questions for this test
      let answeredQuestions = 0;
      if (isPracticeMode) {
        // For practice tests, count from practiceQuestionDetails
        const answeredCountResult = await db
          .select({ count: count() })
          .from(schema.practiceQuestionDetails)
          .where(
            and(
              eq(schema.practiceQuestionDetails.practiceSessionId, test.id),
              sql`${schema.practiceQuestionDetails.userAnswer} IS NOT NULL`
            )
          );
        answeredQuestions = answeredCountResult[0]?.count || 0;
      } else {
        // For timed tests, count from testResponses
        const answeredCountResult = await db
          .select({ count: count() })
          .from(schema.testResponses)
          .where(
            and(
              eq(schema.testResponses.userId, userId),
              eq(schema.testResponses.testId, test.id),
              sql`${schema.testResponses.response} IS NOT NULL`
            )
          );
        answeredQuestions = answeredCountResult[0]?.count || 0;
      }

      // Check for test expiry if in progress (only for timed tests)
      let effectiveStatus = test.userTestStatus || "NOT_STARTED";
      if (!isPracticeMode && effectiveStatus === "IN_PROGRESS" && test.userTestStartedAt) {
        const startedAt = new Date(test.userTestStartedAt);
        const now = new Date();
        const elapsedSeconds = Math.floor(
          (now.getTime() - startedAt.getTime()) / 1000
        );

        if (elapsedSeconds >= (test.totalDuration || 0)) {
          effectiveStatus = "EXPIRED";

          // Auto-submit expired test (similar to Python backend)
          await db
            .update(schema.userTests)
            .set({
              status: "COMPLETED",
              finishedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            })
            .where(
              and(
                eq(schema.userTests.userId, userId),
                eq(schema.userTests.testId, test.id)
              )
            );

          effectiveStatus = "COMPLETED";
        }
      }

      // For practice tests, use practice status
      if (isPracticeMode && practiceStatus) {
        effectiveStatus = practiceStatus.toUpperCase().replace("-", "_") as any;
      }

      processedTests.push({
        id: test.id,
        test_type: test.testType,
        total_duration: test.totalDuration || 0,
        subjects: subjects.map((s: string) => s.toUpperCase()),
        created_at: test.createdAt,
        updated_at: test.updatedAt,
        user_status: effectiveStatus.toLowerCase(),
        total_questions: totalQuestions,
        answered_questions: answeredQuestions,
        final_score: test.userTestFinalScore,
        started_at: test.userTestStartedAt,
        finished_at: test.userTestFinishedAt,
        is_practice_mode: isPracticeMode,
        practice_status: practiceStatus,
      });
    }

    return {
      data: processedTests,
      count: totalCount,
    };
  } catch (error) {
    console.error("Error fetching user tests:", error);
    throw error;
  }
}
