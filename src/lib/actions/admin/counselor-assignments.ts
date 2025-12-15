"use server";

import { db } from "@/db/db";
import { linkedAccountAccess, user, userRoles } from "@/db/schema";
import { eq, and, ilike, or, sql, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { randomUUID } from "crypto";

// Types
export interface CounselorAssignment {
  id: string;
  counselorId: string;
  studentId: string;
  createdAt: string;
  counselor: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  } | null;
  student: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  } | null;
}

export interface UserOption {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

export interface AssignmentStats {
  totalCounselors: number;
  totalStudents: number;
  unassignedStudents: number;
}

export interface PaginatedAssignments {
  data: CounselorAssignment[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
}

// Helper function to check if user has SUPERUSER role
async function requireSuperuser() {
  const headersList = await headers();
  const currentUser = await getUserServer(headersList);

  if (!currentUser) {
    throw new Error("Unauthorized: Not authenticated");
  }

  const roles = currentUser.roles?.map((r) => r.role) || [];
  if (!roles.includes("SUPERUSER")) {
    throw new Error("Unauthorized: SUPERUSER access required");
  }

  return currentUser;
}

/**
 * Get paginated counselor-student assignments with related user data
 * Uses linked_account_access table filtered by linkage_type = "COUNSELOR"
 */
export async function getAssignments(
  page: number = 1,
  pageSize: number = 10
): Promise<PaginatedAssignments> {
  await requireSuperuser();

  const offset = (page - 1) * pageSize;

  // Get total count of COUNSELOR linkages
  const [countResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(linkedAccountAccess)
    .where(eq(linkedAccountAccess.linkageType, "COUNSELOR"));
  const totalCount = Number(countResult?.count || 0);

  // Get paginated assignments with COUNSELOR linkage type
  const assignments = await db
    .select({
      id: linkedAccountAccess.id,
      linkedUserId: linkedAccountAccess.linkedUserId,
      studentUserId: linkedAccountAccess.studentUserId,
      createdAt: linkedAccountAccess.createdAt,
    })
    .from(linkedAccountAccess)
    .where(eq(linkedAccountAccess.linkageType, "COUNSELOR"))
    .orderBy(linkedAccountAccess.createdAt)
    .limit(pageSize)
    .offset(offset);

  // Get unique user IDs for batch fetching
  const userIds = [
    ...new Set([
      ...assignments.map((a) => a.linkedUserId),
      ...assignments.map((a) => a.studentUserId),
    ]),
  ];

  // Batch fetch users
  const users =
    userIds.length > 0
      ? await db
          .select({
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
          })
          .from(user)
          .where(inArray(user.id, userIds))
      : [];

  const userMap = new Map(users.map((u) => [u.id, u]));

  // Map assignments with user data (mapped to old field names for compatibility)
  const data: CounselorAssignment[] = assignments.map((a) => ({
    id: a.id,
    counselorId: a.linkedUserId,
    studentId: a.studentUserId,
    createdAt: a.createdAt,
    counselor: userMap.get(a.linkedUserId) || null,
    student: userMap.get(a.studentUserId) || null,
  }));

  return {
    data,
    totalCount,
    currentPage: page,
    totalPages: Math.ceil(totalCount / pageSize),
    pageSize,
  };
}

/**
 * Search for counselors by name or email
 */
export async function searchCounselors(
  query: string = "",
  limit: number = 10
): Promise<UserOption[]> {
  await requireSuperuser();

  // Get user IDs that have COUNSELOR role
  const counselorRoles = await db
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .where(eq(userRoles.role, "COUNSELOR"));

  const counselorIds = counselorRoles.map((r) => r.userId);

  if (counselorIds.length === 0) {
    return [];
  }

  // Build search condition
  const searchCondition = query.trim()
    ? or(
        ilike(user.email, `%${query}%`),
        ilike(user.firstName, `%${query}%`),
        ilike(user.lastName, `%${query}%`)
      )
    : undefined;

  const conditions = searchCondition
    ? and(inArray(user.id, counselorIds), searchCondition)
    : inArray(user.id, counselorIds);

  const counselors = await db
    .select({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    })
    .from(user)
    .where(conditions)
    .limit(limit);

  return counselors;
}

/**
 * Search for students that are not yet assigned to any counselor
 * Checks linked_account_access for COUNSELOR linkage type
 */
export async function searchUnassignedStudents(
  query: string = "",
  limit: number = 10
): Promise<UserOption[]> {
  await requireSuperuser();

  // Get user IDs that have STUDENT role
  const studentRoles = await db
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .where(eq(userRoles.role, "STUDENT"));

  const studentIds = studentRoles.map((r) => r.userId);

  if (studentIds.length === 0) {
    return [];
  }

  // Get already assigned student IDs (with COUNSELOR linkage)
  const assignedStudents = await db
    .select({ studentUserId: linkedAccountAccess.studentUserId })
    .from(linkedAccountAccess)
    .where(eq(linkedAccountAccess.linkageType, "COUNSELOR"));

  const assignedStudentIds = assignedStudents.map((a) => a.studentUserId);

  // Filter out assigned students
  const unassignedStudentIds = studentIds.filter(
    (id) => !assignedStudentIds.includes(id)
  );

  if (unassignedStudentIds.length === 0) {
    return [];
  }

  // Build search condition
  const searchCondition = query.trim()
    ? or(
        ilike(user.email, `%${query}%`),
        ilike(user.firstName, `%${query}%`),
        ilike(user.lastName, `%${query}%`)
      )
    : undefined;

  const conditions = searchCondition
    ? and(inArray(user.id, unassignedStudentIds), searchCondition)
    : inArray(user.id, unassignedStudentIds);

  const students = await db
    .select({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    })
    .from(user)
    .where(conditions)
    .limit(limit);

  return students;
}

/**
 * Create a new counselor-student assignment
 * Uses linked_account_access with linkage_type = "COUNSELOR"
 */
export async function createAssignment(
  counselorId: string,
  studentId: string
): Promise<{ success: boolean; error?: string }> {
  const { data: _, error: authError } = await tryCatch(requireSuperuser());
  if (authError) {
    return { success: false, error: authError.message };
  }

  // Check if student already has a counselor assignment
  const existingAssignment = await db
    .select()
    .from(linkedAccountAccess)
    .where(
      and(
        eq(linkedAccountAccess.studentUserId, studentId),
        eq(linkedAccountAccess.linkageType, "COUNSELOR")
      )
    )
    .limit(1);

  if (existingAssignment.length > 0) {
    return {
      success: false,
      error: "This student is already assigned to a counselor",
    };
  }

  // Verify counselor exists and has COUNSELOR role
  const counselorRole = await db
    .select()
    .from(userRoles)
    .where(and(eq(userRoles.userId, counselorId), eq(userRoles.role, "COUNSELOR")))
    .limit(1);

  if (counselorRole.length === 0) {
    return { success: false, error: "Invalid counselor" };
  }

  // Verify student exists and has STUDENT role
  const studentRole = await db
    .select()
    .from(userRoles)
    .where(and(eq(userRoles.userId, studentId), eq(userRoles.role, "STUDENT")))
    .limit(1);

  if (studentRole.length === 0) {
    return { success: false, error: "Invalid student" };
  }

  // Check if there's already a linked_account_access entry for this pair
  // If so, we might need to handle the unique constraint
  const existingLink = await db
    .select()
    .from(linkedAccountAccess)
    .where(
      and(
        eq(linkedAccountAccess.linkedUserId, counselorId),
        eq(linkedAccountAccess.studentUserId, studentId)
      )
    )
    .limit(1);

  if (existingLink.length > 0) {
    // Update existing link to COUNSELOR type
    const { error } = await tryCatch(
      db
        .update(linkedAccountAccess)
        .set({ linkageType: "COUNSELOR" })
        .where(eq(linkedAccountAccess.id, existingLink[0].id))
    );

    if (error) {
      console.error("Error updating assignment:", error);
      return { success: false, error: "Failed to create assignment" };
    }
  } else {
    // Create new entry
    const { error } = await tryCatch(
      db.insert(linkedAccountAccess).values({
        id: randomUUID(),
        linkedUserId: counselorId,
        studentUserId: studentId,
        linkageType: "COUNSELOR",
      })
    );

    if (error) {
      console.error("Error creating assignment:", error);
      return { success: false, error: "Failed to create assignment" };
    }
  }

  revalidatePath("/admin/counsellor-assignment");
  return { success: true };
}

/**
 * Update an assignment (reassign to a different counselor)
 */
export async function updateAssignment(
  assignmentId: string,
  newCounselorId: string
): Promise<{ success: boolean; error?: string }> {
  const { data: _, error: authError } = await tryCatch(requireSuperuser());
  if (authError) {
    return { success: false, error: authError.message };
  }

  // Verify assignment exists and is a COUNSELOR linkage
  const [existingAssignment] = await db
    .select()
    .from(linkedAccountAccess)
    .where(
      and(
        eq(linkedAccountAccess.id, assignmentId),
        eq(linkedAccountAccess.linkageType, "COUNSELOR")
      )
    )
    .limit(1);

  if (!existingAssignment) {
    return { success: false, error: "Assignment not found" };
  }

  // Verify new counselor exists and has COUNSELOR role
  const counselorRole = await db
    .select()
    .from(userRoles)
    .where(
      and(eq(userRoles.userId, newCounselorId), eq(userRoles.role, "COUNSELOR"))
    )
    .limit(1);

  if (counselorRole.length === 0) {
    return { success: false, error: "Invalid counselor" };
  }

  // Check if the new counselor already has a link to this student
  const existingLink = await db
    .select()
    .from(linkedAccountAccess)
    .where(
      and(
        eq(linkedAccountAccess.linkedUserId, newCounselorId),
        eq(linkedAccountAccess.studentUserId, existingAssignment.studentUserId)
      )
    )
    .limit(1);

  if (existingLink.length > 0 && existingLink[0].id !== assignmentId) {
    // There's already a different link between new counselor and student
    // Delete the old assignment and update the existing link
    await db.delete(linkedAccountAccess).where(eq(linkedAccountAccess.id, assignmentId));
    await db
      .update(linkedAccountAccess)
      .set({ linkageType: "COUNSELOR" })
      .where(eq(linkedAccountAccess.id, existingLink[0].id));
  } else {
    // Simply update the linked user
    const { error } = await tryCatch(
      db
        .update(linkedAccountAccess)
        .set({ linkedUserId: newCounselorId })
        .where(eq(linkedAccountAccess.id, assignmentId))
    );

    if (error) {
      console.error("Error updating assignment:", error);
      return { success: false, error: "Failed to update assignment" };
    }
  }

  revalidatePath("/admin/counsellor-assignment");
  return { success: true };
}

/**
 * Delete a counselor-student assignment
 * Sets linkage_type back to GENERAL instead of deleting
 */
export async function deleteAssignment(
  assignmentId: string
): Promise<{ success: boolean; error?: string }> {
  const { data: _, error: authError } = await tryCatch(requireSuperuser());
  if (authError) {
    return { success: false, error: authError.message };
  }

  // Verify assignment exists and is a COUNSELOR linkage
  const [existingAssignment] = await db
    .select()
    .from(linkedAccountAccess)
    .where(
      and(
        eq(linkedAccountAccess.id, assignmentId),
        eq(linkedAccountAccess.linkageType, "COUNSELOR")
      )
    )
    .limit(1);

  if (!existingAssignment) {
    return { success: false, error: "Assignment not found" };
  }

  // Delete the assignment (since it's a counselor-specific relationship)
  const { error } = await tryCatch(
    db.delete(linkedAccountAccess).where(eq(linkedAccountAccess.id, assignmentId))
  );

  if (error) {
    console.error("Error deleting assignment:", error);
    return { success: false, error: "Failed to delete assignment" };
  }

  revalidatePath("/admin/counsellor-assignment");
  return { success: true };
}

/**
 * Get statistics for the assignment dashboard
 */
export async function getAssignmentStats(): Promise<AssignmentStats> {
  await requireSuperuser();

  // Get total counselors
  const [counselorCount] = await db
    .select({ count: sql<number>`count(distinct ${userRoles.userId})` })
    .from(userRoles)
    .where(eq(userRoles.role, "COUNSELOR"));

  // Get total students
  const [studentCount] = await db
    .select({ count: sql<number>`count(distinct ${userRoles.userId})` })
    .from(userRoles)
    .where(eq(userRoles.role, "STUDENT"));

  // Get assigned students count (with COUNSELOR linkage)
  const [assignedCount] = await db
    .select({ count: sql<number>`count(distinct ${linkedAccountAccess.studentUserId})` })
    .from(linkedAccountAccess)
    .where(eq(linkedAccountAccess.linkageType, "COUNSELOR"));

  const totalStudents = Number(studentCount?.count || 0);
  const assignedStudents = Number(assignedCount?.count || 0);

  return {
    totalCounselors: Number(counselorCount?.count || 0),
    totalStudents,
    unassignedStudents: totalStudents - assignedStudents,
  };
}

/**
 * Helper function to get unassigned student IDs matching a search query
 */
async function getUnassignedStudentIds(query: string = ""): Promise<string[]> {
  // Get user IDs that have STUDENT role
  const studentRoles = await db
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .where(eq(userRoles.role, "STUDENT"));

  const studentIds = studentRoles.map((r) => r.userId);

  if (studentIds.length === 0) {
    return [];
  }

  // Get already assigned student IDs (with COUNSELOR linkage)
  const assignedStudents = await db
    .select({ studentUserId: linkedAccountAccess.studentUserId })
    .from(linkedAccountAccess)
    .where(eq(linkedAccountAccess.linkageType, "COUNSELOR"));

  const assignedStudentIds = assignedStudents.map((a) => a.studentUserId);

  // Filter out assigned students
  const unassignedStudentIds = studentIds.filter(
    (id) => !assignedStudentIds.includes(id)
  );

  if (unassignedStudentIds.length === 0) {
    return [];
  }

  // If no search query, return all unassigned
  if (!query.trim()) {
    return unassignedStudentIds;
  }

  // Build search condition and filter by query
  const searchCondition = or(
    ilike(user.email, `%${query}%`),
    ilike(user.firstName, `%${query}%`),
    ilike(user.lastName, `%${query}%`)
  );

  const matchingStudents = await db
    .select({ id: user.id })
    .from(user)
    .where(and(inArray(user.id, unassignedStudentIds), searchCondition));

  return matchingStudents.map((s) => s.id);
}

/**
 * Count unassigned students matching a search query
 * Used for bulk assignment preview
 */
export async function countMatchingUnassignedStudents(
  query: string = ""
): Promise<number> {
  await requireSuperuser();
  const matchingIds = await getUnassignedStudentIds(query);
  return matchingIds.length;
}

/**
 * Bulk assign a counselor to all unassigned students matching a search query
 */
export async function bulkAssignCounselor(
  counselorId: string,
  searchQuery: string = ""
): Promise<{ success: boolean; assignedCount?: number; error?: string }> {
  const { data: _, error: authError } = await tryCatch(requireSuperuser());
  if (authError) {
    return { success: false, error: authError.message };
  }

  // Verify counselor exists and has COUNSELOR role
  const counselorRole = await db
    .select()
    .from(userRoles)
    .where(and(eq(userRoles.userId, counselorId), eq(userRoles.role, "COUNSELOR")))
    .limit(1);

  if (counselorRole.length === 0) {
    return { success: false, error: "Invalid counselor" };
  }

  // Get matching unassigned student IDs
  const studentIds = await getUnassignedStudentIds(searchQuery);

  if (studentIds.length === 0) {
    return { success: false, error: "No matching unassigned students found" };
  }

  // Check for existing links between counselor and these students
  const existingLinks = await db
    .select({
      id: linkedAccountAccess.id,
      studentUserId: linkedAccountAccess.studentUserId,
    })
    .from(linkedAccountAccess)
    .where(
      and(
        eq(linkedAccountAccess.linkedUserId, counselorId),
        inArray(linkedAccountAccess.studentUserId, studentIds)
      )
    );

  const existingStudentIds = new Set(existingLinks.map((l) => l.studentUserId));
  const newStudentIds = studentIds.filter((id) => !existingStudentIds.has(id));

  let assignedCount = 0;

  // Update existing links to COUNSELOR type
  if (existingLinks.length > 0) {
    const existingLinkIds = existingLinks.map((l) => l.id);
    const { error } = await tryCatch(
      db
        .update(linkedAccountAccess)
        .set({ linkageType: "COUNSELOR" })
        .where(inArray(linkedAccountAccess.id, existingLinkIds))
    );

    if (error) {
      console.error("Error updating existing links:", error);
      return { success: false, error: "Failed to update some assignments" };
    }
    assignedCount += existingLinks.length;
  }

  // Create new assignments
  if (newStudentIds.length > 0) {
    const newAssignments = newStudentIds.map((studentId) => ({
      id: randomUUID(),
      linkedUserId: counselorId,
      studentUserId: studentId,
      linkageType: "COUNSELOR" as const,
    }));

    const { error } = await tryCatch(
      db.insert(linkedAccountAccess).values(newAssignments)
    );

    if (error) {
      console.error("Error creating bulk assignments:", error);
      return { success: false, error: "Failed to create some assignments" };
    }
    assignedCount += newStudentIds.length;
  }

  revalidatePath("/admin/counsellor-assignment");
  return { success: true, assignedCount };
}