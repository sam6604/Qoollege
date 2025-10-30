export type ErrorDomain = "loadStaff" | "assignQuestions" | "generic";

function toMessage(input: unknown): string {
  if (typeof input === "string") return input;
  if (input instanceof Error) return input.message || "";
  try {
    return JSON.stringify(input);
  } catch {
    return String(input);
  }
}

export function mapErrorToUserMessage(
  errOrMessage: unknown,
  domain: ErrorDomain,
  fallback?: string
): string {
  const msg = toMessage(errOrMessage) || "";
  const lower = msg.toLowerCase();

  if (domain === "loadStaff") {
    // Mirrors logic in fetchStaff error handling
    if (errOrMessage instanceof TypeError && msg.includes("fetch")) {
      return "Network error while loading staff. Please check your connection.";
    }
    if (errOrMessage instanceof Error) {
      if (lower.includes("timeout")) {
        return "Request timed out while loading staff. Please try again.";
      }
      if (msg.includes("Unauthorized")) {
        return "You don't have permission to view staff members.";
      }
      return "Failed to load staff members. Please try again.";
    }
    return "Failed to load staff members. Please try again.";
  }

  if (domain === "assignQuestions") {
    // Used for both result.error strings and thrown errors
    // First, handle string-based error messages (result.error)
    if (typeof errOrMessage === "string") {
      if (msg.includes("Unauthorized") || msg.includes("Not authorized")) {
        return "You don't have permission to assign questions. Please contact an administrator.";
      }
      if (msg.includes("Target user not found")) {
        return "Selected staff member no longer exists. Please refresh and try again.";
      }
      if (msg.includes("must have STAFF role")) {
        return "Selected user is not authorized to receive question assignments.";
      }
      if (
        lower.includes("database") ||
        lower.includes("connection") ||
        lower.includes("constraint")
      ) {
        return "Database error occurred. Please try again in a moment.";
      }
      return msg || fallback || "Failed to assign questions";
    }

    // Then, thrown errors (catch blocks)
    if (errOrMessage instanceof TypeError && msg.includes("fetch")) {
      return "Network error. Please check your connection and try again.";
    }
    if (errOrMessage instanceof Error) {
      if (lower.includes("timeout")) {
        return "Request timed out. Please try again.";
      }
      if (lower.includes("network")) {
        return "Network error. Please check your connection and try again.";
      }
      return "An unexpected error occurred. Please try again.";
    }
    return "An unexpected error occurred. Please try again.";
  }

  // generic fallback
  return fallback || msg || "Something went wrong";
}


