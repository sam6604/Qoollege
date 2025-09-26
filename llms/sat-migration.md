# SAT Test-Prep Module Migration Guide

## Overview

Complete migration of the test-preparation module from next-auth + Python backend to better-auth + Drizzle ORM with direct database access. This migration maintains exact UI/UX while improving performance through server-side data fetching and streaming with Suspense.

## Directory Structure

### Core Module Directory

```
/src/app/(dashboard)/test-prep/
├── page.tsx                      # Main test list page
├── stats/page.tsx                # Statistics dashboard
├── [testId]/
│   ├── test/page.tsx            # Test taking interface
│   ├── results/page.tsx         # Test results display
│   ├── review/page.tsx          # Test review interface
│   └── review-answers/page.tsx  # Detailed answer review
```

### Action Files Structure (to be created)

```
/src/lib/actions/test-prep/
├── tests.ts                     # Test CRUD operations
├── test-session.ts              # Test taking & responses
├── test-scoring.ts              # Scoring & evaluation
├── test-stats.ts                # Statistics & analytics
└── test-data.ts                 # Data aggregation & reports
```

## Database Schema Reference

### Core Tables (from src/db/schema.ts)

#### 1. `tests` Table

```typescript
{
  id: uuid (PK)
  testType: enum("SAT", "ACT", "PSAT")
  totalDuration: integer (seconds)
  config: json (JSONB) - Structure below
  visibility: enum("PUBLIC", "PRIVATE")
  createdBy: uuid (FK -> user.id)
  createdAt: timestamp
  updatedAt: timestamp
  deletedAt: timestamp (soft delete)
}

// config JSON structure:
{
  subjects: string[]  // ["MATH", "EBRW"]
  number_of_questions: number  // Per subject count
  subject_question_counts: {
    MATH?: number
    EBRW?: number
  }
}
```

#### 2. `questions` Table

```typescript
{
  id: uuid (PK)
  content: json
  testType: enum("SAT", "ACT", "PSAT")
  subject: enum("MATH", "EBRW")
  category: varchar(100)
  difficulty: enum
  tags: json
  status: enum
}
```

#### 3. `test_questions` Table (Junction)

```typescript
{
  testId: uuid (FK -> tests.id)
  questionId: uuid (FK -> questions.id)
  createdAt: timestamp
  // Composite PK: (testId, questionId)
}
```

#### 4. `user_tests` Table

```typescript
{
  userId: uuid (FK -> user.id)
  testId: uuid (FK -> tests.id)
  finalScore: integer
  duration: integer (seconds)
  status: enum("NOT_STARTED", "IN_PROGRESS", "COMPLETED", "EXPIRED")
  createdAt: timestamp
  startedAt: timestamp
  finishedAt: timestamp
  updatedAt: timestamp
  // Composite PK: (userId, testId)
}
```

#### 5. `test_responses` Table

```typescript
{
  userId: uuid (FK -> user.id)
  testId: uuid (FK -> tests.id)
  questionId: uuid (FK -> questions.id)
  response: json (JSONB) - User's answer data
  isCorrect: boolean
  evaluationMetadata: json (JSONB) - Scoring details
  evaluatedAt: timestamp
  timeSpent: integer (seconds)
  createdAt: timestamp
  updatedAt: timestamp
  // Composite PK: (userId, testId, questionId)
}

// response JSON structure varies by question type
// evaluationMetadata JSON structure:
{
  correct_answer: any
  explanation?: string
  partial_credit?: number
  evaluation_details?: object
}
```

## Authentication Pattern Migration

### Current Pattern (to remove)

```typescript
// OLD - Using next-auth
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
const session = await getServerSession(authOptions);

// OLD - Using fetchWithAuth
const data = await fetchWithAuth("/api/tests");
```

### New Pattern (to implement)

