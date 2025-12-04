import { z } from "zod";

/**
 * Score and rate limit constants for validation
 * Matches the constants defined in university-filters.tsx
 */
const SCORE_LIMITS = {
  ACT: { MIN: 0, MAX: 36 },
  SAT: { MIN: 400, MAX: 1600 },
  CGPA: { MIN: 0, MAX: 4 },
  ADMISSION_RATE: { MIN: 0, MAX: 100 },
  GRADUATION_RATE: { MIN: 0, MAX: 100 },
} as const;

/**
 * Zod schema for validating university filter parameters
 * Provides runtime type safety and automatic validation
 */
export const UniversityFilterParamsSchema = z
  .object({
    // Search parameters
    name_search: z.string().max(200).optional(),
    course_search: z.string().max(200).optional(),

    // ACT score range
    min_act_score: z
      .number()
      .min(SCORE_LIMITS.ACT.MIN, "ACT score must be at least 0")
      .max(SCORE_LIMITS.ACT.MAX, "ACT score cannot exceed 36")
      .optional(),
    max_act_score: z
      .number()
      .min(SCORE_LIMITS.ACT.MIN, "ACT score must be at least 0")
      .max(SCORE_LIMITS.ACT.MAX, "ACT score cannot exceed 36")
      .optional(),

    // SAT score range
    min_sat_score: z
      .number()
      .min(SCORE_LIMITS.SAT.MIN, "SAT score must be at least 400")
      .max(SCORE_LIMITS.SAT.MAX, "SAT score cannot exceed 1600")
      .optional(),
    max_sat_score: z
      .number()
      .min(SCORE_LIMITS.SAT.MIN, "SAT score must be at least 400")
      .max(SCORE_LIMITS.SAT.MAX, "SAT score cannot exceed 1600")
      .optional(),

    // CGPA range
    min_cgpa_score: z
      .number()
      .min(SCORE_LIMITS.CGPA.MIN, "CGPA must be at least 0")
      .max(SCORE_LIMITS.CGPA.MAX, "CGPA cannot exceed 4.0")
      .optional(),
    max_cgpa_score: z
      .number()
      .min(SCORE_LIMITS.CGPA.MIN, "CGPA must be at least 0")
      .max(SCORE_LIMITS.CGPA.MAX, "CGPA cannot exceed 4.0")
      .optional(),

    // Admission rate range (percentage)
    min_admission_rate: z
      .number()
      .min(
        SCORE_LIMITS.ADMISSION_RATE.MIN,
        "Admission rate must be at least 0%"
      )
      .max(SCORE_LIMITS.ADMISSION_RATE.MAX, "Admission rate cannot exceed 100%")
      .optional(),
    max_admission_rate: z
      .number()
      .min(
        SCORE_LIMITS.ADMISSION_RATE.MIN,
        "Admission rate must be at least 0%"
      )
      .max(SCORE_LIMITS.ADMISSION_RATE.MAX, "Admission rate cannot exceed 100%")
      .optional(),

    // Graduation rate range (percentage)
    min_graduation_rate: z
      .number()
      .min(
        SCORE_LIMITS.GRADUATION_RATE.MIN,
        "Graduation rate must be at least 0%"
      )
      .max(
        SCORE_LIMITS.GRADUATION_RATE.MAX,
        "Graduation rate cannot exceed 100%"
      )
      .optional(),
    max_graduation_rate: z
      .number()
      .min(
        SCORE_LIMITS.GRADUATION_RATE.MIN,
        "Graduation rate must be at least 0%"
      )
      .max(
        SCORE_LIMITS.GRADUATION_RATE.MAX,
        "Graduation rate cannot exceed 100%"
      )
      .optional(),

    // Student population range
    min_student_population: z
      .number()
      .min(0, "Student population must be at least 0")
      .max(999999, "Student population cannot exceed 999,999")
      .optional(),
    max_student_population: z
      .number()
      .min(0, "Student population must be at least 0")
      .max(999999, "Student population cannot exceed 999,999")
      .optional(),

    // Categorical filters
    ownership_type: z.string().max(50).optional(),
    state: z.string().length(2).optional(), // 2-letter state code
    university_group: z.string().max(100).optional(),

    // Pagination
    skip: z.number().min(0).optional(),
    limit: z.number().min(1).max(100).optional(),

    // Boolean filters
    saved_only: z.boolean().optional(),

    // User ID for personalized filtering
    userId: z.string().max(100).optional(),
  })
  .refine(
    (data) => {
      // Ensure min_act_score <= max_act_score
      if (
        data.min_act_score !== undefined &&
        data.max_act_score !== undefined
      ) {
        return data.min_act_score <= data.max_act_score;
      }
      return true;
    },
    {
      message: "Minimum ACT score cannot be greater than maximum ACT score",
      path: ["min_act_score"],
    }
  )
  .refine(
    (data) => {
      // Ensure min_sat_score <= max_sat_score
      if (
        data.min_sat_score !== undefined &&
        data.max_sat_score !== undefined
      ) {
        return data.min_sat_score <= data.max_sat_score;
      }
      return true;
    },
    {
      message: "Minimum SAT score cannot be greater than maximum SAT score",
      path: ["min_sat_score"],
    }
  )
  .refine(
    (data) => {
      // Ensure min_cgpa_score <= max_cgpa_score
      if (
        data.min_cgpa_score !== undefined &&
        data.max_cgpa_score !== undefined
      ) {
        return data.min_cgpa_score <= data.max_cgpa_score;
      }
      return true;
    },
    {
      message: "Minimum CGPA cannot be greater than maximum CGPA",
      path: ["min_cgpa_score"],
    }
  )
  .refine(
    (data) => {
      // Ensure min_admission_rate <= max_admission_rate
      if (
        data.min_admission_rate !== undefined &&
        data.max_admission_rate !== undefined
      ) {
        return data.min_admission_rate <= data.max_admission_rate;
      }
      return true;
    },
    {
      message:
        "Minimum admission rate cannot be greater than maximum admission rate",
      path: ["min_admission_rate"],
    }
  )
  .refine(
    (data) => {
      // Ensure min_graduation_rate <= max_graduation_rate
      if (
        data.min_graduation_rate !== undefined &&
        data.max_graduation_rate !== undefined
      ) {
        return data.min_graduation_rate <= data.max_graduation_rate;
      }
      return true;
    },
    {
      message:
        "Minimum graduation rate cannot be greater than maximum graduation rate",
      path: ["min_graduation_rate"],
    }
  )
  .refine(
    (data) => {
      // Ensure min_student_population <= max_student_population
      if (
        data.min_student_population !== undefined &&
        data.max_student_population !== undefined
      ) {
        return data.min_student_population <= data.max_student_population;
      }
      return true;
    },
    {
      message:
        "Minimum student population cannot be greater than maximum student population",
      path: ["min_student_population"],
    }
  );

/**
 * Type inferred from the Zod schema
 */
export type ValidatedUniversityFilterParams = z.infer<
  typeof UniversityFilterParamsSchema
>;

/**
 * Validates and sanitizes university filter parameters
 * @param params - Raw filter parameters to validate
 * @returns Validation result with parsed data or error details
 */
export function validateUniversityFilters(params: unknown) {
  return UniversityFilterParamsSchema.safeParse(params);
}

/**
 * Validates university filter parameters and throws on error
 * @param params - Raw filter parameters to validate
 * @returns Validated and typed filter parameters
 * @throws ZodError if validation fails
 */
export function parseUniversityFilters(params: unknown) {
  return UniversityFilterParamsSchema.parse(params);
}
