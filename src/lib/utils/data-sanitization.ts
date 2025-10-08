/**
 * Data Sanitization Utilities
 * Ensures data is properly serializable to JSON
 *
 * PORTED FROM: old-backend/support/recommendation_enricher.py
 * Implements _sanitize_for_json() and handles UUID serialization
 */

/**
 * Recursively sanitize data to ensure it's JSON serializable
 * Python: _sanitize_for_json()
 *
 * Handles:
 * - UUIDs → strings
 * - NaN → null
 * - undefined → null
 * - Infinity/-Infinity → null
 * - Dates → ISO strings
 * - Arrays and objects (recursively)
 */
export function sanitizeForJson<T = any>(data: T): any {
  // Handle null and undefined
  if (data === null || data === undefined) {
    return null;
  }

  // Handle primitive types
  if (typeof data === "string" || typeof data === "boolean") {
    return data;
  }

  // Handle numbers (check for NaN and Infinity)
  if (typeof data === "number") {
    if (isNaN(data) || !isFinite(data)) {
      return null;
    }
    return data;
  }

  // Handle Date objects
  if (data instanceof Date) {
    return data.toISOString();
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeForJson(item));
  }

  // Handle objects
  if (typeof data === "object") {
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(data)) {
      // Skip undefined values
      if (value === undefined) {
        continue;
      }

      // Recursively sanitize the value
      sanitized[key] = sanitizeForJson(value);
    }

    return sanitized;
  }

  // For any other type, try to convert to string
  try {
    return String(data);
  } catch {
    return null;
  }
}

/**
 * Sanitize a list of university recommendations
 * Specifically handles university data structures from the database
 */
export function sanitizeUniversityRecommendations(
  recommendations: any[]
): any[] {
  return recommendations.map((rec) => sanitizeForJson(rec));
}

/**
 * Check if a value is a valid UUID
 */
export function isUUID(value: any): boolean {
  if (typeof value !== "string") {
    return false;
  }

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(value);
}

/**
 * Convert UUID objects to strings in a data structure
 * Useful for database results that might have UUID types
 */
export function convertUUIDsToStrings<T = any>(data: T): any {
  if (data === null || data === undefined) {
    return data;
  }

  // If it's a UUID-like string, ensure it's a string
  if (typeof data === "string" && isUUID(data)) {
    return data;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map((item) => convertUUIDsToStrings(item));
  }

  // Handle objects
  if (typeof data === "object") {
    const converted: Record<string, any> = {};

    for (const [key, value] of Object.entries(data)) {
      // Check if the key suggests it's an ID field and the value looks like a UUID
      if (
        (key.toLowerCase().includes("id") || key.toLowerCase().includes("uuid")) &&
        typeof value === "string" &&
        isUUID(value)
      ) {
        converted[key] = String(value);
      } else {
        converted[key] = convertUUIDsToStrings(value);
      }
    }

    return converted;
  }

  return data;
}

/**
 * Sanitize and validate extra_data for database storage
 * Ensures extra_data doesn't contain problematic values
 */
export function sanitizeExtraData(extraData: Record<string, any>): Record<string, any> {
  const sanitized = sanitizeForJson(extraData);

  // Remove any null or undefined top-level keys
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(sanitized)) {
    if (value !== null && value !== undefined) {
      cleaned[key] = value;
    }
  }

  return cleaned;
}

/**
 * Deep clone and sanitize an object
 * Useful for ensuring data is serializable before API responses
 */
export function deepCloneAndSanitize<T = any>(data: T): T {
  return sanitizeForJson(data) as T;
}

/**
 * Validate that data is JSON serializable
 * Returns true if serializable, false otherwise
 */
export function isJsonSerializable(data: any): boolean {
  try {
    JSON.stringify(sanitizeForJson(data));
    return true;
  } catch {
    return false;
  }
}

/**
 * Safe JSON stringify with sanitization
 * Automatically sanitizes before stringifying
 */
export function safeJsonStringify(data: any, pretty = false): string {
  const sanitized = sanitizeForJson(data);
  return JSON.stringify(sanitized, null, pretty ? 2 : 0);
}

/**
 * Sanitize database row data
 * Handles common database types and ensures JSON compatibility
 */
export function sanitizeDatabaseRow<T = any>(row: T): any {
  // First convert UUIDs to strings
  const withStrings = convertUUIDsToStrings(row);

  // Then sanitize for JSON
  return sanitizeForJson(withStrings);
}

/**
 * Sanitize multiple database rows
 */
export function sanitizeDatabaseRows<T = any>(rows: T[]): any[] {
  return rows.map((row) => sanitizeDatabaseRow(row));
}

/**
 * Check for and log any problematic values in data
 * Useful for debugging serialization issues
 */
export function checkForProblematicValues(
  data: any,
  path = "root"
): string[] {
  const issues: string[] = [];

  if (data === null || data === undefined) {
    return issues;
  }

  // Check for NaN
  if (typeof data === "number" && isNaN(data)) {
    issues.push(`NaN found at ${path}`);
  }

  // Check for Infinity
  if (typeof data === "number" && !isFinite(data)) {
    issues.push(`Infinity found at ${path}`);
  }

  // Check arrays
  if (Array.isArray(data)) {
    data.forEach((item, index) => {
      const itemIssues = checkForProblematicValues(item, `${path}[${index}]`);
      issues.push(...itemIssues);
    });
  }

  // Check objects
  if (typeof data === "object" && !Array.isArray(data)) {
    for (const [key, value] of Object.entries(data)) {
      const valueIssues = checkForProblematicValues(value, `${path}.${key}`);
      issues.push(...valueIssues);
    }
  }

  return issues;
}
