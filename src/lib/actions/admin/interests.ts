// server component to manage interests in the admin panel
"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, sql, and, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import getUserServer from "@/utils/get-user-server";

// Validation constants
const MIN_INTEREST_NAME_LENGTH = 2;
const MAX_INTEREST_NAME_LENGTH = 255;

export interface Interest {
  id: string;
  name: string;
}

/**
 * Get all interests from the database
 */
export async function getAllInterests() {
  return await tryCatch(
    (async () => {
      const interests = await db.select().from(schema.interest);
      return interests.map((interest) => ({
        id: interest.id,
        name: interest.name || "",
      }));
    })()
  );
}

/**
 * Create a new interest (admin only)
 */
export async function createInterest(name: string) {
  return await tryCatch(
    (async () => {
      // Check authentication and authorization
      const headersList = await headers();
      const currentUser = await getUserServer(headersList);

      if (!currentUser) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const currentUserRoles = Array.isArray(currentUser.roles)
        ? currentUser.roles.map((r: { role: string }) => r.role)
        : [];

      if (!currentUserRoles.includes("STAFF") && !currentUserRoles.includes("SUPERUSER")) {
        throw new Error("Unauthorized - Staff or Superuser privileges required");
      }

      // Validate input
      const trimmedName = name.trim();
      if (!trimmedName || trimmedName.length < MIN_INTEREST_NAME_LENGTH) {
        throw new Error(`Interest name must be at least ${MIN_INTEREST_NAME_LENGTH} characters long`);
      }
      if (trimmedName.length > MAX_INTEREST_NAME_LENGTH) {
        throw new Error(`Interest name must be no more than ${MAX_INTEREST_NAME_LENGTH} characters long`);
      }

      // Check if interest already exists (case-insensitive, whitespace-normalized)
      // Uses database-level normalization for efficient query without loading all rows
      const normalized = trimmedName.toLowerCase().replace(/\s+/g, " ");
      const existingInterest = await db
        .select()
        .from(schema.interest)
        .where(
          sql`LOWER(REGEXP_REPLACE(TRIM(${schema.interest.name}), '\\s+', ' ', 'g')) = ${normalized}`
        )
        .limit(1);

      if (existingInterest.length > 0) {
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

      revalidatePath("/admin/interests");

      return {
        id: newInterest[0].id,
        name: newInterest[0].name || "",
      };
    })()
  );
}

/**
 * Update an existing interest (admin only)
 */
export async function updateInterest(id: string, name: string) {
  return await tryCatch(
    (async () => {
      // Check authentication and authorization
      const headersList = await headers();
      const currentUser = await getUserServer(headersList);

      if (!currentUser) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const currentUserRoles = Array.isArray(currentUser.roles)
        ? currentUser.roles.map((r: { role: string }) => r.role)
        : [];

      if (!currentUserRoles.includes("STAFF") && !currentUserRoles.includes("SUPERUSER")) {
        throw new Error("Unauthorized - Staff or Superuser privileges required");
      }

      // Validate input
      const trimmedName = name.trim();
      if (!trimmedName || trimmedName.length < MIN_INTEREST_NAME_LENGTH) {
        throw new Error(`Interest name must be at least ${MIN_INTEREST_NAME_LENGTH} characters long`);
      }
      if (trimmedName.length > MAX_INTEREST_NAME_LENGTH) {
        throw new Error(`Interest name must be no more than ${MAX_INTEREST_NAME_LENGTH} characters long`);
      }

      // Check if interest exists
      const existingInterest = await db
        .select()
        .from(schema.interest)
        .where(eq(schema.interest.id, id))
        .limit(1);

      if (existingInterest.length === 0) {
        throw new Error("Interest not found");
      }

      // Check if another interest with the same name exists (case-insensitive, whitespace-normalized)
      // Uses database-level normalization for efficient query without loading all rows
      const normalized = trimmedName.toLowerCase().replace(/\s+/g, " ");
      const duplicateInterest = await db
        .select()
        .from(schema.interest)
        .where(
          and(
            ne(schema.interest.id, id),
            sql`LOWER(REGEXP_REPLACE(TRIM(${schema.interest.name}), '\\s+', ' ', 'g')) = ${normalized}`
          )
        )
        .limit(1);

      if (duplicateInterest.length > 0) {
        throw new Error("An interest with this name already exists");
      }

      // Update interest
      const updatedInterest = await db
        .update(schema.interest)
        .set({ name: trimmedName })
        .where(eq(schema.interest.id, id))
        .returning();

      revalidatePath("/admin/interests");

      return {
        id: updatedInterest[0].id,
        name: updatedInterest[0].name || "",
      };
    })()
  );
}

/**
 * Delete an interest (admin only)
 */
export async function deleteInterest(id: string) {
  return await tryCatch(
    (async () => {
      // Check authentication and authorization
      const headersList = await headers();
      const currentUser = await getUserServer(headersList);

      if (!currentUser) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const currentUserRoles = Array.isArray(currentUser.roles)
        ? currentUser.roles.map((r: { role: string }) => r.role)
        : [];

      if (!currentUserRoles.includes("STAFF") && !currentUserRoles.includes("SUPERUSER")) {
        throw new Error("Unauthorized - Staff or Superuser privileges required");
      }

      // Check if interest exists
      const existingInterest = await db
        .select()
        .from(schema.interest)
        .where(eq(schema.interest.id, id))
        .limit(1);

      if (existingInterest.length === 0) {
        throw new Error("Interest not found");
      }

      // Delete interest
      await db.delete(schema.interest).where(eq(schema.interest.id, id));

      revalidatePath("/admin/interests");

      return { message: "Interest deleted successfully" };
    })()
  );
}