```typescript
// NEW - Server Component auth
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";

const headersList = await headers();
const userData = await getUserServer(headersList);
if (!userData) redirect("/sign-in");

// NEW - Server Action auth
import { auth } from "@/lib/auth";
const session = await auth.api.getSession({ headers: headersList });
if (!session) throw new Error("Unauthorized");
```

## Business Logic Migration

### 1. Test Creation Logic (from tests.py)

#### Business Rules:

- **Test Type**: Defaults to SAT, mandatory field
- **Subjects**:
  - For SAT: defaults to both EBRW and MATH if empty
  - Must contain at least EBRW or MATH
- **Question Counts** (subscription-based):
  - Premium users: EBRW=54, MATH=44
  - Free users: 10 questions per subject
- **Duration Calculation**:
  - EBRW: 71 seconds per question
  - MATH: 95 seconds per question
  - Other: 60 seconds per question
- **Test Limits**:
  - Free users: Maximum 3 tests
  - Premium users: Unlimited
- **Visibility**: Always PRIVATE for user-created tests

#### Implementation in `/src/lib/actions/test-prep/tests.ts`:

```typescript
"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, isNull, count } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { v4 as uuidv4 } from "uuid";

interface CreateTestRequest {
  testType?: "SAT" | "ACT" | "PSAT";
  subjects?: ("MATH" | "EBRW")[];
}

async function checkUserSubscription(userId: string) {
  // Check user's subscription status
  const [user] = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);

  // Implement subscription check logic
  return user?.subscriptionStatus === "active" || user?.oneTimePurchase;
}

async function calculateQuestionCount(isPremium: boolean, subject: string) {
  if (isPremium) {
    if (subject === "EBRW") return 54;
    if (subject === "MATH") return 44;
    return 30;
  }
  return 10;
}

async function calculateDuration(
  subjects: string[],
  questionsPerSubject: Record<string, number>
) {
  let totalDuration = 0;

  for (const subject of subjects) {
    const questionCount = questionsPerSubject[subject];
    if (subject === "EBRW") {
      totalDuration += questionCount * 71;
    } else if (subject === "MATH") {
      totalDuration += questionCount * 95;
    } else {
      totalDuration += questionCount * 60;
    }
  }

  return totalDuration;
}

export async function canCreateTest() {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });

  if (!session) {
    return { error: "Unauthorized" };
  }

  const isPremium = await checkUserSubscription(session.user.id);

  if (isPremium) {
    return {
      canCreate: true,
      isPremium: true,
      remainingTests: null,
      message: "Premium user - unlimited test creation",
    };
  }

  // Count existing tests for free users
  const [result] = await db
    .select({ count: count() })
    .from(schema.tests)
    .where(
      and(
        eq(schema.tests.createdBy, session.user.id),
        isNull(schema.tests.deletedAt)
      )
    );

  const existingTests = result?.count || 0;
  const remainingTests = Math.max(0, 3 - existingTests);

  return {
    canCreate: remainingTests > 0,
    isPremium: false,
    remainingTests,
    message:
      remainingTests > 0
        ? `Free user - ${remainingTests} tests remaining`
        : "Test creation limit reached. Upgrade to premium for unlimited tests.",
  };
}

export async function createTest(data: CreateTestRequest) {
  const result = await tryCatch(async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized");
    }

    const isPremium = await checkUserSubscription(session.user.id);

    // Check test creation limit for free users
    if (!isPremium) {
      const canCreate = await canCreateTest();
      if (!canCreate.canCreate) {
        throw new Error(canCreate.message);
      }
    }

    // Validate and set defaults
    const testType = data.testType || "SAT";
    let subjects = data.subjects || [];

    // SAT defaults to both subjects if none provided
    if (testType === "SAT" && subjects.length === 0) {
      subjects = ["EBRW", "MATH"];
    }

    // Validate SAT subjects
    if (testType === "SAT") {
      const hasValidSubject = subjects.some(
        (s) => s === "EBRW" || s === "MATH"
      );
      if (!hasValidSubject) {
        throw new Error("SAT tests must include EBRW or MATH");
      }
    }

    // Calculate questions per subject and duration
    const subjectQuestionCounts: Record<string, number> = {};

    for (const subject of subjects) {
      subjectQuestionCounts[subject] = await calculateQuestionCount(
        isPremium,
        subject
      );
    }

    const totalDuration = await calculateDuration(
      subjects,
      subjectQuestionCounts
    );

    // Create test config
    const config = {
      subjects,
      number_of_questions: subjectQuestionCounts[subjects[0]], // backward compatibility
      subject_question_counts: subjectQuestionCounts,
    };

    // Insert test
    const testId = uuidv4();
    const now = new Date().toISOString();

    await db.insert(schema.tests).values({
      id: testId,
      testType,
      totalDuration,
      config,
      visibility: "PRIVATE",
      createdBy: session.user.id,
      createdAt: now,
      updatedAt: now,
    });

    // TODO: Generate and associate questions
    // This would involve selecting questions from the questions table
    // and inserting into test_questions junction table

    return { success: true, testId };
  });

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}
```

