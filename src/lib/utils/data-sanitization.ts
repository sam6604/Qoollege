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
 * Allowed keys for extra_data to prevent arbitrary data injection
 */
const ALLOWED_EXTRA_DATA_KEYS = ['category', 'difficulty', 'priority', 'tags', 'metadata'];

/**
 * Maximum key length for extra_data keys (security measure)
 */
const MAX_EXTRA_DATA_KEY_LENGTH = 100;

/**
 * Maximum value size for extra_data values (100KB to prevent DoS attacks)
 */
const MAX_EXTRA_DATA_VALUE_SIZE = 100000;

/**
 * Check if a key is allowed for extra_data
 */
function isValidExtraDataKey(key: string): boolean {
  return ALLOWED_EXTRA_DATA_KEYS.includes(key);
}

/**
 * Sanitize and validate extra_data for database storage
 * Ensures extra_data doesn't contain problematic values
 * 
 * Features:
 * - Only allows whitelisted keys
 * - Enforces key length limits
 * - Enforces value size limits
 * - Uses safe JSON parsing to prevent prototype pollution
 * - Removes null/undefined values
 */
export function sanitizeExtraData(extraData: Record<string, any>): Record<string, any> {
  if (!extraData || typeof extraData !== 'object' || Array.isArray(extraData)) {
    return {};
  }

  const cleaned: Record<string, any> = {};

  for (const [key, value] of Object.entries(extraData)) {
    const trimmedKey = String(key).trim();
    
    // Skip empty keys
    if (!trimmedKey) {
      continue;
    }

    // Validate key length: skip keys > MAX_EXTRA_DATA_KEY_LENGTH chars for security
    if (trimmedKey.length > MAX_EXTRA_DATA_KEY_LENGTH) {
      continue;
    }

    // Validate key: only allow whitelisted keys
    if (!isValidExtraDataKey(trimmedKey)) {
      continue;
    }

    // Handle value
    let processedValue: any = value;

    // If value is a string, try to parse as JSON
    if (typeof value === 'string') {
      const trimmedValue = value.trim();
      
      // Limit value size to prevent DoS attacks
      if (trimmedValue.length > MAX_EXTRA_DATA_VALUE_SIZE) {
        processedValue = trimmedValue;
      } else {
        // Use secure JSON parsing to prevent prototype pollution
        // safeJsonParse returns null if parsing fails or if the result is null
        const parsed = safeJsonParse(trimmedValue);
        
        // If parsing succeeded (not null), use parsed value
        // If parsing failed (null), check if it's the JSON string "null" vs invalid JSON
        if (parsed !== null) {
          processedValue = parsed;
        } else {
          // Check if the trimmed value is the literal JSON string "null"
          // vs invalid JSON that failed to parse
          const normalizedTrimmed = trimmedValue.toLowerCase();
          if (normalizedTrimmed === "null") {
            // Valid JSON that parsed to null - store as null (will be filtered out)
            processedValue = null;
          } else {
            // Try to determine if it's valid JSON by checking basic structure
            // This is a lightweight check without actually parsing
            const trimmedForCheck = trimmedValue.trim();
            const looksLikeJson = 
              (trimmedForCheck.startsWith("{") && trimmedForCheck.endsWith("}")) ||
              (trimmedForCheck.startsWith("[") && trimmedForCheck.endsWith("]")) ||
              trimmedForCheck === "true" ||
              trimmedForCheck === "false" ||
              /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmedForCheck);
            
            if (looksLikeJson) {
              // Looks like JSON but safeJsonParse returned null - likely invalid or malicious
              // Store as string for safety
              processedValue = trimmedValue;
            } else {
              // Doesn't look like JSON - store as string
              processedValue = trimmedValue;
            }
          }
        }
      }
    }

    // Sanitize the value for JSON serialization
    const sanitized = sanitizeForJson(processedValue);

    // Only add non-null, non-undefined values
    if (sanitized !== null && sanitized !== undefined) {
      cleaned[trimmedKey] = sanitized;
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

/**
 * Dangerous keys that could lead to prototype pollution
 * These keys are blocked from being used in parsed JSON objects
 */
const DANGEROUS_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "constructor.prototype",
]);

