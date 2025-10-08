"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { generateText } from "ai";
import { geminiModel, draftGenerationConfig } from "./ai-config";
import { validateUCQAnswersRequest } from "./validation";
import { withErrorHandling, getUserRoles } from "./server-utils";
import {
  hasRequiredPermissions,
  generateId,
  getCurrentTimestamp,
} from "./utils";
import { UCQAnswersRequest, SubmitAnswersResponse } from "./types";

export async function submitAnswersGenerateDraftsAction(data: unknown) {
  return await withErrorHandling(async (): Promise<SubmitAnswersResponse> => {
    // 1. Validate input data
    const validatedData = validateUCQAnswersRequest(data);

    // 2. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 3. Validate submission and user access
    const submission = await db
      .select()
      .from(schema.piqSubmissions)
      .leftJoin(schema.piqs, eq(schema.piqSubmissions.piqId, schema.piqs.id))
      .where(eq(schema.piqSubmissions.id, validatedData.submission_id))
      .limit(1);

    if (!submission.length) {
      throw new Error("Submission not found");
    }

    const submissionData = submission[0];
    const piqSubmission = submissionData.piq_submissions;
    const piqData = submissionData.piqs;

    if (!piqData) {
      throw new Error("PIQ data not found");
    }

    // Check user permissions
    const userRoles = await getUserRoles(currentUser.id);
    const isSuperUser = hasRequiredPermissions(userRoles, ["SUPERUSER"]);

    if (piqSubmission.userId !== currentUser.id && !isSuperUser) {
      throw new Error("Not authorized to access this submission");
    }

    let answersChanged = false;

    // 4. Update all answers
    try {
      for (const answerItem of validatedData.answers) {
        const qna = await db
          .select()
          .from(schema.userContextQnas)
          .where(
            and(
              eq(schema.userContextQnas.id, answerItem.question_id),
              eq(
                schema.userContextQnas.piqSubmissionId,
                validatedData.submission_id
              )
            )
          )
          .limit(1);

        if (!qna.length) {
          throw new Error(`Question ID ${answerItem.question_id} not found`);
        }

        const existingQna = qna[0];

        // Only update if answer is actually different
        if (existingQna.answer !== answerItem.answer) {
          answersChanged = true;
          await db
            .update(schema.userContextQnas)
            .set({
              answer: answerItem.answer,
              updatedAt: getCurrentTimestamp(),
            })
            .where(eq(schema.userContextQnas.id, answerItem.question_id));
        }
      }
    } catch (error) {
      throw new Error(`Error updating answers: ${error}`);
    }

    // 5. Fetch all context QNAs for draft generation
    const contextQnas = await db
      .select()
      .from(schema.userContextQnas)
      .where(
        eq(schema.userContextQnas.piqSubmissionId, validatedData.submission_id)
      );

    // Validate all answers are provided
    for (const qna of contextQnas) {
      if (!qna.answer || qna.answer.trim() === "") {
        throw new Error(`Missing answer for: ${qna.question}`);
      }
    }

    // 6. Handle existing drafts
    const existingDrafts = await db
      .select()
      .from(schema.piqDrafts)
      .where(eq(schema.piqDrafts.submissionId, validatedData.submission_id));

    // Return existing drafts if no answers were changed
    if (existingDrafts.length > 0 && !answersChanged) {
      return {
        message:
          "Answers submitted. Existing drafts returned (no changes detected).",
        drafts: existingDrafts.map((d) => d.content),
      };
    }

    // Delete old drafts if answers changed
    if (answersChanged && existingDrafts.length > 0) {
      for (const draft of existingDrafts) {
        await db
          .delete(schema.piqDrafts)
          .where(eq(schema.piqDrafts.id, draft.id));
      }
    }

    // 7. Prepare context text for prompt
    const contextText = contextQnas
      .map(
        (qna, index) =>
          `Q${index + 1}: ${qna.question}\nA${index + 1}: ${qna.answer}`
      )
      .join("\n\n");

    // 8. Get university and program data
    let universityName = "General Application";
    let programName = "Common Application";

    if (piqData.universityId && piqData.programId) {
      const [university, program] = await Promise.all([
        db
          .select()
          .from(schema.universities)
          .where(eq(schema.universities.id, piqData.universityId))
          .limit(1),
        db
          .select()
          .from(schema.programs)
          .where(eq(schema.programs.id, piqData.programId))
          .limit(1),
      ]);

      if (university.length && program.length) {
        universityName = university[0].name;
        programName = program[0].title;
      }
    }

    // 9. Generate essay drafts with simplified approach
    const wordLimit = piqData.wordLimit || 650;
    const targetWordCount = Math.min(wordLimit * 2.5, 1500); // More reasonable target

    const prompt = `Write 3 distinct college essay drafts for this Personal Insight Question (PIQ):

ESSAY QUESTION: "${piqData.question}"
WORD LIMIT: ${wordLimit} words (but write ${targetWordCount} words for editing)
CONTEXT: ${universityName} - ${programName}

STUDENT RESPONSES:
${contextText}

REQUIREMENTS:
1. Write exactly 3 different essay drafts
2. Each draft should be approximately ${targetWordCount} words
3. Use the student's actual experiences from their responses
4. Make each draft unique with different approaches:
   - Draft 1: Focus on a specific moment/story
   - Draft 2: Show growth over time
   - Draft 3: Connect to future goals
5. Write in authentic student voice
6. Use clear paragraphs and good structure

Format each draft with:
## Draft [Number]: [Title]

[Essay content here...]

---

Write all 3 drafts now:`;

    // Simplified generation approach
    const maxRetries = 2;
    let generatedText = "";

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await generateText({
          model: geminiModel, // Use regular gemini model for speed
          prompt: prompt,
          maxRetries: 1,
          temperature: 0.7,
          maxTokens: 4000, // Reasonable limit
        });

        if (!response.text?.trim()) {
          throw new Error("Empty response from AI model");
        }

        generatedText = response.text;
        break; // Success, exit retry loop
      } catch (error) {
        console.warn(`Draft generation attempt ${attempt + 1} failed:`, error);
        if (attempt === maxRetries - 1) {
          throw new Error(
            `Draft generation failed after ${maxRetries} attempts: ${error}`
          );
        }
        // Wait briefly before retry
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    // 10. Parse drafts from generated text
    let drafts: string[] = [];

    try {
      // Split by draft markers
      const draftSections = generatedText.split(/## Draft \d+:/);

      // Remove empty first section and process remaining
      const processedDrafts = draftSections.slice(1);

      if (processedDrafts.length < 3) {
        // Fallback: split by "---" or try paragraph-based splitting
        const fallbackSections = generatedText.split(/---+/);
        if (fallbackSections.length >= 3) {
          drafts = fallbackSections
            .slice(0, 3)
            .map((section) => section.trim());
        } else {
          // Last resort: create multiple versions by tweaking the single response
          const baseContent = generatedText.trim();
          drafts = [
            baseContent,
            baseContent.replace(/\b(I|My|Me)\b/g, (match) =>
              match.toLowerCase() === "i" ? "I" : match
            ),
            baseContent
              .replace(/\bThis\b/g, "That")
              .replace(/\bthese\b/g, "those"),
          ];
        }
      } else {
        drafts = processedDrafts.slice(0, 3).map((section) => {
          // Clean up the section and add a title if missing
          const cleaned = section.trim();
          if (!cleaned.startsWith("#")) {
            const titleMatch = cleaned.match(/^([^\n]+)/);
            const title = titleMatch ? titleMatch[1] : "Personal Essay";
            const content = cleaned.replace(/^[^\n]+\n?/, "");
            return `## ${title}\n\n${content}`;
          }
          return `##${cleaned}`;
        });
      }

      // Ensure we have exactly 3 drafts with minimum length
      if (drafts.length < 3) {
        throw new Error(`Only generated ${drafts.length} drafts, need 3`);
      }

      // Validate draft length
      drafts = drafts.map((draft, index) => {
        if (draft.trim().length < 100) {
          throw new Error(`Draft ${index + 1} is too short`);
        }
        return draft.trim();
      });
    } catch (parseError) {
      console.error("Failed to parse drafts:", parseError);
      throw new Error(`Failed to parse generated drafts: ${parseError}`);
    }

    // 11. Save drafts to database
    try {
      for (let i = 0; i < 3; i++) {
        const draft = drafts[i];
        const draftId = generateId();
        await db.insert(schema.piqDrafts).values({
          id: draftId,
          submissionId: validatedData.submission_id,
          content: draft,
          createdAt: getCurrentTimestamp(),
        });
      }

      // Update submission status
      await db
        .update(schema.piqSubmissions)
        .set({ generationStatus: "complete" })
        .where(eq(schema.piqSubmissions.id, validatedData.submission_id));
    } catch (error) {
      // Update submission status to error
      await db
        .update(schema.piqSubmissions)
        .set({ generationStatus: "error" })
        .where(eq(schema.piqSubmissions.id, validatedData.submission_id));

      throw new Error(`Database error while saving drafts: ${error}`);
    }

    return {
      message: "Answers submitted and new drafts generated successfully!",
      drafts: drafts.slice(0, 3),
    };
  });
}
