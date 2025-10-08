"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, or, isNull } from "drizzle-orm";
import { generateObject, generateText } from "ai";
import { geminiModel, piqGenerationConfig } from "./ai-config";
import { validatePIQRequest, piqQuestionsSchema } from "./validation";
import { withErrorHandling, addUcqFlags } from "./server-utils";
import { generateId, getCurrentTimestamp } from "./utils";
import { PIQRequest, GeneratePIQResponse } from "./types";

export async function generatePiqAction(data: unknown) {
  return await withErrorHandling(async (): Promise<GeneratePIQResponse> => {
    // 1. Validate input data
    const validatedData = validatePIQRequest(data);

    // 2. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 3. Check if university and program exist
    const [university, program] = await Promise.all([
      db
        .select()
        .from(schema.universities)
        .where(eq(schema.universities.id, validatedData.university_id))
        .limit(1),
      db
        .select()
        .from(schema.programs)
        .where(eq(schema.programs.id, validatedData.program_id))
        .limit(1),
    ]);

    if (!university.length) {
      throw new Error("University not found");
    }
    if (!program.length) {
      throw new Error("Program not found");
    }

    const universityData = university[0];
    const programData = program[0];

    // 4. Check for existing PIQ objects
    // Only include automatically generated questions (created_by is null)
    // or questions created by the current user
    const existingPiqs = await db
      .select()
      .from(schema.piqs)
      .where(
        and(
          eq(schema.piqs.universityId, validatedData.university_id),
          eq(schema.piqs.programId, validatedData.program_id),
          eq(schema.piqs.isActive, true),
          or(
            isNull(schema.piqs.createdBy),
            eq(schema.piqs.createdBy, currentUser.id)
          )
        )
      );

    if (existingPiqs.length > 0) {
      // Return existing PIQs with UCQ generation flags
      const piqObjectsWithFlags = await addUcqFlags(
        existingPiqs,
        currentUser.id
      );

      return {
        university_name: universityData.name,
        program_name: programData.title,
        piq_objects: piqObjectsWithFlags,
      };
    }

    // 5. Generate PIQs using Gemini with Google Search
    const searchPrompt = `List PIQ essay questions asked by '${universityData.name}' for the program '${programData.title}', along with word count limit.`;

    let rawText = "";
    const maxSearchRetries = 3;

    // Step 1: Generate PIQ questions directly (Google Search tool has config issues)
    for (let attempt = 0; attempt < maxSearchRetries; attempt++) {
      try {
        const enhancedPrompt = `Generate 10 Personal Insight Question (PIQ) essay prompts that would typically be asked by ${universityData.name} for their ${programData.title} program.

These should be authentic, thoughtful questions that help admissions officers understand applicants' personal experiences, values, and fit for the program.

Each question should:
- Be specific and meaningful
- Encourage personal reflection
- Be appropriate for the university's values and the specific program
- Have a word limit of ${validatedData.word_limit} words

Format as raw text with each question on a new line, including suggested word limits.`;

        const searchResponse = await generateText({
          model: geminiModel,
          prompt: enhancedPrompt,
          maxRetries: 1,
        });

        if (!searchResponse.text?.trim()) {
          throw new Error("Empty search response from Gemini API");
        }

        rawText = searchResponse.text;
        break; // Success, exit retry loop
      } catch (error) {
        console.warn(`PIQ search attempt ${attempt + 1} failed:`, error);
        if (attempt === maxSearchRetries - 1) {
          throw new Error(
            `Search-based Gemini call failed after ${maxSearchRetries} attempts: ${error}`
          );
        }
      }
    }

    // Step 2: Convert Text to JSON Format Using Schema
    const formatPrompt = `Convert the following text into a list of 10 PIQ essay questions in JSON format: ${rawText}`;

    let questions: { question: string; word_limit: number }[] = [];
    const maxFormatRetries = 3;

    for (let attempt = 0; attempt < maxFormatRetries; attempt++) {
      try {
        const formatResponse = await generateObject({
          model: geminiModel,
          prompt: formatPrompt,
          schema: piqQuestionsSchema,
          maxRetries: 1,
        });

        questions = formatResponse.object.questions;

        if (!questions || questions.length === 0) {
          throw new Error("No questions returned from formatting");
        }

        break; // Success, exit retry loop
      } catch (error) {
        console.warn(`PIQ format attempt ${attempt + 1} failed:`, error);
        if (attempt === maxFormatRetries - 1) {
          throw new Error(
            `Error formatting PIQs after ${maxFormatRetries} attempts: ${error}`
          );
        }
      }
    }

    if (!Array.isArray(questions) || questions.length !== 10) {
      throw new Error("Invalid formatted PIQ output - expected 10 questions");
    }

    // 6. Save to database
    const savedPiqs = [];

    try {
      for (const questionData of questions) {
        if (!questionData.question?.trim()) {
          throw new Error("Invalid question data format");
        }

        const piqId = generateId();
        const [piq] = await db
          .insert(schema.piqs)
          .values({
            id: piqId,
            universityId: validatedData.university_id,
            programId: validatedData.program_id,
            question: questionData.question,
            wordLimit: validatedData.word_limit,
            createdBy: null, // created_by should be null for automated generation
            isActive: true,
            createdAt: getCurrentTimestamp(),
          })
          .returning();

        savedPiqs.push(piq);
      }
    } catch (error) {
      throw new Error(`Database error while saving PIQ objects: ${error}`);
    }

    // 7. Return saved PIQs with UCQ flags
    const piqObjectsWithFlags = await addUcqFlags(savedPiqs, currentUser.id);

    return {
      university_name: universityData.name,
      program_name: programData.title,
      piq_objects: piqObjectsWithFlags,
    };
  });
}
