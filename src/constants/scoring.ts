/**
 * Scoring constants for the recommendation system.
 *
 * This module defines all scoring weights, thresholds, and configuration
 * constants to replace magic numbers throughout the codebase.
 *
 * Ported from Python: old-backend/constants/scoring.py
 */

/**
 * Weights for academic scoring components.
 */
export const AcademicScoreWeights = {
  GPA_REQUIREMENT: 50,
  TEST_SCORES: 20,
  MAJOR_MATCH: 20,
  COURSE_RIGOR: 10,
} as const;

/**
 * Weights for preference scoring components.
 */
export const PreferenceScoreWeights = {
  LOCATION_MATCH: 50,
  CAMPUS_SIZE: 30,
  CAMPUS_SETTING: 10,
  SCHOOL_TYPE: 10,
} as const;

/**
 * Weights for activity scoring components.
 */
export const ActivityScoreWeights = {
  ATHLETICS: 50,
  EXTRACURRICULARS: 50,
} as const;

/**
 * Final weighted scoring ratios.
 */
export const FinalScoringWeights = {
  ACADEMIC: 0.40,
  PREFERENCES: 0.20,
  ACTIVITIES: 0.40,
} as const;

/**
 * University classification score thresholds.
 * 
 * LEGACY: These thresholds are kept for database compatibility and historical records.
 * Classification system (Match/Safety/Target/Reach) is no longer used in UI.
 * Universities are now ranked purely by match score.
 */
export const ScoreThresholds = {
  SAFETY_SCHOOL_MIN: 80,
  TARGET_SCHOOL_MIN: 50,
  MATCH_REQUIREMENTS_ALL: 7, // Number of match criteria for perfect match
} as const;

/**
 * Academic requirement thresholds.
 */
export const AcademicRequirements = {
  MIN_SAT: 400,
  MAX_SAT: 1600,
  MIN_ACT: 1,
  MAX_ACT: 36,
  MIN_GPA: 0.0,
  MAX_GPA: 4.0,

  // Input validation limits
  MAX_STRING_LENGTH: 20,
  MAX_MAJOR_COUNT: 10,
  MAX_STATE_COUNT: 10,
} as const;

/**
 * Cache time-to-live configurations in seconds.
 */
export const CacheTTLConfig = {
  UNIVERSITY_CACHE: 3600, // 1 hour
  PROGRAMS_CACHE: 1800, // 30 minutes
  RECOMMENDATION_CACHE: 300, // 5 minutes
  SEARCH_CACHE: 60, // 1 minute

  // Cache sizes
  UNIVERSITY_CACHE_SIZE: 2000,
  PROGRAMS_CACHE_SIZE: 1500,
  RECOMMENDATION_CACHE_SIZE: 500,
  SEARCH_CACHE_SIZE: 200,
} as const;

/**
 * Configuration for external API calls.
 */
export const APIConfig = {
  GEMINI_RATE_LIMIT_DELAY: 3.0, // seconds between calls
  GEMINI_TIMEOUT: 30, // seconds
  MAX_RETRIES: 3,
  BATCH_SIZE: 3, // universities per AI batch

  // Rate limiting
  MIN_DELAY_BETWEEN_CALLS: 1.0, // minimum seconds between calls
  DELAY_PER_UNIVERSITY: 0.5, // additional delay per university in batch
} as const;

/**
 * Database operation configuration.
 */
export const DatabaseConfig = {
  MAX_RESULTS_PER_CLASSIFICATION: 2,
  MIN_UNIVERSITY_SCORE: 0.0,
  DEFAULT_LIMIT: 50,

  // Query timeouts
  DEFAULT_QUERY_TIMEOUT: 30, // seconds
  COMPLEX_QUERY_TIMEOUT: 60, // seconds for batch operations
} as const;

/**
 * Memory optimization thresholds.
 */
export const MemoryOptimization = {
  CATEGORY_THRESHOLD: 0.5, // Convert to category if < 50% unique values
  MEMORY_REDUCTION_TARGET: 0.25, // Target 25% memory reduction
  DATAFRAME_CHUNK_SIZE: 10000, // Process DataFrames in chunks
} as const;

/**
 * Processing and validation limits.
 */
export const ProcessingLimits = {
  MAX_UNIVERSITIES_TO_PROCESS: 1000,
  MAX_RECOMMENDATIONS_PER_USER: 5,
  MAX_CONCURRENT_REQUESTS: 10,
  REQUEST_TIMEOUT_SECONDS: 300,
} as const;

/**
 * Pre-configured scoring weights instance
 * 
 * Updated weights:
 * - Academic: 40% (GPA 50%, Tests 20%, Majors 20%, Course Rigor 10%)
 * - Preferences (Institutional): 20% (Location 50%, Campus Size 30%, Campus Setting 10%, School Type 10%)
 * - Activities: 40% (Athletics 50%, Extracurriculars 50%)
 */
export const DEFAULT_SCORING_WEIGHTS = {
  academic: FinalScoringWeights.ACADEMIC,
  preferences: FinalScoringWeights.PREFERENCES,
  activities: FinalScoringWeights.ACTIVITIES,
  academic_components: {
    gpa_requirement: AcademicScoreWeights.GPA_REQUIREMENT,
    test_scores: AcademicScoreWeights.TEST_SCORES,
    major_match: AcademicScoreWeights.MAJOR_MATCH,
    course_rigor: AcademicScoreWeights.COURSE_RIGOR,
  },
  preference_components: {
    location_match: PreferenceScoreWeights.LOCATION_MATCH,
    campus_size: PreferenceScoreWeights.CAMPUS_SIZE,
    campus_setting: PreferenceScoreWeights.CAMPUS_SETTING,
    school_type: PreferenceScoreWeights.SCHOOL_TYPE,
  },
  activity_components: {
    athletics: ActivityScoreWeights.ATHLETICS,
    extracurriculars: ActivityScoreWeights.EXTRACURRICULARS,
  },
} as const;

/**
 * Classification types
 * 
 * LEGACY: These types are kept for database compatibility and historical records.
 * Classification system (Match/Safety/Target/Reach) is no longer used in UI.
 * Universities are now ranked purely by match score.
 */
export enum ClassificationType {
  MATCH = "Match",
  SAFETY = "Safety",
  TARGET = "Target",
  REACH = "Reach",
}

/**
 * Zone types based on classification
 * 
 * LEGACY: These types are kept for database compatibility and historical records.
 * Not displayed in UI.
 */
export enum ZoneType {
  PERFECT = "Perfect",
  SAFE = "Safe",
  LIKELY = "Likely",
  REACH = "Reach",
}

/**
 * Helper function to get zone from classification
 * 
 * LEGACY: Kept for database compatibility and historical records.
 * Not used in current recommendation flow.
 */
export function getZoneFromClassification(
  classification: ClassificationType
): ZoneType {
  switch (classification) {
    case ClassificationType.MATCH:
      return ZoneType.PERFECT;
    case ClassificationType.SAFETY:
      return ZoneType.SAFE;
    case ClassificationType.TARGET:
      return ZoneType.LIKELY;
    case ClassificationType.REACH:
      return ZoneType.REACH;
    default:
      return ZoneType.REACH;
  }
}
