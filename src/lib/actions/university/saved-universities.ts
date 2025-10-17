"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";

/**
 * Get all saved university IDs for the current user
 */
export async function getSavedUniversityIds() {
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

      // Fetch saved universities for the user
      const savedUniversities = await db
        .select({
          universityId: schema.savedUniversities.universityId,
        })
        .from(schema.savedUniversities)
        .where(eq(schema.savedUniversities.userId, session.user.id));

      return {
        success: true,
        data: savedUniversities.map((su) => su.universityId),
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

/**
 * Toggle save state for a university
 */
export async function toggleSaveUniversity(universityId: string) {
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

      // Validate UUID format
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          universityId
        )
      ) {
        throw new Error("Invalid university ID format. Must be a valid UUID.");
      }

      // Check if already saved
      const existingSave = await db
        .select()
        .from(schema.savedUniversities)
        .where(
          and(
            eq(schema.savedUniversities.userId, session.user.id),
            eq(schema.savedUniversities.universityId, universityId)
          )
        )
        .limit(1);

      let isSaved: boolean;
      let message: string;

      if (existingSave.length > 0) {
        // Remove from saved
        await db
          .delete(schema.savedUniversities)
          .where(
            and(
              eq(schema.savedUniversities.userId, session.user.id),
              eq(schema.savedUniversities.universityId, universityId)
            )
          );

        isSaved = false;
        message = "University removed from saved list";
      } else {
        // Add to saved
        await db.insert(schema.savedUniversities).values({
          id: randomUUID(),
          userId: session.user.id,
          universityId: universityId,
        });

        isSaved = true;
        message = "University saved successfully";
      }

      return {
        success: true,
        isSaved,
        message,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message, isSaved: false };
  }

  // Revalidate the universities page to show updated data
  revalidatePath("/universities");

  return result.data;
}