### 2. Test Listing & Progress (Server Component)

#### Implementation in `/src/app/(dashboard)/test-prep/page.tsx`:

```typescript
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { redirect } from "next/navigation";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, isNull, desc } from "drizzle-orm";
import { Suspense } from "react";
import TestListClient from "@/components/test-prep/TestListClient";

async function getMyTests(userId: string, testType: string = "SAT") {
  // Get tests with user progress data
  const tests = await db
    .select({
      test: schema.tests,
      userTest: schema.userTests,
      responseCount: db.$count(schema.testResponses,
        and(
          eq(schema.testResponses.testId, schema.tests.id),
          eq(schema.testResponses.userId, userId)
        )
      )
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
        eq(schema.tests.testType, testType),
        isNull(schema.tests.deletedAt)
      )
    )
    .orderBy(desc(schema.tests.createdAt));

  // Get total questions for each test
  const testIds = tests.map(t => t.test.id);
  const questionCounts = await db
    .select({
      testId: schema.testQuestions.testId,
      count: db.$count()
    })
    .from(schema.testQuestions)
    .where(schema.testQuestions.testId.in(testIds))
    .groupBy(schema.testQuestions.testId);

  // Combine data
  return tests.map(({ test, userTest, responseCount }) => {
    const questionCount = questionCounts.find(q => q.testId === test.id)?.count || 0;

    return {
      ...test,
      status: userTest?.status || "NOT_STARTED",
      startedAt: userTest?.startedAt,
      finishedAt: userTest?.finishedAt,
      finalScore: userTest?.finalScore,
      duration: userTest?.duration,
      answeredQuestions: responseCount,
      totalQuestions: questionCount,
      progressPercentage: questionCount > 0 ? (responseCount / questionCount) * 100 : 0
    };
  });
}

export default async function TestPrepPage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    redirect("/sign-in");
  }

  return (
    <div className="space-y-6">
      <Suspense fallback={<div>Loading tests...</div>}>
        <TestListServer userId={userData.id} />
      </Suspense>
    </div>
  );
}

async function TestListServer({ userId }: { userId: string }) {
  const tests = await getMyTests(userId);

  return <TestListClient initialTests={tests} />;
}
```

### 3. Test Session Management

#### Implementation in `/src/lib/actions/test-prep/test-session.ts`:

```typescript
"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";

export async function startTest(testId: string) {
  const result = await tryCatch(async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized");
    }

    // Check if test exists and user has access
    const [test] = await db
      .select()
      .from(schema.tests)
      .where(eq(schema.tests.id, testId))
      .limit(1);

    if (!test) {
      throw new Error("Test not found");
    }

    if (test.visibility === "PRIVATE" && test.createdBy !== session.user.id) {
      throw new Error("Not authorized to access this test");
    }

    // Check if user test already exists
    const [existingUserTest] = await db
      .select()
      .from(schema.userTests)
      .where(
        and(
          eq(schema.userTests.userId, session.user.id),
          eq(schema.userTests.testId, testId)
        )
      )
      .limit(1);

    const now = new Date().toISOString();

    if (existingUserTest) {
      // Update existing record
      if (existingUserTest.status === "COMPLETED") {
        throw new Error("Test already completed");
      }

      await db
        .update(schema.userTests)
        .set({
          status: "IN_PROGRESS",
          startedAt: existingUserTest.startedAt || now,
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.userTests.userId, session.user.id),
            eq(schema.userTests.testId, testId)
          )
        );
    } else {
      // Create new user test record
      await db.insert(schema.userTests).values({
        userId: session.user.id,
        testId,
        status: "IN_PROGRESS",
        createdAt: now,
        startedAt: now,
        updatedAt: now,
      });
    }

    // Get test questions
    const questions = await db
      .select({
        question: schema.questions,
        response: schema.testResponses,
      })
      .from(schema.testQuestions)
      .innerJoin(
        schema.questions,
        eq(schema.questions.id, schema.testQuestions.questionId)
      )
      .leftJoin(
        schema.testResponses,
        and(
          eq(schema.testResponses.questionId, schema.questions.id),
          eq(schema.testResponses.testId, testId),
          eq(schema.testResponses.userId, session.user.id)
        )
      )
      .where(eq(schema.testQuestions.testId, testId));

    return {
      success: true,
      test,
      questions: questions.map((q) => ({
        ...q.question,
        userResponse: q.response,
      })),
    };
  });

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  revalidatePath("/test-prep");
  return result.data;
}

export async function saveResponse(data: {
  testId: string;
  questionId: string;
  response: any;
  timeSpent?: number;
}) {
  const result = await tryCatch(async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized");
    }

    const now = new Date().toISOString();

    // Check if response already exists
    const [existingResponse] = await db
      .select()
      .from(schema.testResponses)
      .where(
        and(
          eq(schema.testResponses.userId, session.user.id),
          eq(schema.testResponses.testId, data.testId),
          eq(schema.testResponses.questionId, data.questionId)
        )
      )
      .limit(1);

    if (existingResponse) {
      // Update existing response
      await db
        .update(schema.testResponses)
        .set({
          response: data.response,
          timeSpent: data.timeSpent || existingResponse.timeSpent,
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.testResponses.userId, session.user.id),
            eq(schema.testResponses.testId, data.testId),
            eq(schema.testResponses.questionId, data.questionId)
          )
        );
    } else {
      // Create new response
      await db.insert(schema.testResponses).values({
        userId: session.user.id,
        testId: data.testId,
        questionId: data.questionId,
        response: data.response,
        timeSpent: data.timeSpent,
        createdAt: now,
        updatedAt: now,
      });
    }

    return { success: true };
  });

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

export async function submitTest(testId: string) {
  const result = await tryCatch(async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized");
    }

    // Get user test record
    const [userTest] = await db
      .select()
      .from(schema.userTests)
      .where(
        and(
          eq(schema.userTests.userId, session.user.id),
          eq(schema.userTests.testId, testId)
        )
      )
      .limit(1);

    if (!userTest) {
      throw new Error("Test session not found");
    }

    if (userTest.status === "COMPLETED") {
      throw new Error("Test already completed");
    }

    // Calculate score (implement scoring logic)
    const score = await calculateTestScore(session.user.id, testId);

    const now = new Date().toISOString();
    const duration = userTest.startedAt
      ? Math.floor(
          (new Date(now).getTime() - new Date(userTest.startedAt).getTime()) /
            1000
        )
      : 0;

    // Update user test
    await db
      .update(schema.userTests)
      .set({
        status: "COMPLETED",
        finalScore: score.totalScore,
        duration,
        finishedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.userTests.userId, session.user.id),
          eq(schema.userTests.testId, testId)
        )
      );

    return {
      success: true,
      score: score.totalScore,
      duration,
      details: score.details,
    };
  });

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  revalidatePath("/test-prep");
  revalidatePath(`/test-prep/${testId}/results`);
  return result.data;
}

async function calculateTestScore(userId: string, testId: string) {
  // Implement scoring logic based on test_scoring.py
  // This is a simplified version - expand based on actual requirements

  const responses = await db
    .select()
    .from(schema.testResponses)
    .where(
      and(
        eq(schema.testResponses.userId, userId),
        eq(schema.testResponses.testId, testId)
      )
    );

  let correctCount = 0;
  const subjectScores: Record<string, { correct: number; total: number }> = {};

  for (const response of responses) {
    // Get question details
    const [question] = await db
      .select()
      .from(schema.questions)
      .where(eq(schema.questions.id, response.questionId))
      .limit(1);

    if (!question) continue;

    const subject = question.subject;
    if (!subjectScores[subject]) {
      subjectScores[subject] = { correct: 0, total: 0 };
    }

    subjectScores[subject].total++;

    // Evaluate response (implement actual evaluation logic)
    const isCorrect = await evaluateResponse(question, response.response);

    if (isCorrect) {
      correctCount++;
      subjectScores[subject].correct++;
    }

    // Update response with evaluation
    await db
      .update(schema.testResponses)
      .set({
        isCorrect,
        evaluationMetadata: {
          correct_answer: question.content?.correct_answer,
          explanation: question.content?.explanation,
        },
        evaluatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(schema.testResponses.userId, userId),
          eq(schema.testResponses.testId, testId),
          eq(schema.testResponses.questionId, response.questionId)
        )
      );
  }

  const totalScore = Math.round((correctCount / responses.length) * 1600);

  return {
    totalScore,
    details: {
      correctCount,
      totalQuestions: responses.length,
      subjectScores,
    },
  };
}

async function evaluateResponse(question: any, userResponse: any) {
  // Implement response evaluation logic
  // This depends on question type and structure
  return false; // Placeholder
}
```