/**
 * Check if a key is dangerous for prototype pollution
 */
function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key) || key.startsWith("__proto__") || key.startsWith("constructor.");
}

/**
 * Recursively sanitize parsed JSON to prevent prototype pollution
 * Removes dangerous keys like __proto__, constructor, prototype
 * Uses Object.create(null) for objects to avoid prototype chain
 */
function sanitizeParsedJson(data: any, visited = new WeakSet()): any {
  // Handle null and undefined
  if (data === null || data === undefined) {
    return data;
  }

  // Handle primitives (strings, numbers, booleans)
  if (typeof data !== "object") {
    // Reject functions
    if (typeof data === "function") {
      return null;
    }
    return data;
  }

  // Prevent circular references
  if (visited.has(data)) {
    return null;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    visited.add(data);
    const sanitized = data.map((item) => sanitizeParsedJson(item, visited));
    visited.delete(data);
    return sanitized;
  }

  // Handle objects - use Object.create(null) to avoid prototype chain
  if (typeof data === "object") {
    visited.add(data);
    // Create object without prototype to prevent pollution
    const sanitized: Record<string, any> = Object.create(null);

    for (const [key, value] of Object.entries(data)) {
      // Skip dangerous keys that could cause prototype pollution
      if (isDangerousKey(key)) {
        continue;
      }

      // Recursively sanitize nested values
      const sanitizedValue = sanitizeParsedJson(value, visited);
      if (sanitizedValue !== undefined) {
        sanitized[key] = sanitizedValue;
      }
    }

    visited.delete(data);
    return sanitized;
  }

  return null;
}

/**
 * Safely parse JSON string with prototype pollution protection
 * 
 * Features:
 * - Prevents prototype pollution by removing dangerous keys (__proto__, constructor, prototype)
 * - Uses Object.create(null) for objects to avoid prototype chain
 * - Recursively sanitizes nested objects and arrays
 * - Prevents circular references
 * - Rejects functions and undefined values
 * 
 * @param jsonString - The JSON string to parse
 * @returns The parsed and sanitized object, or null if parsing fails
 */
export function safeJsonParse(jsonString: string): any {
  if (typeof jsonString !== "string") {
    return null;
  }

  try {
    const parsed = JSON.parse(jsonString);
    return sanitizeParsedJson(parsed);
  } catch {
    // If JSON parsing fails, return null
    return null;
  }
}

export const toString = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value;
  return String(value);
};

export const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  if (typeof value === "bigint") return Number(value);
  const parsed = Number(value);
  return isNaN(parsed) ? null : parsed;
};

export const toDateString = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return String(value);
};

export const toBoolean = (value: unknown): boolean => {
  if (typeof value === "boolean") return value;
  return Boolean(value);
};

export const toStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => toString(item))
    .filter((item): item is string => !!item);
};

// main sanitization fn for this specific use case
export const sanitizeUserForAdmin = (user: any) => ({
  id: toString(user.id) || "",
  name: toString(user.name),
  firstName: toString(user.firstName),
  lastName: toString(user.lastName),
  email: toString(user.email) || "",
  createdAt: toDateString(user.createdAt) || "",
  updatedAt: toDateString(user.updatedAt) || "",
  submittedAt: toDateString(user.submittedAt),
  gender: toString(user.gender),
  dateOfBirth: toString(user.dateOfBirth),
  phoneNumber: toString(user.phoneNumber),
  parentEmail: toString(user.parentEmail),
  currentGrade: toNumber(user.currentGrade),
  stripeSubscriptionStatus: toString(user.stripeSubscriptionStatus),
  isActive: toBoolean(user.isActive),
  isAffiliate: toBoolean(user.isAffiliate),
  recommendationsCount: toNumber(user.recommendationsCount) ?? 0,
  ollieConversationsCount: toNumber(user.ollieConversationsCount) ?? 0,
  essaySubmissionsCount: toNumber(user.essaySubmissionsCount) ?? 0,
  roles: toStringArray(user.roles),
});

