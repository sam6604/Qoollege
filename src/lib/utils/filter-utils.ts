import type { UniversityFilterParams } from "@/types/university";
import {
  DEFAULT_FILTER_VALUES,
  type DefaultFilterKey,
} from "@/lib/constants/score-limits";

/**
 * Checks if a filter value is the default value
 * @param key - The filter parameter key
 * @param value - The value to check
 * @returns true if the value equals the default value for that key
 */
export function isDefaultValue(key: string, value: unknown): boolean {
  if (key in DEFAULT_FILTER_VALUES) {
    return DEFAULT_FILTER_VALUES[key as DefaultFilterKey] === value;
  }
  return false;
}

/**
 * Checks if any filters are active (non-default values are set)
 * @param filters - The current filter parameters
 * @param searchValue - Optional search string
 * @returns true if any non-default filters are active or search has a value
 */
export function hasActiveFilters(
  filters: UniversityFilterParams,
  searchValue?: string
): boolean {
  // Check search value first
  if (searchValue && searchValue.trim()) {
    return true;
  }

  // Check each filter against its default value
  return Object.entries(filters).some(([key, value]) => {
    // Skip undefined, null, empty string, and pagination params
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      key === "skip" ||
      key === "limit" ||
      key === "userId"
    ) {
      return false;
    }

    // Check if value differs from default
    return !isDefaultValue(key, value);
  });
}

/**
 * Creates a clean object of only non-default filter values
 * Useful for generating clean URL parameters
 * @param filters - The filter parameters to clean
 * @returns Object containing only non-default filter values
 */
export function getNonDefaultFilters(
  filters: UniversityFilterParams
): Partial<UniversityFilterParams> {
  const result: Partial<UniversityFilterParams> = {};

  Object.entries(filters).forEach(([key, value]) => {
    // Skip undefined, null, empty, pagination params, and default values
    if (
      value !== undefined &&
      value !== null &&
      value !== "" &&
      key !== "limit" &&
      key !== "userId" &&
      !isDefaultValue(key, value)
    ) {
      result[key as keyof UniversityFilterParams] = value;
    }
  });

  return result;
}
