"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import type { Subject } from "@/types/test-prep";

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
  const isFreeUser = user.stripeSubscriptionStatus !== "active";
  
  // Calculate max questions based on subscription and subjects selected
  let maxQuestions: number;
  
  if (isFreeUser) {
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

