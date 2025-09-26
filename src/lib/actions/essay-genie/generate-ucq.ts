"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { generateObject } from 'ai';
import { geminiProModel, ucqGenerationConfig } from './ai-config';
import { validatePIQRequestForUCQ, ucqQuestionsSchema } from './validation';
import { withErrorHandling, getUserEducationData } from './server-utils';
import { generateId, getCurrentTimestamp } from './utils';
import { PIQRequestforUCQ, GenerateUCQResponse } from './types';

export async function generateUcqAction(data: unknown) {
  return await withErrorHandling(async (): Promise<GenerateUCQResponse> => {
    // 1. Validate input data
    const validatedData = validatePIQRequestForUCQ(data);

    // 2. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 3. Validate PIQ ID
    if (!validatedData.piq_id) {
      throw new Error("PIQ ID is required");
    }

    // 4. Find the PIQ
    const piq = await db.select().from(schema.piqs)
      .where(eq(schema.piqs.id, validatedData.piq_id))
      .limit(1);

    if (!piq.length) {
      throw new Error("PIQ not found");
    }

    const piqData = piq[0];

    // 5. Find or create PIQ submission
    let existingSubmission = await db.select().from(schema.piqSubmissions)
      .where(and(
        eq(schema.piqSubmissions.userId, currentUser.id),
        eq(schema.piqSubmissions.piqId, validatedData.piq_id)
      ))
      .limit(1);

    if (!existingSubmission.length) {
      // Create new submission
      const submissionId = generateId();
      const [newSubmission] = await db.insert(schema.piqSubmissions).values({
        id: submissionId,
        userId: currentUser.id,
        piqId: validatedData.piq_id,
        generationStatus: 'processing',
      }).returning();

      existingSubmission = [newSubmission];
    }

    const submission = existingSubmission[0];

    // 6. Check for existing UCQ questions
    const existingQuestions = await db.select().from(schema.userContextQnas)
      .where(eq(schema.userContextQnas.piqSubmissionId, submission.id));

    if (existingQuestions.length > 0) {
      // Return existing questions with drafts
      const existingDrafts = await db.select().from(schema.piqDrafts)
        .where(eq(schema.piqDrafts.submissionId, submission.id));

      const drafts = existingDrafts.map(d => ({
        id: d.id,
        content: d.content,
        created_at: d.createdAt,
        word_count: d.content.split(/\s+/).length,
      }));

      return {
        submission_id: submission.id,
        main_piq_question: piqData.question,
        word_limit: piqData.wordLimit || undefined,
        ucqs: existingQuestions.map(q => ({
          id: q.id,
          question: q.question,
          answer: q.answer || undefined,
        })),
        piq_drafts: drafts,
      };
    }

    // 7. Get user profile data for personalization
    const userEducationData = await getUserEducationData(currentUser.id);

    // Get user data from the session user object
    const userProfile = await db.select().from(schema.user)
      .where(eq(schema.user.id, currentUser.id))
      .limit(1);

    const userData = userProfile[0] || {};

    // 8. Generate UCQ questions using user context
    const prompt = `
You are an expert in USA university admissions.

Use the following user details to personalize the follow-up questions:

- Full Name: ${userData.firstName || ""} ${userData.lastName || ""}
- Gender: ${userData.gender || "Not specified"}
- Date of Birth: ${userData.dateOfBirth || "Not specified"}
- About: ${userData.about || "Not provided"}
- Preferences: ${userData.preference || "Not specified"}
- Education: ${JSON.stringify(userEducationData) || "Not provided"}

Given this PIQ question:
**"${piqData.question}"**

Generate thoughtful and personalized follow-up questions that help the applicant reflect deeply before writing their essay.
max 5 and min 2 questions.
Each question should be concise, clear, and relevant to the PIQ.

Return them in this JSON format: ["",""]
`;

    let ucqs: string[] = [];
    const maxUcqRetries = 3;

    for (let attempt = 0; attempt < maxUcqRetries; attempt++) {
      try {
        const response = await generateObject({
          model: geminiProModel,
          prompt: prompt,
          schema: ucqQuestionsSchema,
          maxRetries: 1,
          ...ucqGenerationConfig,
        });

        ucqs = response.object;

        if (!ucqs || ucqs.length < 2 || ucqs.length > 5) {
          throw new Error(`Invalid number of UCQs generated: ${ucqs?.length || 0}`);
        }

        break; // Success, exit retry loop
      } catch (error) {
        console.warn(`UCQ generation attempt ${attempt + 1} failed:`, error);
        if (attempt === maxUcqRetries - 1) {
          // Update submission status to error
          await db.update(schema.piqSubmissions)
            .set({ generationStatus: 'error' })
            .where(eq(schema.piqSubmissions.id, submission.id));

          throw new Error(`UCQ generation failed after ${maxUcqRetries} attempts: ${error}`);
        }
      }
    }

    // 9. Store generated UCQ questions in database
    const storedQuestions = [];

    try {
      for (const question of ucqs) {
        if (!question?.trim()) continue; // Skip invalid questions

        const qnaId = generateId();
        const currentTime = getCurrentTimestamp();

        const [contextQna] = await db.insert(schema.userContextQnas).values({
          id: qnaId,
          piqSubmissionId: submission.id,
          question: question.trim(),
          answer: null,
          createdAt: currentTime,
          updatedAt: currentTime,
        }).returning();

        storedQuestions.push({
          id: contextQna.id,
          question: contextQna.question,
          answer: undefined,
        });
      }

      // Update submission status to processing
      await db.update(schema.piqSubmissions)
        .set({ generationStatus: 'processing' })
        .where(eq(schema.piqSubmissions.id, submission.id));

    } catch (error) {
      // Update submission status to error
      await db.update(schema.piqSubmissions)
        .set({ generationStatus: 'error' })
        .where(eq(schema.piqSubmissions.id, submission.id));

      throw new Error(`Database error while storing questions: ${error}`);
    }

    return {
      submission_id: submission.id,
      main_piq_question: piqData.question,
      word_limit: piqData.wordLimit || undefined,
      ucqs: storedQuestions,
      piq_drafts: [], // No drafts generated yet
    };
  });
}