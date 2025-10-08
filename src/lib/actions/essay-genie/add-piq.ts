"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { validatePIQCreateRequest } from './validation';
import { withErrorHandling } from './server-utils';
import { normalizeQuestion, generateId, getCurrentTimestamp } from './utils';
import { PIQCreateRequest } from './types';

export async function addPiqAction(data: unknown) {
  return await withErrorHandling(async () => {
    // 1. Validate input data
    const validatedData = validatePIQCreateRequest(data);

    // 2. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 3. Validate input data
    if (!validatedData.question?.trim()) {
      throw new Error("Question cannot be empty");
    }

    if (validatedData.word_limit !== undefined && validatedData.word_limit <= 0) {
      throw new Error("Word limit must be positive");
    }

    // 4. Check if university and program exist
    const [university, program] = await Promise.all([
      db.select().from(schema.universities)
        .where(eq(schema.universities.id, validatedData.university_id))
        .limit(1),
      db.select().from(schema.programs)
        .where(eq(schema.programs.id, validatedData.program_id))
        .limit(1)
    ]);

    if (!university.length) {
      throw new Error("University not found");
    }
    if (!program.length) {
      throw new Error("Program not found");
    }

    // 5. Normalize input question for duplicate detection
    const normalizedInput = normalizeQuestion(validatedData.question);

    // 6. Fetch existing PIQs for same university + program to check for duplicates
    const existingPiqs = await db.select().from(schema.piqs)
      .where(and(
        eq(schema.piqs.universityId, validatedData.university_id),
        eq(schema.piqs.programId, validatedData.program_id)
      ));

    // 7. Check if any existing PIQ has the same normalized question
    for (const piq of existingPiqs) {
      if (normalizeQuestion(piq.question) === normalizedInput) {
        throw new Error("Duplicate question - A similar question already exists for this university and program");
      }
    }

    // 8. Create new PIQ object
    const piqId = generateId();

    try {
      const [createdPiq] = await db.insert(schema.piqs).values({
        id: piqId,
        universityId: validatedData.university_id,
        programId: validatedData.program_id,
        question: validatedData.question.trim(),
        wordLimit: validatedData.word_limit || null,
        createdBy: currentUser.id, // User-created PIQ
        isActive: validatedData.is_active,
        createdAt: getCurrentTimestamp(),
      }).returning();

      return {
        message: "PIQ essay question added successfully",
        PIQ_id: createdPiq.id,
        question: validatedData.question.trim(),
        word_limit: validatedData.word_limit || null,
      };
    } catch (error) {
      throw new Error(`Database error while saving PIQ: ${error}`);
    }
  });
}