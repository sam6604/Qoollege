// server action for admin to manage piqs
"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, isNull, desc } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import getUserServer from "@/utils/get-user-server";
import { sanitizeExtraData } from "@/lib/utils/data-sanitization";

// Validation constants
const MIN_PIQ_QUESTION_LENGTH = 3;
const MAX_PIQ_QUESTION_LENGTH = 1000;

export interface PIQ {
  id: string;
  question: string;
  word_limit: number | null;
  is_active: boolean;
  created_at: string;
  extra_data: Record<string, any>;
}

export interface CreatePIQRequest {
  question: string;
  word_limit: number | null;
  is_active: boolean;
  extra_data: Record<string, any>;
}

/**
 * Check if user has admin permissions
 */
async function checkAdminPermissions() {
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

  return currentUser;
}

/**
 * Get all standalone PIQs (universityId and programId are both null)
 */
export async function getAllStandalonePiqs() {
  return await tryCatch(
    (async () => {
      const piqs = await db
        .select()
        .from(schema.piqs)
        .where(
          and(
            isNull(schema.piqs.universityId),
            isNull(schema.piqs.programId)
          )
        )
        .orderBy(desc(schema.piqs.createdAt));

      return piqs.map((piq) => ({
        id: piq.id,
        question: piq.question,
        word_limit: piq.wordLimit,
        is_active: piq.isActive,
        created_at: piq.createdAt,
        extra_data: (piq.extraData as Record<string, any>) || {},
      }));
    })()
  );
}

/**
 * Create a single PIQ (admin only)
 */
export async function createPIQ(data: CreatePIQRequest) {
  return await tryCatch(
    (async () => {
      await checkAdminPermissions();

      // Validate input
      const trimmedQuestion = data.question.trim();
      if (!trimmedQuestion || trimmedQuestion.length < MIN_PIQ_QUESTION_LENGTH) {
        throw new Error(`Question must be at least ${MIN_PIQ_QUESTION_LENGTH} characters long`);
      }
      if (trimmedQuestion.length > MAX_PIQ_QUESTION_LENGTH) {
        throw new Error(`Question must be no more than ${MAX_PIQ_QUESTION_LENGTH} characters long`);
      }

      // Create new PIQ
      const newPIQ = await db
        .insert(schema.piqs)
        .values({
          id: randomUUID(),
          question: trimmedQuestion,
          wordLimit: data.word_limit || null,
          isActive: data.is_active,
          extraData: sanitizeExtraData(data.extra_data || {}),
          universityId: null,
          programId: null,
          createdAt: new Date().toISOString(),
        })
        .returning();

      revalidatePath("/admin/piqs");

      return {
        id: newPIQ[0].id,
        question: newPIQ[0].question,
        word_limit: newPIQ[0].wordLimit,
        is_active: newPIQ[0].isActive,
        created_at: newPIQ[0].createdAt,
        extra_data: (newPIQ[0].extraData as Record<string, any>) || {},
      };
    })()
  );
}

export interface BulkPIQResult {
  successCount: number;
  failureCount: number;
  created: PIQ[];
  errors: string[];
}

/**
 * Create multiple PIQs in bulk (admin only)
 */
