"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, count, and, sql, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

export type TestType = "SAT" | "ACT" | "PSAT";
export type Subject = "ebrw" | "math";

export interface TestCreateRequest {
  test_type?: TestType;
  subjects?: Subject[];
}

export interface TestPublic {
  id: string;
  created_by: string;
  test_type: TestType;
  visibility: "PUBLIC" | "PRIVATE";
  subjects: Subject[];
  number_of_questions: number;
  total_duration: number;
  created_at: string;
  updated_at: string;
}

function calculateQuestionCount(isActive: boolean, subject: Subject): number {
  if (isActive) {
    // Real SAT numbers for paid users
    if (subject === "ebrw") {
      return 54;
    }
    if (subject === "math") {
      return 44;
    }
    return 10; // fallback for unexpected subjects
  } else {
    // Free users: 10 questions per subject
    return 10;
  }
}

function calculateDuration(
  subjects: Subject[],
  questionsPerSubject: number
): number {
  let totalDuration = 0;

  for (const subject of subjects) {
    if (subject === "ebrw") {
      // EBRW: 71 seconds per question
      totalDuration += questionsPerSubject * 71;
    } else if (subject === "math") {
      // MATH: 95 seconds per question
      totalDuration += questionsPerSubject * 95;
    } else {
      // Default: 60 seconds per question
      totalDuration += questionsPerSubject * 60;
    }
  }

  return totalDuration;
}

function validateSubjects(subjects?: Subject[]): Subject[] {
  // Require users to explicitly select subjects
  if (!subjects || subjects.length === 0) {
    throw new Error("Please select at least one subject (EBRW or Math)");
  }

  // Validate that subjects are valid
  const validSubjects: Subject[] = [];
  for (const subject of subjects) {
    if (subject === "ebrw" || subject === "math") {
      if (!validSubjects.includes(subject)) {
        validSubjects.push(subject);
      }
    }
  }

  if (validSubjects.length === 0) {
    throw new Error("At least one valid subject (ebrw or math) is required");
  }

  return validSubjects;
}

export async function createTest(
  payload: TestCreateRequest
): Promise<TestPublic> {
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

    // Get user data to check subscription status
    const userData = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1);

    if (userData.length === 0) {
      throw new Error("User not found");
    }

    const user = userData[0];
    // Check subscription status via Stripe (not isActive field)
    const isActive = user.stripeSubscriptionStatus === "active";

    // Check for ongoing timed tests
    const ongoingTimedTests = await db
      .select({
        testId: schema.userTests.testId,
        status: schema.userTests.status,
      })
      .from(schema.userTests)
      .where(
        and(
          eq(schema.userTests.userId, userId),
          inArray(schema.userTests.status, ["NOT_STARTED", "IN_PROGRESS"])
        )
      )
      .limit(1);

    if (ongoingTimedTests.length > 0) {
      throw new Error(
        "You have an ongoing timed test. Please complete or submit it before creating a new test."
      );
    }

    // Check for ongoing practice sessions (completedAt is null)
    const ongoingPracticeSessions = await db
      .select({
        id: schema.practiceSessions.id,
      })
      .from(schema.practiceSessions)
      .where(
        and(
          eq(schema.practiceSessions.userId, userId),
          sql`${schema.practiceSessions.completedAt} IS NULL`
        )
      )
      .limit(1);

    if (ongoingPracticeSessions.length > 0) {
      throw new Error(
        "You have an ongoing practice session. Please complete it before creating a new test."
      );
    }

    // Check test creation limit for non-paid users
    if (!isActive) {
      const existingTestsCount = await db
        .select({ count: count() })
        .from(schema.tests)
        .where(
          and(
            eq(schema.tests.createdBy, userId),
            sql`${schema.tests.deletedAt} IS NULL`
          )
        );

      const testCount = existingTestsCount[0]?.count || 0;
      if (testCount >= 3) {
        throw new Error(
          "You've reached the limit of 3 free tests. Upgrade to create unlimited tests."
        );
      }
    }

    // Validate and get subjects using business logic
    const validatedSubjects = validateSubjects(payload.subjects);

    // Calculate question count and duration per subject based on subscription
    const subjectQuestionCounts: Record<string, number> = {};
    let totalDuration = 0;

    for (const subject of validatedSubjects) {
      const questionsCount = calculateQuestionCount(isActive, subject);
      subjectQuestionCounts[subject] = questionsCount;

      // Add duration for this subject
      if (subject === "ebrw") {
        totalDuration += questionsCount * 71;
      } else if (subject === "math") {
        totalDuration += questionsCount * 95;
      } else {
        totalDuration += questionsCount * 60;
      }
    }

    // TESTING: Hardcode duration to 1 minute for timer expiry testing
    // TODO: Remove this before production deployment
    totalDuration = 60; // 1 minute for testing

    // Use the first subject's question count for backward compatibility
    const questionsPerSubject = calculateQuestionCount(
      isActive,
      validatedSubjects[0]
    );

    // Build the config
    const config = {
      subjects: validatedSubjects,
      number_of_questions: questionsPerSubject,
      subject_question_counts: subjectQuestionCounts,
    };

    const testId = randomUUID();
    const now = new Date().toISOString();

    // Create the test
    const newTest = await db
      .insert(schema.tests)
      .values({
        id: testId,
        testType: payload.test_type || "SAT",
        totalDuration,
        config,
        visibility: "PRIVATE",
        createdBy: userId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (newTest.length === 0) {
      throw new Error("Failed to create test");
    }

    const test = newTest[0];

    return {
      id: test.id,
      created_by: test.createdBy,
      test_type: test.testType,
      visibility: test.visibility,
      subjects: validatedSubjects,
      number_of_questions: questionsPerSubject,
      total_duration: test.totalDuration || 0,
      created_at: test.createdAt,
      updated_at: test.updatedAt,
    };
  } catch (error) {
    console.error("Error creating test:", error);
    throw error;
  }
}
