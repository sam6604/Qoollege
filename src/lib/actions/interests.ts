"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";

export async function getInterestsWithUserSelection() {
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

      // Fetch all interests
      const allInterests = await db.select().from(schema.interest);

      // Fetch user's selected interests
      const userInterests = await db
        .select()
        .from(schema.userInterest)
        .where(eq(schema.userInterest.userId, session.user.id));

      // Create a set of selected interest IDs for quick lookup
      const selectedIds = new Set(userInterests.map((ui) => ui.interestId));

      // Merge interests with selection status
      const mergedInterests = allInterests.map((interest) => ({
        id: interest.id,
        name: interest.name || "",
        selected: selectedIds.has(interest.id),
      }));

      return {
        success: true,
        data: mergedInterests,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

export async function selectInterest(interestId: string) {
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

      // Check if already selected
      const existing = await db
        .select()
        .from(schema.userInterest)
        .where(
          and(
            eq(schema.userInterest.userId, session.user.id),
            eq(schema.userInterest.interestId, interestId)
          )
        );

      if (existing.length > 0) {
        throw new Error("Interest already selected");
      }

      // Insert user interest relationship
      await db.insert(schema.userInterest).values({
        userId: session.user.id,
        interestId: interestId,
        createdAt: new Date().toISOString(),
      });

      return {
        success: true,
        message: "Interest selected successfully",
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Revalidate the settings page to show updated data
  revalidatePath("/settings");

  return result.data;
}

export async function unselectInterest(interestId: string) {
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

      // Remove user interest relationship
      const deleted = await db
        .delete(schema.userInterest)
        .where(
          and(
            eq(schema.userInterest.userId, session.user.id),
            eq(schema.userInterest.interestId, interestId)
          )
        )
        .returning();

      if (deleted.length === 0) {
        throw new Error("Interest not found or not selected by user");
      }

      return {
        success: true,
        message: "Interest unselected successfully",
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Revalidate the settings page to show updated data
  revalidatePath("/settings");

  return result.data;
}

export async function createInterest(interestName: string) {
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

      if (!interestName || interestName.trim().length < 2) {
        throw new Error("Interest name must be at least 2 characters long");
      }

      const trimmedName = interestName.trim();

      // Check if interest already exists (case-insensitive)
      const existingInterests = await db.select().from(schema.interest);
      const normalized = trimmedName.toLowerCase().replace(/\s+/g, " ");
      const alreadyExists = existingInterests.some(
        (interest) =>
          interest.name?.trim().toLowerCase().replace(/\s+/g, " ") ===
          normalized
      );

      if (alreadyExists) {
        throw new Error("This interest already exists");
      }

      // Create new interest
      const newInterest = await db
        .insert(schema.interest)
        .values({
          id: randomUUID(),
          name: trimmedName,
        })
        .returning();

      return {
        success: true,
        message: "Interest created successfully",
        data: {
          id: newInterest[0].id,
          name: newInterest[0].name || "",
          selected: false,
        },
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Revalidate the settings page to show updated data
  revalidatePath("/settings");

  return result.data;
}

export async function createAndSelectInterest(interestName: string) {
  const result = await tryCatch(
    (async () => {
      // First create the interest
      const createResult = await createInterest(interestName);

      if (!createResult.success) {
        throw new Error(
          "error" in createResult
            ? createResult.error
            : "Failed to create interest"
        );
      }

      // Then select it for the user
      if ("data" in createResult) {
        const selectResult = await selectInterest(createResult.data.id);

        if (!selectResult.success) {
          throw new Error(
            "error" in selectResult
              ? selectResult.error
              : "Failed to select interest"
          );
        }

        return {
          success: true,
          message: "Interest created and selected successfully",
          data: {
            ...createResult.data,
            selected: true,
          },
        };
      } else {
        throw new Error("Failed to create interest");
      }
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}
