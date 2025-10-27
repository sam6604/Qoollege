import type { FieldChange } from "@/types/university-history";

/**
 * Deep comparison of two values to detect changes
 */
export function areValuesEqual(oldVal: any, newVal: any): boolean {
  // Handle null/undefined equivalence
  if (oldVal === null || oldVal === undefined) {
    return newVal === null || newVal === undefined;
  }
  if (newVal === null || newVal === undefined) {
    return oldVal === null || oldVal === undefined;
  }

  // Handle primitive types
  if (typeof oldVal !== typeof newVal) {
    return false;
  }

  // Handle arrays
  if (Array.isArray(oldVal) && Array.isArray(newVal)) {
    if (oldVal.length !== newVal.length) {
      return false;
    }
    // For arrays of objects, we'll need deep comparison
    // For simple arrays, compare values
    return oldVal.every((item, idx) => areValuesEqual(item, newVal[idx]));
  }

  // Handle objects
  if (
    typeof oldVal === "object" &&
    typeof newVal === "object" &&
    !Array.isArray(oldVal) &&
    !Array.isArray(newVal)
  ) {
    const oldKeys = Object.keys(oldVal);
    const newKeys = Object.keys(newVal);

    if (oldKeys.length !== newKeys.length) {
      return false;
    }

    return oldKeys.every((key) => areValuesEqual(oldVal[key], newVal[key]));
  }

  // Handle primitives and dates
  return oldVal === newVal;
}

/**
 * Compare two objects and return field-level changes
 */
export function compareObjects(
  oldObj: Record<string, any>,
  newObj: Record<string, any>,
  ignoreFields: string[] = ["updatedAt", "updatedBy", "id", "createdAt"]
): Record<string, FieldChange> {
  const changes: Record<string, FieldChange> = {};
  const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

  allKeys.forEach((key) => {
    // Skip ignored fields
    if (ignoreFields.includes(key)) {
      return;
    }

    const oldVal = oldObj[key];
    const newVal = newObj[key];

    if (!areValuesEqual(oldVal, newVal)) {
      changes[key] = {
        old: oldVal,
        new: newVal,
      };
    }
  });

  return changes;
}

/**
 * Format a value for display in history
 */
export function formatValueForDisplay(value: any): string {
  if (value === null || value === undefined) {
    return "—";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "number") {
    // Format large numbers with commas
    return value.toLocaleString();
  }

  if (typeof value === "string") {
    // Check if it's a date string
    const date = new Date(value);
    if (!isNaN(date.getTime()) && value.includes("T")) {
      return new Date(value).toLocaleString();
    }
    return value;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "None";
    }
    // For arrays of objects, show count
    if (value.length > 0 && typeof value[0] === "object") {
      return `${value.length} item${value.length !== 1 ? "s" : ""}`;
    }
    return value.join(", ");
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

/**
 * Format a field change for display
 */
export function formatFieldChange(fieldChange: FieldChange): {
  oldValue: string;
  newValue: string;
} {
  return {
    oldValue: formatValueForDisplay(fieldChange.old),
    newValue: formatValueForDisplay(fieldChange.new),
  };
}

/**
 * Calculate relative time from now
 */
export function getRelativeTime(dateString: string): string {
  const now = new Date();
  // PostgreSQL timestamp without timezone is returned as a string without 'Z'
  // We need to explicitly tell JavaScript to treat it as UTC
  const date = new Date(dateString.endsWith('Z') ? dateString : dateString + 'Z');
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return "just now";
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} minute${diffInMinutes !== 1 ? "s" : ""} ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} hour${diffInHours !== 1 ? "s" : ""} ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) {
    return `${diffInDays} day${diffInDays !== 1 ? "s" : ""} ago`;
  }

  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) {
    return `${diffInMonths} month${diffInMonths !== 1 ? "s" : ""} ago`;
  }

  const diffInYears = Math.floor(diffInDays / 365);
  return `${diffInYears} year${diffInYears !== 1 ? "s" : ""} ago`;
}

