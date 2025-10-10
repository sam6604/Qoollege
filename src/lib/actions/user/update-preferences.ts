"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import type { PreferencesData } from "@/types/preferences";
import { env } from "@/env";
import { Client } from "@upstash/qstash";

export async function updateUserPreferences(preferences: PreferencesData) {
  const result = await tryCatch(
    (async () => {
      // Get the current session using Better Auth
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      // Check if user is authenticated
      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // Convert preferences object to JSON string for storage
      const preferencesJson = JSON.stringify(preferences);

      // Update the user's preferences in the database
      await db
        .update(schema.user)
        .set({
          preference: preferencesJson,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.user.id, session.user.id));

      return {
        success: true,
        message: "Preferences updated successfully",
        userId: session.user.id,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Trigger recommendation generation using QStash
  // QStash handles retries and async processing
  if (result.data?.userId) {
    try {
      const qstashClient = new Client({
        token: env.QSTASH_TOKEN,
      });

      // Publish message to QStash - it will call our API endpoint
      const res = await qstashClient.publishJSON({
        // url: `https://tricky-areas-wish.loca.lt/api/recommendations/generate`,
        url: `${env.NEXT_PUBLIC_PORTAL_URL}/api/recommendations/generate`,
        body: {
          userId: result.data.userId,
        },
        // Optional: Configure retries
        retries: 3,
        // Optional: Add delay if needed
        // delay: 5, // seconds
      });
      console.log(res);

      console.log(
        "Recommendation generation queued successfully for user:",
        result.data.userId
      );
    } catch (error) {
      console.error("Failed to queue recommendation generation:", error);
      // Don't throw - preference update already succeeded
      // The user can manually trigger recommendations later
    }
  }

  // Revalidate the preferences page to show updated data
  revalidatePath("/preferences");

  return result.data;
}
