"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { headers } from "next/headers";

/**
 * Get the effective user ID for data fetching.
 * - For regular users: returns their own ID
 * - For LINKED users: returns the selected student's ID if they have access
 *
 * @param selectedStudentId - The student ID from the client context (optional)
 * @returns The user ID to use for fetching data
 */
export async function getEffectiveUserId(selectedStudentId?: string | null) {
  const headersList = await headers();
  const session = await auth.api.getSession({
    headers: headersList,
  });

  if (!session) {
    throw new Error("Unauthorized - Please sign in again");
  }

  const currentUserId = session.user.id;

  // If no selected student or it's the current user, return current user
  if (!selectedStudentId || selectedStudentId === currentUserId) {
    return currentUserId;
  }

  // Check if the current user has LINKED role
  const userRoles = await db.query.userRoles.findMany({
    where: eq(schema.userRoles.userId, currentUserId),
  });

  const isLinked = userRoles.some((role) => role.role === "LINKED");

  if (!isLinked) {
    // Not a linked user, return their own ID
    return currentUserId;
  }

  // Verify the linked user has access to the selected student
  const access = await db.query.linkedAccountAccess.findFirst({
    where: and(
      eq(schema.linkedAccountAccess.linkedUserId, currentUserId),
      eq(schema.linkedAccountAccess.studentUserId, selectedStudentId)
    ),
  });

  if (!access) {
    throw new Error("Access denied to this student's data");
  }

  // Return the selected student's ID
  return selectedStudentId;
}

/**
 * Get detailed user info for the effective user
 */
export async function getEffectiveUserDetails(
  selectedStudentId?: string | null
) {
  const effectiveUserId = await getEffectiveUserId(selectedStudentId);

  const user = await db.query.user.findFirst({
    where: eq(schema.user.id, effectiveUserId),
  });

  if (!user) {
    throw new Error("User not found");
  }

  return {
    ...user,
    isViewingAsLinked:
      effectiveUserId !==
      (await auth.api.getSession({ headers: await headers() }))?.user.id,
  };
}
