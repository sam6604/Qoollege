"use server";

import { db } from "@/db/db";
import { questions } from "@/db/schema";
import { and, eq, ilike, sql, isNull, desc, asc } from "drizzle-orm";

export interface QuestionFilters {
  search?: string;
  skip?: number;
  limit?: number;
  test_type?: string;
  subject?: string;
  category?: string;
  difficulty?: string;
  status?: string;
  needs_cal?: boolean;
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
}

export interface QuestionsResponse {
  data: QuestionData[];
  count: number;
}

export async function getQuestionsWithFilters(
  filters: QuestionFilters
): Promise<QuestionsResponse> {
  const {
    search,
    skip = 0,
    limit = 100, // Increased default limit to show more questions
    test_type,
    subject,
    category,
    difficulty,
    status,
    needs_cal,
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
    conditions.push(eq(questions.testType, test_type as any));
  }
  if (subject) {
    conditions.push(eq(questions.subject, subject as any));
  }
  if (category) {
    conditions.push(eq(questions.category, category));
  }
  if (difficulty) {
    conditions.push(eq(questions.difficulty, difficulty as any));
  }
  if (status) {
    conditions.push(eq(questions.status, status as any));
  }
  if (needs_cal !== undefined) {
    conditions.push(eq(questions.needsCal, needs_cal));
  }

  // Get total count
  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(questions)
    .where(and(...conditions));

  const totalCount = countResult[0]?.count || 0;

  // Get questions data
  const questionsData = await db
    .select()
    .from(questions)
    .where(and(...conditions))
    .orderBy(desc(questions.createdAt))
    .limit(limit)
    .offset(skip);

  // Transform data to match expected format
  const transformedData: QuestionData[] = questionsData.map((q) => ({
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
