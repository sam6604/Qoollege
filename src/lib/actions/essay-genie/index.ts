// Essay Genie Server Actions
export { generatePiqAction } from "./generate-piq";
export { addPiqAction } from "./add-piq";
export { generateUcqAction } from "./generate-ucq";
export { submitAnswersGenerateDraftsAction } from "./submit-answers-generate-drafts";
export { getDetailedDashboardAction } from "./get-detailed-dashboard";
export { getOverviewDashboardAction } from "./get-overview-dashboard";
export {
  getStandalonePiqsAction,
  getStandaloneOverviewAction,
} from "./get-standalone-piqs";
export {
  getUniversityOnlyPiqsAction,
  getUniversityOnlyOverviewAction,
} from "./get-university-piqs";
export { getUserPiqsAction, getUserPiqsForClientAction } from "./get-user-piqs";
export { deletePiqAction } from "./delete-piq";

// University and Program Actions
export {
  getUniversitiesAction,
  searchUniversitiesAction,
} from "./get-universities";
export { getProgramsAction, searchProgramsAction } from "./get-programs";

// Recommendation Actions
export {
  getRecommendationsAction,
  getRecommendedUniversityIdsAction,
} from "./get-recommendations";

// Types
export type * from "./types";

// Validation helpers
export {
  validatePIQRequest,
  validatePIQCreateRequest,
  validatePIQRequestForUCQ,
  validateUCQAnswersRequest,
} from "./validation";

// Client-side utility functions
export {
  normalizeQuestion,
  removeExtraWhitespace,
  isCommonAppPIQ,
  countWords,
  hasRequiredPermissions,
  generateId,
  getCurrentTimestamp,
  getRetryDelay,
  getProgramLevelName,
  getUniversityZoneColor,
  formatUserScore,
} from "./utils";

// Server-side utility functions
export {
  withErrorHandling,
  addUcqFlags,
  getUserEducationData,
  getUserRoles,
} from "./server-utils";
