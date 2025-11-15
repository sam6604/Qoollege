"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function markQuestionUnpublished(questionId: string) {
  return tryCatch((async () => {
    // Only allow in development environment
    if (process.env.NODE_ENV !== "development") {
      throw new Error("This action is only available in development");
    }
    
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });
    if (!session) throw new Error("Unauthorized");
    
    // Update question status to DRAFT (unpublished)
    await db
      .update(schema.questions)
      .set({ 
        status: "DRAFT",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.questions.id, questionId));
    
    return { success: true };
  })());
}

