/**
 * Recommendation Status Constants
 * Migrated from Python backend - maintains backward compatibility
 */

export const RecommendationStatus = {
  // Success States
  NEW: "NEW",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  COMPLETED_WITH_ENRICHMENT: "COMPLETED_WITH_ENRICHMENT",

  // Warning States (Partial Success)
  WARNING_ENRICHMENT_FAILED: "WARNING_ENRICHMENT_FAILED",
  WARNING_LIMITED_RESULTS: "WARNING_LIMITED_RESULTS",
  WARNING_INCOMPLETE_DATA: "WARNING_INCOMPLETE_DATA",

  // Error States - Data Issues
  ERROR_EDUCATION_NOT_FOUND: "ERROR_EDUCATION_NOT_FOUND",
  ERROR_CGPA_NOT_FOUND: "ERROR_CGPA_NOT_FOUND",
  ERROR_MAJOR_NOT_FOUND: "ERROR_MAJOR_NOT_FOUND",
  ERROR_PREFERENCES_INVALID: "ERROR_PREFERENCES_INVALID",
  ERROR_TEST_SCORES_INVALID: "ERROR_TEST_SCORES_INVALID",

  // Error States - Processing Issues
  ERROR_NO_MATCHING_UNIVERSITIES: "ERROR_NO_MATCHING_UNIVERSITIES",
  ERROR_INVALID_RESPONSE_FORMAT: "ERROR_INVALID_RESPONSE_FORMAT",
  ERROR_DATABASE_CONNECTION: "ERROR_DATABASE_CONNECTION",
  ERROR_EXTERNAL_API_FAILURE: "ERROR_EXTERNAL_API_FAILURE",
  ERROR_RECOMMENDATION_ENGINE: "ERROR_RECOMMENDATION_ENGINE",

  // Error States - Business Logic
  ERROR_SUBSCRIPTION_INACTIVE: "ERROR_SUBSCRIPTION_INACTIVE",
  ERROR_USER_NOT_AUTHORIZED: "ERROR_USER_NOT_AUTHORIZED",
  ERROR_RATE_LIMIT_EXCEEDED: "ERROR_RATE_LIMIT_EXCEEDED",
  ERROR_CONCURRENT_REQUEST: "ERROR_CONCURRENT_REQUEST",

  // System States
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
  PENDING_RETRY: "PENDING_RETRY",
} as const;

export type RecommendationStatusType =
  (typeof RecommendationStatus)[keyof typeof RecommendationStatus];

/**
 * Helper function to check if a status represents an error
 */
export function isErrorStatus(status: string): boolean {
  return status.startsWith("ERROR_");
}

/**
 * Helper function to check if a status represents a warning
 */
export function isWarningStatus(status: string): boolean {
  return status.startsWith("WARNING_");
}

/**
 * Helper function to check if a status represents successful completion
 */
export function isSuccessStatus(status: string): boolean {
  return (
    status === RecommendationStatus.COMPLETED ||
    status === RecommendationStatus.COMPLETED_WITH_ENRICHMENT
  );
}

/**
 * Statuses that indicate a recommendation is still in progress
 */
export const IN_PROGRESS_STATUSES = [
  RecommendationStatus.NEW,
  RecommendationStatus.PROCESSING,
  RecommendationStatus.PENDING_RETRY,
];

/**
 * Statuses that indicate a recommendation is complete (success or error)
 */
export const COMPLETED_STATUSES = [
  RecommendationStatus.COMPLETED,
  RecommendationStatus.COMPLETED_WITH_ENRICHMENT,
  RecommendationStatus.CANCELLED,
];
