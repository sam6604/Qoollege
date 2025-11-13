"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function completePracticeSession(practiceSessionId: string) {
  return tryCatch((async () => {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });
    if (!session) throw new Error("Unauthorized");
    
    // Mark as completed
    await db
      .update(schema.practiceSessions)
      .set({ completedAt: new Date().toISOString() })
      .where(eq(schema.practiceSessions.id, practiceSessionId));
    
    return { success: true };
  })());
}

