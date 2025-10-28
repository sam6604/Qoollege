"use server";

import { db } from "@/db/db";
import { questions, user, userRoles, testtype, subject, difficulty, questionstatus } from "@/db/schema";
import { and, eq, ilike, sql, isNull, desc, asc, inArray, exists } from "drizzle-orm";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";

export interface QuestionFilters {
  search?: string;
  skip?: number;
  limit?: number;
  test_type?: string | string[];
  subject?: string | string[];
  category?: string | string[];
  difficulty?: string | string[];
  status?: string | string[];
  needs_cal?: boolean;
  assignee?: string | string[];
}

export interface QuestionData {
  id: string;
  content: any;
  testType: string;
  subject: string;
  category: string | null;
  difficulty: string;
  tags: any;
  status: string;
  needsCal: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  assignedUser?: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  } | null;
}

export interface QuestionsResponse {
  data: QuestionData[];
  count: number;
}

/**
 * Helper function to build question filter conditions
 * Extracts shared logic used by getQuestionsWithFilters and assignQuestionsByFilter
 */
function applyQuestionFilters(filters: QuestionFilters) {
  const {
    search,
    test_type,
    subject,
    category,
    difficulty,
    status,
    needs_cal,
    assignee,
  } = filters;

  // Build where conditions
  const conditions = [isNull(questions.deletedAt)];

  // Add search condition for question text
  if (search) {
    conditions.push(
      ilike(
        sql`CAST(${questions.content}->>'question_text' AS TEXT)`,
        `%${search}%`
      )
    );
  }

  // Add filter conditions
  if (test_type) {
    if (Array.isArray(test_type)) {
      if (test_type.length > 0) {
        // Use inArray for multiple values, eq for single value to prevent enum errors
        if (test_type.length === 1) {
          conditions.push(eq(questions.testType, test_type[0] as "SAT" | "ACT" | "PSAT"));
        } else {
          conditions.push(inArray(questions.testType, test_type as ("SAT" | "ACT" | "PSAT")[]));
        }
      }
    } else {
      conditions.push(eq(questions.testType, test_type as "SAT" | "ACT" | "PSAT"));
    }
  }
  if (subject) {
    if (Array.isArray(subject)) {
      if (subject.length > 0) {
        if (subject.length === 1) {
          conditions.push(eq(questions.subject, subject[0] as "MATH" | "EBRW"));
        } else {
          conditions.push(inArray(questions.subject, subject as ("MATH" | "EBRW")[]));
        }
      }
    } else {
      conditions.push(eq(questions.subject, subject as "MATH" | "EBRW"));
    }
  }
  if (category) {
    if (Array.isArray(category)) {
      if (category.length > 0) {
        if (category.length === 1) {
          conditions.push(eq(questions.category, category[0]));
        } else {
          conditions.push(inArray(questions.category, category));
        }
      }
    } else {
      conditions.push(eq(questions.category, category));
    }
  }
  if (difficulty) {
    if (Array.isArray(difficulty)) {
      if (difficulty.length > 0) {
        if (difficulty.length === 1) {
          conditions.push(eq(questions.difficulty, difficulty[0] as "EASY" | "MEDIUM" | "HARD"));
        } else {
          conditions.push(inArray(questions.difficulty, difficulty as ("EASY" | "MEDIUM" | "HARD")[]));
        }
      }
    } else {
      conditions.push(eq(questions.difficulty, difficulty as "EASY" | "MEDIUM" | "HARD"));
    }
  }
  if (status) {
    if (Array.isArray(status)) {
      if (status.length > 0) {
        if (status.length === 1) {
          conditions.push(eq(questions.status, status[0] as "PUBLISHED" | "DRAFT"));
        } else {
          conditions.push(inArray(questions.status, status as ("PUBLISHED" | "DRAFT")[]));
        }
      }
    } else {
      conditions.push(eq(questions.status, status as "PUBLISHED" | "DRAFT"));
    }
  }
  if (needs_cal !== undefined) {
    conditions.push(eq(questions.needsCal, needs_cal));
  }
  if (assignee) {
    if (Array.isArray(assignee)) {
      if (assignee.length > 0) {
        if (assignee.length === 1) {
          conditions.push(eq(questions.userId, assignee[0]));
        } else {
          conditions.push(inArray(questions.userId, assignee));
        }
      }
    } else {
      conditions.push(eq(questions.userId, assignee));
    }
  }

  return conditions;
}

export async function getQuestionsWithFilters(
  filters: QuestionFilters
): Promise<QuestionsResponse> {
  const {
    skip = 0,
    limit = 100, // Increased default limit to show more questions
  } = filters;

  // Build where conditions using shared helper
  const conditions = applyQuestionFilters(filters);

  // Get total count
  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(questions)
    .where(and(...conditions));

  const totalCount = countResult[0]?.count || 0;

  // Get questions data with user join
  const questionsData = await db
    .select({
      questions: questions,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    })
    .from(questions)
    .leftJoin(user, eq(questions.userId, user.id))
    .where(and(...conditions))
    .orderBy(desc(questions.createdAt))
    .limit(limit)
    .offset(skip);

  // Transform data to match expected format
  const transformedData: QuestionData[] = questionsData.map((row) => ({
    id: row.questions.id,
    content: row.questions.content,
    testType: row.questions.testType,
    subject: row.questions.subject,
    category: row.questions.category,
    difficulty: row.questions.difficulty,
    tags: row.questions.tags,
    status: row.questions.status,
    needsCal: row.questions.needsCal,
    createdAt: row.questions.createdAt,
    updatedAt: row.questions.updatedAt,
    deletedAt: row.questions.deletedAt,
    assignedUser: row.user ? {
      id: row.user.id,
      email: row.user.email,
      firstName: row.user.firstName,
      lastName: row.user.lastName,
    } : null,
  }));

  return {
    data: transformedData,
    count: totalCount,
  };
}

