/**
 * Client-side utility functions for Essay Genie
 * These functions don't access the database and can be used in client components
 */

/**
 * Normalize question text for duplicate detection
 */
export function normalizeQuestion(text: string): string {
  return text
    .replace(/\s+/g, " ") // Replace multiple whitespace with single space
    .replace(/\s+\?/g, "?") // Remove space before question marks
    .trim()
    .toLowerCase();
}

/**
 * Remove extra whitespace from text
 */
export function removeExtraWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}


/**
 * Check if user has required permissions
 */
export function hasRequiredPermissions(
  userRoles: string[],
  requiredRoles: string[]
): boolean {
  return requiredRoles.some((role) => userRoles.includes(role));
}

/**
 * Generate retry delay with exponential backoff
 */
export function getRetryDelay(
  attempt: number,
  baseDelay: number = 1000
): number {
  return baseDelay * Math.pow(2, attempt);
}

/**
 * Check if PIQ is a Common App essay
 */
export function isCommonAppPIQ(piq: any): boolean {
  return piq.extraData && piq.extraData["Common app"] === "Yes";
}

/**
 * Helper function to get program level name
 */
export function getProgramLevelName(level: number): string {
  switch (level) {
    case 1:
      return "Bachelor's";
    case 2:
      return "Master's";
    case 3:
      return "Doctoral";
    case 4:
      return "Certificate";
    default:
      return "Unknown";
  }
}

/**
 * Helper function to classify universities by recommendation zone
 */
export function getUniversityZoneColor(zone: string | undefined): string {
  switch (zone?.toLowerCase()) {
    case "safety":
      return "green";
    case "target":
    case "match":
      return "blue";
    case "reach":
    case "stretch":
      return "orange";
    default:
      return "gray";
  }
}

/**
 * Helper function to format user score
 */
export function formatUserScore(score: number): string {
  return `${Math.round(score * 100) / 100}`;
}

/**
 * Count words in text
 */
export function countWords(text: string): number {
  if (!text?.trim()) return 0;
  return text.trim().split(/\s+/).length;
}

/**
 * Generate UUID v4
 */
export function generateId(): string {
  return crypto.randomUUID();
}

/**
 * Get current timestamp in ISO format
 */
export function getCurrentTimestamp(): string {
  return new Date().toISOString();
}