### 4. Statistics & Analytics

#### Implementation in `/src/lib/actions/test-prep/test-stats.ts`:

```typescript
"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, gte, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function getTestStatistics(
  options: {
    period?: "30d" | "90d" | "180d" | "1y";
    granularity?: "daily" | "weekly" | "monthly";
  } = {}
) {
  const result = await tryCatch(async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized");
    }

    const periodDays = {
      "30d": 30,
      "90d": 90,
      "180d": 180,
      "1y": 365,
    }[options.period || "90d"];

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - periodDays);

    // Get completed tests in period
    const completedTests = await db
      .select({
        userTest: schema.userTests,
        test: schema.tests,
      })
      .from(schema.userTests)
      .innerJoin(schema.tests, eq(schema.tests.id, schema.userTests.testId))
      .where(
        and(
          eq(schema.userTests.userId, session.user.id),
          eq(schema.userTests.status, "COMPLETED"),
          gte(schema.userTests.finishedAt, startDate.toISOString())
        )
      )
      .orderBy(schema.userTests.finishedAt);

    // Calculate statistics
    const stats = {
      totalTests: completedTests.length,
      averageScore: 0,
      averageDuration: 0,
      improvement: 0,
      subjectPerformance: {} as Record<string, number>,
    };

    if (completedTests.length > 0) {
      const scores = completedTests.map((t) => t.userTest.finalScore || 0);
      const durations = completedTests.map((t) => t.userTest.duration || 0);

      stats.averageScore = Math.round(
        scores.reduce((a, b) => a + b, 0) / scores.length
      );
      stats.averageDuration = Math.round(
        durations.reduce((a, b) => a + b, 0) / durations.length
      );

      // Calculate improvement (first vs last test)
      if (completedTests.length > 1) {
        const firstScore = completedTests[0].userTest.finalScore || 0;
        const lastScore =
          completedTests[completedTests.length - 1].userTest.finalScore || 0;
        stats.improvement = lastScore - firstScore;
      }

      // Calculate subject performance
      for (const { test, userTest } of completedTests) {
        const config = test.config as any;
        const subjects = config?.subjects || [];

        for (const subject of subjects) {
          // Get subject-specific scores
          const subjectResponses = await db
            .select({
              response: schema.testResponses,
              question: schema.questions,
            })
            .from(schema.testResponses)
            .innerJoin(
              schema.questions,
              eq(schema.questions.id, schema.testResponses.questionId)
            )
            .where(
              and(
                eq(schema.testResponses.userId, session.user.id),
                eq(schema.testResponses.testId, test.id),
                eq(schema.questions.subject, subject)
              )
            );

          const correct = subjectResponses.filter(
            (r) => r.response.isCorrect
          ).length;
          const total = subjectResponses.length;

          if (total > 0) {
            const percentage = (correct / total) * 100;
            if (!stats.subjectPerformance[subject]) {
              stats.subjectPerformance[subject] = 0;
            }
            stats.subjectPerformance[subject] += percentage;
          }
        }
      }

      // Average subject performance
      for (const subject in stats.subjectPerformance) {
        stats.subjectPerformance[subject] = Math.round(
          stats.subjectPerformance[subject] / completedTests.length
        );
      }
    }

    // Get time series data for charts
    const timeSeriesData = await getTimeSeriesData(
      session.user.id,
      startDate,
      options.granularity || "weekly"
    );

    return {
      success: true,
      statistics: stats,
      timeSeriesData,
    };
  });

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

async function getTimeSeriesData(
  userId: string,
  startDate: Date,
  granularity: string
) {
  // Implement time series aggregation logic
  // This would group test results by the specified granularity
  // and return data suitable for charting

  const tests = await db
    .select()
    .from(schema.userTests)
    .where(
      and(
        eq(schema.userTests.userId, userId),
        eq(schema.userTests.status, "COMPLETED"),
        gte(schema.userTests.finishedAt, startDate.toISOString())
      )
    )
    .orderBy(schema.userTests.finishedAt);

  // Group by granularity and calculate averages
  // Implementation would depend on specific charting requirements

  return tests; // Placeholder - implement actual grouping logic
}

export async function getSubjectProgression(subject: "MATH" | "EBRW") {
  const result = await tryCatch(async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized");
    }

    // Get all test responses for the subject
    const responses = await db
      .select({
        response: schema.testResponses,
        question: schema.questions,
        test: schema.tests,
        userTest: schema.userTests,
      })
      .from(schema.testResponses)
      .innerJoin(
        schema.questions,
        eq(schema.questions.id, schema.testResponses.questionId)
      )
      .innerJoin(schema.tests, eq(schema.tests.id, schema.testResponses.testId))
      .innerJoin(
        schema.userTests,
        and(
          eq(schema.userTests.testId, schema.tests.id),
          eq(schema.userTests.userId, session.user.id)
        )
      )
      .where(
        and(
          eq(schema.testResponses.userId, session.user.id),
          eq(schema.questions.subject, subject),
          eq(schema.userTests.status, "COMPLETED")
        )
      )
      .orderBy(schema.userTests.finishedAt);

    // Group by test and calculate progression
    const progression = [];
    const testGroups = new Map();

    for (const item of responses) {
      const testId = item.test.id;
      if (!testGroups.has(testId)) {
        testGroups.set(testId, {
          test: item.test,
          userTest: item.userTest,
          responses: [],
        });
      }
      testGroups.get(testId).responses.push(item.response);
    }

    for (const [testId, group] of testGroups) {
      const correct = group.responses.filter((r) => r.isCorrect).length;
      const total = group.responses.length;
      const percentage = total > 0 ? (correct / total) * 100 : 0;

      progression.push({
        testId,
        date: group.userTest.finishedAt,
        score: percentage,
        correctCount: correct,
        totalQuestions: total,
      });
    }

    return {
      success: true,
      subject,
      progression,
    };
  });

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}
```

