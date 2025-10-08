import { z } from "zod";

// PIQ Request schemas
export const piqRequestSchema = z.object({
  university_id: z.string().uuid("Invalid university ID format"),
  program_id: z.string().uuid("Invalid program ID format"),
  word_limit: z.number().positive("Word limit must be positive"),
});

export const piqCreateRequestSchema = z.object({
  university_id: z.string().uuid("Invalid university ID format"),
  program_id: z.string().uuid("Invalid program ID format"),
  question: z.string().min(1, "Question cannot be empty").trim(),
  word_limit: z.number().positive("Word limit must be positive").optional(),
  is_active: z.boolean().default(true), // Default to true if not provided
});

export const piqRequestForUCQSchema = z.object({
  piq_id: z.string().uuid("Invalid PIQ ID format"),
});

export const ucqAnswersRequestSchema = z.object({
  submission_id: z.string().uuid("Invalid submission ID format"),
  answers: z
    .array(
      z.object({
        question_id: z.string().uuid("Invalid question ID format"),
        answer: z.string().min(1, "Answer cannot be empty"),
      })
    )
    .min(1, "At least one answer is required"),
});

// Gemini API response schemas
export const piqQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string(),
        word_limit: z.number(),
      })
    )
    .length(10, "Expected exactly 10 questions"),
});

export const ucqQuestionsSchema = z
  .array(z.string().min(1, "UCQ question cannot be empty"))
  .min(2, "At least 2 UCQ questions required")
  .max(5, "Maximum 5 UCQ questions allowed");

export const draftGenerationSchema = z.object({
  drafts: z
    .array(z.string().min(100, "Draft must be at least 100 characters"))
    .length(3, "Expected exactly 3 drafts"),
});

// Validation helpers
export function validatePIQRequest(data: unknown) {
  return piqRequestSchema.parse(data);
}

export function validatePIQCreateRequest(data: unknown) {
  return piqCreateRequestSchema.parse(data);
}

export function validatePIQRequestForUCQ(data: unknown) {
  return piqRequestForUCQSchema.parse(data);
}

export function validateUCQAnswersRequest(data: unknown) {
  return ucqAnswersRequestSchema.parse(data);
}
