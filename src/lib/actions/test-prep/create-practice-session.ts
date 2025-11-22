"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, or, sql, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import type { Subject } from "@/types/test-prep";
import { isFreeUser } from "@/lib/utils/subscription";

export async function createPracticeSession(subjects: Subject[]) {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });
  
  if (!session) throw new Error("Unauthorized");
  
  const practiceId = randomUUID();
  const now = new Date().toISOString();
  
  // Get user data to check subscription status
  const userData = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.id, session.user.id))
    .limit(1);
  
  if (userData.length === 0) {
    throw new Error("User not found");
  }
  
  const user = userData[0];
  
  // Check for ongoing timed tests
  const ongoingTimedTests = await db
    .select({
      testId: schema.userTests.testId,
      status: schema.userTests.status,
    })
    .from(schema.userTests)
    .where(
      and(
        eq(schema.userTests.userId, session.user.id),
        inArray(schema.userTests.status, ["NOT_STARTED", "IN_PROGRESS"])
      )
    )
    .limit(1);
  
  if (ongoingTimedTests.length > 0) {
    throw new Error(
      "You have an ongoing timed test. Please complete or submit it before starting a practice session."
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
        eq(schema.practiceSessions.userId, session.user.id),
        sql`${schema.practiceSessions.completedAt} IS NULL`
      )
    )
    .limit(1);
  
  if (ongoingPracticeSessions.length > 0) {
    throw new Error(
      "You have an ongoing practice session. Please complete it before starting a new one."
    );
  }
  const isFree = isFreeUser(user.stripeSubscriptionStatus);

  // Calculate max questions based on subscription and subjects selected
  let maxQuestions: number;
  
  if (isFree) {
    // Free users: 10 questions per subject
    // EBRW only = 10, Math only = 10, EBRW + Math = 20
    maxQuestions = subjects.length * 10;
  } else {
    // Paid users: 50 for one subject, 100 for both subjects
    maxQuestions = subjects.length === 1 ? 50 : 100;
  }
  
  // Create test entry with isPracticeMode flag
  await db.insert(schema.tests).values({
    id: practiceId,
    testType: "SAT",
    totalDuration: 0, // No timer
    config: {
      isPracticeMode: true,
      subjects: subjects,
      maxQuestions: maxQuestions,
    },
    visibility: "PRIVATE",
    createdBy: session.user.id,
    createdAt: now,
    updatedAt: now,
  });
  
  // Create practice session summary
  await db.insert(schema.practiceSessions).values({
    id: practiceId,
    userId: session.user.id,
    createdAt: now,
  });
  
  return { practiceSessionId: practiceId };
}