## Component Migration Strategy

### 1. Server Components (Default)

All page.tsx files should be async server components that:

- Fetch data directly from database
- Pass data to client components
- Use Suspense for loading states

### 2. Client Components

Create separate client components for:

- Interactive UI elements
- Form submissions
- Real-time updates
- State management

### Example Client Component Pattern:

```typescript
// components/test-prep/TestListClient.tsx
"use client";

import { useState, useTransition } from "react";
import { createTest, deleteTest } from "@/lib/actions/test-prep/tests";

interface TestListClientProps {
  initialTests: any[];
}

export default function TestListClient({ initialTests }: TestListClientProps) {
  const [tests, setTests] = useState(initialTests);
  const [isPending, startTransition] = useTransition();

  const handleCreateTest = async () => {
    startTransition(async () => {
      const result = await createTest({ testType: "SAT" });
      if (result.success) {
        // Refresh or update UI
      }
    });
  };

  const handleDeleteTest = async (testId: string) => {
    startTransition(async () => {
      const result = await deleteTest(testId);
      if (result.success) {
        setTests(tests.filter(t => t.id !== testId));
      }
    });
  };

  return (
    // UI implementation
    <div>
      {/* Test list UI */}
    </div>
  );
}
```

## Migration Steps

### Phase 1: Setup Actions Structure

