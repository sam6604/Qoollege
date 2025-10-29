"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { tryCatch } from "@/lib/try-catch";
import getUserServer from "@/utils/get-user-server";
import { randomUUID } from "crypto";

// Valid roles in the system
// Note: SUPERUSER and PARENT roles are managed separately from the AssignRolePopover component
const VALID_ROLES = ["SUPERUSER", "STAFF", "COUNSELOR", "STUDENT", "PARENT"] as const;
type ValidRole = typeof VALID_ROLES[number];

/**
 * Validate if a role is valid (role-specific validation)
 */
function validateRole(role: string): role is ValidRole {
  return VALID_ROLES.includes(role as ValidRole);
}

/**
 * Check if user exists in the system
 */
async function validateUserExists(userId: string): Promise<boolean> {
  const user = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  
  return user.length > 0;
}

/**
 * Check if removing a SUPERUSER role would leave no superusers
 */
async function wouldRemoveLastSuperuser(userId: string, role: string): Promise<boolean> {
  if (role !== "SUPERUSER") return false;
  
  // Check if the user being modified has SUPERUSER role
  const userHasSuperuser = await db
    .select()
    .from(schema.userRoles)
    .where(
      and(
        eq(schema.userRoles.userId, userId),
        eq(schema.userRoles.role, "SUPERUSER")
      )
    )
    .limit(1);
  
  if (userHasSuperuser.length === 0) return false;
  
  // Count total superusers
  const superuserCount = await db
    .select({ count: sql`count(*)` })
    .from(schema.userRoles)
    .where(eq(schema.userRoles.role, "SUPERUSER"));
  
  return Number(superuserCount[0]?.count || 0) <= 1;
}

/**
 * Assign a role to a user
 */
export async function assignUserRole(userId: string, role: string) {
  return await tryCatch((async () => {
    // Role-specific validation: Valid roles
    if (!validateRole(role)) {
      throw new Error(`Invalid role: ${role}. Valid roles are: ${VALID_ROLES.join(", ")}`);
    }

    // Role-specific validation: User existence
    if (!(await validateUserExists(userId))) {
      throw new Error("User not found");
    }

    // Role-specific validation: Authorization (SUPERUSER required)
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

    // Role-specific validation: Business rule (no duplicate roles)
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

    revalidatePath("/admin/user-management");
    return { message: "Role assigned successfully" };
  })());
}

/**
 * Remove a role from a user
 */
export async function removeUserRole(userId: string, role: string) {
  return await tryCatch((async () => {
    // Role-specific validation: Valid roles
    if (!validateRole(role)) {
      throw new Error(`Invalid role: ${role}. Valid roles are: ${VALID_ROLES.join(", ")}`);
    }

    // Role-specific validation: User existence
    if (!(await validateUserExists(userId))) {
      throw new Error("User not found");
    }

    // Role-specific validation: Authorization (SUPERUSER required)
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

    // Role-specific validation: Business rule (no last superuser removal)
    if (await wouldRemoveLastSuperuser(userId, role)) {
      throw new Error("Cannot remove the last SUPERUSER role. At least one superuser must remain in the system.");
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

    revalidatePath("/admin/user-management");
    return { message: "Role removed successfully" };
  })());
}

/**
 * Update user roles (assign and remove multiple roles)
 */
export async function updateUserRoles(
  userId: string,
  rolesToAdd: string[],
  rolesToRemove: string[]
) {
  return await tryCatch((async () => {
    // Role-specific validation: Valid roles
    const allRoles = [...rolesToAdd, ...rolesToRemove];
    const invalidRoles = allRoles.filter(role => !validateRole(role));
    if (invalidRoles.length > 0) {
      throw new Error(`Invalid roles: ${invalidRoles.join(", ")}. Valid roles are: ${VALID_ROLES.join(", ")}`);
    }

    // Role-specific validation: User existence
    if (!(await validateUserExists(userId))) {
      throw new Error("User not found");
    }

    // Role-specific validation: Authorization (SUPERUSER required)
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

    // Role-specific validation: Business rule (no last superuser removal)
    for (const role of rolesToRemove) {
      if (await wouldRemoveLastSuperuser(userId, role)) {
        throw new Error("Cannot remove the last SUPERUSER role. At least one superuser must remain in the system.");
      }
    }

    // Process role additions (business rule: no duplicate roles handled by onConflictDoNothing)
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

    // Fetch updated user roles to return in response
    const updatedRoles = await db
      .select({ role: schema.userRoles.role })
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, userId));

    const updatedRolesArray = updatedRoles.map(r => r.role);

    revalidatePath("/admin/user-management");
    return { 
      message: "User roles updated successfully",
      added: rolesToAdd.length,
      removed: rolesToRemove.length,
      updatedRoles: updatedRolesArray
    };
  })());
}

