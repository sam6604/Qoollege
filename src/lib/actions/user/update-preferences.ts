"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import type { PreferencesData } from "@/types/preferences";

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
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // TODO: To run the recommendation engine

  // Revalidate the preferences page to show updated data
  revalidatePath("/preferences");

  return result.data;
}
