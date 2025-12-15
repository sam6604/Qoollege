/**
 * Score and rate limit constants
 * Single source of truth for all validation ranges across the application
 */
export const SCORE_LIMITS = {
  ACT: { MIN: 0, MAX: 36 },
  SAT: { MIN: 400, MAX: 1600 },
  CGPA: { MIN: 0, MAX: 4 },
  ADMISSION_RATE: { MIN: 0, MAX: 100 },
  GRADUATION_RATE: { MIN: 0, MAX: 100 },
  STUDENT_POPULATION: { MIN: 0, MAX: 99999 },
} as const;

/**
 * Default filter values based on score limits
 */
export const DEFAULT_FILTER_VALUES = {
  min_act_score: SCORE_LIMITS.ACT.MIN,
  max_act_score: SCORE_LIMITS.ACT.MAX,
  min_sat_score: SCORE_LIMITS.SAT.MIN,
  max_sat_score: SCORE_LIMITS.SAT.MAX,
  min_cgpa_score: SCORE_LIMITS.CGPA.MIN,
  max_cgpa_score: SCORE_LIMITS.CGPA.MAX,
  min_admission_rate: SCORE_LIMITS.ADMISSION_RATE.MIN,
  max_admission_rate: SCORE_LIMITS.ADMISSION_RATE.MAX,
  min_graduation_rate: SCORE_LIMITS.GRADUATION_RATE.MIN,
  max_graduation_rate: SCORE_LIMITS.GRADUATION_RATE.MAX,
  min_student_population: SCORE_LIMITS.STUDENT_POPULATION.MIN,
  max_student_population: SCORE_LIMITS.STUDENT_POPULATION.MAX,
  saved_only: false,
} as const;

/**
 * Type for default filter value keys
 */
export type DefaultFilterKey = keyof typeof DEFAULT_FILTER_VALUES;
