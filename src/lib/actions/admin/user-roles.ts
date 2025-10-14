"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { tryCatch } from "@/lib/try-catch";
import getUserServer from "@/utils/get-user-server";
import { randomUUID } from "crypto";

/**
 * Assign a role to a user
 */
export async function assignUserRole(userId: string, role: string) {
  return await tryCatch(async () => {
    // Get current user and verify superuser privileges
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    
    if (!currentUser) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUserRoles = Array.isArray(currentUser.roles)
      ? currentUser.roles.map((r: { role: string }) => r.role)
      : [];

    if (!currentUserRoles.includes("SUPERUSER")) {
      throw new Error("Unauthorized - Superuser privileges required");
    }

    // Check if role assignment already exists
    const existingRole = await db
      .select()
      .from(schema.userRoles)
      .where(
        and(
          eq(schema.userRoles.userId, userId),
          eq(schema.userRoles.role, role)
        )
      )
      .limit(1);

    if (existingRole.length > 0) {
      return { message: "Role already assigned" };
    }

    // Assign the role
    await db.insert(schema.userRoles).values({
      id: randomUUID(),
      userId,
      role,
    });

    revalidatePath("/admin/users");
    return { message: "Role assigned successfully" };
  });
}

/**
 * Remove a role from a user
 */
export async function removeUserRole(userId: string, role: string) {
  return await tryCatch(async () => {
    // Get current user and verify superuser privileges
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    
    if (!currentUser) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUserRoles = Array.isArray(currentUser.roles)
      ? currentUser.roles.map((r: { role: string }) => r.role)
      : [];

    if (!currentUserRoles.includes("SUPERUSER")) {
      throw new Error("Unauthorized - Superuser privileges required");
    }

    // Remove the role
    await db
      .delete(schema.userRoles)
      .where(
        and(
          eq(schema.userRoles.userId, userId),
          eq(schema.userRoles.role, role)
        )
      );

    revalidatePath("/admin/users");
    return { message: "Role removed successfully" };
  });
}

/**
 * Update user roles (assign and remove multiple roles)
 */
export async function updateUserRoles(
  userId: string,
  rolesToAdd: string[],
  rolesToRemove: string[]
) {
  return await tryCatch(async () => {
    // Get current user and verify superuser privileges
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    
    if (!currentUser) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUserRoles = Array.isArray(currentUser.roles)
      ? currentUser.roles.map((r: { role: string }) => r.role)
      : [];

    if (!currentUserRoles.includes("SUPERUSER")) {
      throw new Error("Unauthorized - Superuser privileges required");
    }

    // Process role additions
    const addPromises = rolesToAdd.map(role =>
      db.insert(schema.userRoles).values({
        id: randomUUID(),
        userId,
        role,
      }).onConflictDoNothing()
    );

    // Process role removals
    const removePromises = rolesToRemove.map(role =>
      db
        .delete(schema.userRoles)
        .where(
          and(
            eq(schema.userRoles.userId, userId),
            eq(schema.userRoles.role, role)
          )
        )
    );

    // Execute all operations
    await Promise.all([...addPromises, ...removePromises]);

    revalidatePath("/admin/users");
    return { 
      message: "User roles updated successfully",
      added: rolesToAdd.length,
      removed: rolesToRemove.length
    };
  });
}