export async function createBulkPIQs(
  questions: string[],
  config: Omit<CreatePIQRequest, "question">
) {
  return await tryCatch(
    (async (): Promise<BulkPIQResult> => {
      await checkAdminPermissions();

      if (!questions || questions.length === 0) {
        throw new Error("At least one question is required");
      }

      // Filter out empty or invalid questions
      const validQuestions = questions
        .map((q) => q.trim())
        .filter((q) => q.length >= MIN_PIQ_QUESTION_LENGTH && q.length <= MAX_PIQ_QUESTION_LENGTH);

      if (validQuestions.length === 0) {
        throw new Error(`Please provide at least one valid question (${MIN_PIQ_QUESTION_LENGTH}-${MAX_PIQ_QUESTION_LENGTH} characters)`);
      }

      const results: BulkPIQResult = {
        successCount: 0,
        failureCount: 0,
        created: [],
        errors: [],
      };

      // Prepare all PIQs for bulk insert
      const currentTime = new Date().toISOString();
      const sanitizedExtraData = sanitizeExtraData(config.extra_data || {});
      const piqsToInsert = validQuestions.map((question) => ({
        id: randomUUID(),
        question: question,
        wordLimit: config.word_limit || null,
        isActive: config.is_active,
        extraData: sanitizedExtraData,
        universityId: null,
        programId: null,
        createdAt: currentTime,
      }));

      // Perform bulk insert within a transaction for atomicity
      try {
        const insertedPIQs = await db.transaction(async (tx) => {
          return await tx
            .insert(schema.piqs)
            .values(piqsToInsert)
            .returning();
        });

        // Map to response format
        results.successCount = insertedPIQs.length;
        results.created = insertedPIQs.map((piq) => ({
          id: piq.id,
          question: piq.question,
          word_limit: piq.wordLimit,
          is_active: piq.isActive,
          created_at: piq.createdAt,
          extra_data: (piq.extraData as Record<string, any>) || {},
        }));
      } catch (error) {
        // If bulk insert fails, the transaction is automatically rolled back
        // Fall back to individual inserts for better error reporting
        // Each individual insert is also transactional to ensure data consistency
        results.failureCount = validQuestions.length;
        for (const question of validQuestions) {
          try {
            const newPIQ = await db.transaction(async (tx) => {
              return await tx
                .insert(schema.piqs)
                .values({
                  id: randomUUID(),
                  question: question,
                  wordLimit: config.word_limit || null,
                  isActive: config.is_active,
                  extraData: sanitizedExtraData,
                  universityId: null,
                  programId: null,
                  createdAt: currentTime,
                })
                .returning();
            });

            results.successCount++;
            results.failureCount--;
            results.created.push({
              id: newPIQ[0].id,
              question: newPIQ[0].question,
              word_limit: newPIQ[0].wordLimit,
              is_active: newPIQ[0].isActive,
              created_at: newPIQ[0].createdAt,
              extra_data: (newPIQ[0].extraData as Record<string, any>) || {},
            });
          } catch (individualError) {
            results.errors.push(
              `Failed to create PIQ "${question}": ${individualError instanceof Error ? individualError.message : "Unknown error"}`
            );
          }
        }
      }

      revalidatePath("/admin/piqs");

      return results;
    })()
  );
}

/**
 * Update an existing PIQ (admin only)
 */
export async function updatePIQ(id: string, data: CreatePIQRequest) {
  return await tryCatch(
    (async () => {
      await checkAdminPermissions();

      // Validate input
      const trimmedQuestion = data.question.trim();
      if (!trimmedQuestion || trimmedQuestion.length < MIN_PIQ_QUESTION_LENGTH) {
        throw new Error(`Question must be at least ${MIN_PIQ_QUESTION_LENGTH} characters long`);
      }
      if (trimmedQuestion.length > MAX_PIQ_QUESTION_LENGTH) {
        throw new Error(`Question must be no more than ${MAX_PIQ_QUESTION_LENGTH} characters long`);
      }

      // Check if PIQ exists and is standalone
      const existingPIQ = await db
        .select()
        .from(schema.piqs)
        .where(
          and(
            eq(schema.piqs.id, id),
            isNull(schema.piqs.universityId),
            isNull(schema.piqs.programId)
          )
        )
        .limit(1);

      if (existingPIQ.length === 0) {
        throw new Error("PIQ not found");
      }

      // Update PIQ
      const updatedPIQ = await db
        .update(schema.piqs)
        .set({
          question: trimmedQuestion,
          wordLimit: data.word_limit || null,
          isActive: data.is_active,
          extraData: sanitizeExtraData(data.extra_data || {}),
        })
        .where(eq(schema.piqs.id, id))
        .returning();

      revalidatePath("/admin/piqs");

      return {
        id: updatedPIQ[0].id,
        question: updatedPIQ[0].question,
        word_limit: updatedPIQ[0].wordLimit,
        is_active: updatedPIQ[0].isActive,
        created_at: updatedPIQ[0].createdAt,
        extra_data: (updatedPIQ[0].extraData as Record<string, any>) || {},
      };
    })()
  );
}

/**
 * Delete a PIQ (admin only)
 */
export async function deletePIQ(id: string) {
  return await tryCatch(
    (async () => {
      await checkAdminPermissions();

      // Check if PIQ exists and is standalone
      const existingPIQ = await db
        .select()
        .from(schema.piqs)
        .where(
          and(
            eq(schema.piqs.id, id),
            isNull(schema.piqs.universityId),
            isNull(schema.piqs.programId)
          )
        )
        .limit(1);

      if (existingPIQ.length === 0) {
        throw new Error("PIQ not found");
      }

      // Delete PIQ (cascade will handle related submissions, drafts, and context questions)
      await db.delete(schema.piqs).where(eq(schema.piqs.id, id));

      revalidatePath("/admin/piqs");

      return { message: "PIQ deleted successfully" };
    })()
  );
}

