"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

/**
 * Initializes surveyStartAt for the current user if it's null.
 * This is a one-time operation - surveyStartAt is immutable once set.
 * @returns The current or newly set surveyStartAt value, or null if user not found
 */
export async function initializeSurveyStart() {
  const result = await tryCatch(
    (async () => {
      // Get the current session using Better Auth
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      // Check if user is authenticated
      if (!session?.user?.id) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const userId = session.user.id;

      // First, check if surveyStartAt is already set
      const user = await db
        .select({ surveyStartAt: schema.user.surveyStartAt })
        .from(schema.user)
        .where(eq(schema.user.id, userId))
        .limit(1);

      if (user.length === 0) {
        console.error("[Survey] User not found in database:", userId);
        throw new Error("User not found");
      }

      // If surveyStartAt is already set, return it
      if (user[0].surveyStartAt) {
        console.log("[Survey] surveyStartAt already initialized for user:", {
          userId,
          surveyStartAt: user[0].surveyStartAt,
        });
        return { surveyStartAt: user[0].surveyStartAt };
      }

      // Initialize surveyStartAt only if it's null
      const now = new Date().toISOString();
      console.log("[Survey] Initializing surveyStartAt for user:", {
        userId,
        timestamp: now,
      });
      
      const updatedRows = await db
        .update(schema.user)
        .set({ surveyStartAt: now, updatedAt: now })
        .where(
          and(
            eq(schema.user.id, userId),
            isNull(schema.user.surveyStartAt)
          )
        )
        .returning({ surveyStartAt: schema.user.surveyStartAt });

      // Verify the update actually happened
      if (updatedRows.length === 0) {
        console.warn("[Survey] Update did not affect any rows - surveyStartAt may have been set concurrently:", {
          userId,
        });
        // Re-fetch to get the current value (might have been set by another request)
        const recheck = await db
          .select({ surveyStartAt: schema.user.surveyStartAt })
          .from(schema.user)
          .where(eq(schema.user.id, userId))
          .limit(1);
        
        if (recheck.length > 0 && recheck[0].surveyStartAt) {
          return { surveyStartAt: recheck[0].surveyStartAt };
        }
        
        throw new Error("Failed to initialize surveyStartAt - no rows updated");
      }

      console.log("[Survey] surveyStartAt successfully initialized:", {
        userId,
        surveyStartAt: updatedRows[0].surveyStartAt,
      });

      return { surveyStartAt: updatedRows[0].surveyStartAt };
    })()
  );

  if (result.error) {
    console.error("[Survey] Failed to initialize surveyStartAt:", result.error);
    return { surveyStartAt: null, error: result.error.message };
  }

  return result.data;
}