export async function getQuestionById(id: string): Promise<QuestionData | null> {
  const result = await db
    .select()
    .from(questions)
    .where(and(eq(questions.id, id), isNull(questions.deletedAt)))
    .limit(1);

  if (result.length === 0) {
    return null;
  }

  const q = result[0];
  return {
    id: q.id,
    content: q.content,
    testType: q.testType,
    subject: q.subject,
    category: q.category,
    difficulty: q.difficulty,
    tags: q.tags,
    status: q.status,
    needsCal: q.needsCal,
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
    deletedAt: q.deletedAt,
  };
}

export async function updateQuestionStatus(id: string, status: "PUBLISHED" | "DRAFT"): Promise<{ success: boolean; error?: string }> {
  try {
    await db
      .update(questions)
      .set({ 
        status,
        updatedAt: new Date().toISOString()
      })
      .where(eq(questions.id, id));

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update question status"
    };
  }
}

/**
 * Assign specific questions to a staff member
 */
export async function assignQuestions(
  questionIds: string[],
  staffId: string
): Promise<{ success: boolean; error?: string }> {
  // 1. Authorization check - verify current user has STAFF/SUPERUSER role
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to assign questions");
  }

  try {
    // 2. Target user verification - verify staffId user exists and has STAFF role
    const [targetUser] = await db
      .select({
        id: user.id,
        roles: userRoles.role,
      })
      .from(user)
      .leftJoin(userRoles, eq(userRoles.userId, user.id))
      .where(eq(user.id, staffId))
      .limit(1);

    if (!targetUser) {
      throw new Error("Target user not found");
    }

    // Check if target user has STAFF role
    const targetUserRoles = await db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, staffId));

    const hasStaffRole = targetUserRoles.some(role => role.role === "STAFF");
    
    if (!hasStaffRole) {
      throw new Error("Target user must have STAFF role to receive question assignments");
    }

    // 3. Proceed with assignment
    await db.update(questions)
      .set({ userId: staffId, updatedAt: new Date().toISOString() })
      .where(inArray(questions.id, questionIds));

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to assign questions"
    };
  }
}

/**
 * Get staff and superuser users with their question counts
 */
export async function getStaffWithQuestionCounts(): Promise<{
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  questionCount: number;
}[]> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  try {
    const result = await db
      .select({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        questionCount: sql<number>`COUNT(${questions.id})`,
      })
      .from(user)
      .leftJoin(questions, eq(questions.userId, user.id))
      .where(
        and(
          exists(
            db
              .select()
              .from(sql`user_roles`)
              .where(
                and(
                  eq(userRoles.userId, user.id),
                  inArray(userRoles.role, ['STAFF', 'SUPERUSER'])
                )
              )
          ),
          isNull(questions.deletedAt)
        )
      )
      .groupBy(user.id, user.email, user.firstName, user.lastName)
      .orderBy(desc(sql<number>`COUNT(${questions.id})`));

    return result;
  } catch (error) {
    console.error("Error fetching staff with question counts:", error);
    return [];
  }
}

/**
 * Assign questions by filter criteria to a staff member
 */
export async function assignQuestionsByFilter(
  filters: QuestionFilters,
  staffId: string
): Promise<{ success: boolean; error?: string; count?: number }> {

  // 1. Authorization check - verify current user has STAFF/SUPERUSER role
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }
  
  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to assign questions");
  }

  // 2. Target user verification - verify staffId user exists and has STAFF role
  const [targetUser] = await db
    .select({
      id: user.id,
      roles: userRoles.role,
    })
    .from(user)
    .leftJoin(userRoles, eq(userRoles.userId, user.id))
    .where(eq(user.id, staffId))
    .limit(1);

  if (!targetUser) {
    throw new Error("Target user not found");
  }

  // Check if target user has STAFF role
  const targetUserRoles = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, staffId));

  const hasStaffRole = targetUserRoles.some(role => role.role === "STAFF");
  
  if (!hasStaffRole) {
    throw new Error("Target user must have STAFF role to receive question assignments");
  }

  // 3. Proceed with assignment
  try {
    // Build where conditions using shared helper
    const conditions = applyQuestionFilters(filters);

    // Update all matching questions
    const result = await db
      .update(questions)
      .set({ 
        userId: staffId,
        updatedAt: new Date().toISOString()
      })
      .where(and(...conditions));

    // Get count of updated questions
    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(questions)
      .where(and(...conditions));

    const count = countResult[0]?.count || 0;

    return { success: true, count };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to assign questions"
    };
  }
}