1. Create `/src/lib/actions/test-prep/` directory
2. Implement core action files with proper auth
3. Remove all fetchWithAuth imports

### Phase 2: Migrate Test Management

1. Update test creation flow
2. Implement test listing with server components
3. Add test deletion functionality

### Phase 3: Migrate Test Taking

1. Implement test session management
2. Create response saving logic
3. Add test submission and scoring

### Phase 4: Migrate Analytics

1. Implement statistics calculations
2. Create time-series data aggregation
3. Add subject progression tracking

### Phase 5: Cleanup

1. Remove all next-auth references
2. Delete unused API call functions
3. Update all import paths

## Important Considerations

### 1. JSONB Field Handling

```typescript
// When reading JSONB fields
const config = test.config as {
  subjects: string[];
  number_of_questions: number;
  subject_question_counts: Record<string, number>;
};

// When writing JSONB fields
const config = JSON.parse(
  JSON.stringify({
    subjects: ["MATH", "EBRW"],
    // ... other fields
  })
);
```

### 2. Error Handling Pattern

```typescript
// Use tryCatch wrapper for all actions
const result = await tryCatch(async () => {
  // Action logic
});

if (result.error) {
  return { success: false, error: result.error.message };
}

return result.data;
```

### 3. Revalidation Strategy

```typescript
// After mutations, revalidate affected paths
revalidatePath("/test-prep");
revalidatePath(`/test-prep/${testId}/results`);
```

### 4. Streaming Pattern

```typescript
// Use Suspense boundaries for better UX
<Suspense fallback={<TestListSkeleton />}>
  <TestListServer />
</Suspense>
```

## Testing Checklist [Manual]

- [ ] User can create tests with proper limits
- [ ] Test creation respects subscription status
- [ ] Tests display with correct progress
- [ ] Test taking flow works smoothly
- [ ] Responses save correctly
- [ ] Scoring calculates accurately
- [ ] Statistics display properly
- [ ] Time-series data aggregates correctly
- [ ] All auth checks work properly
- [ ] No next-auth references remain
- [ ] All fetchWithAuth calls removed
- [ ] Database queries optimized
- [ ] Error handling comprehensive
- [ ] Loading states smooth
- [ ] Revalidation working
