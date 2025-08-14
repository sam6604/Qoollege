import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface UniversityFilters {
  search: string;
  actRange: { min: number; max: number };
  admissionRate: { min: number; max: number };
  satRange: { min: number; max: number };
  studentPopulation: { min: number; max: number };
  graduationRate: { min: number; max: number };
  annualCost: { min: number; max: number };
  schoolTypes: string[];
}

export const defaultFilters: UniversityFilters = {
  search: "",
  actRange: { min: 0, max: 36 },
  admissionRate: { min: 0, max: 1 },
  satRange: { min: 0, max: 1600 },
  studentPopulation: { min: 0, max: 100000 },
  graduationRate: { min: 0, max: 1 },
  annualCost: { min: 0, max: 100000 },
  schoolTypes: [],
};

export function parseFiltersFromSearchParams(searchParams: {
  [key: string]: string | string[] | undefined;
}): {
  filters: UniversityFilters;
  skip: number;
  limit: number;
} {
  // Initialize with default filters
  const filters: UniversityFilters = { ...defaultFilters };

  // Convert searchParams to a regular object if needed
  const params = { ...searchParams };

  // Parse search query
  if (params.search && typeof params.search === "string") {
    filters.search = params.search;
  }

  // Parse ACT range
  if (params.min_act && typeof params.min_act === "string") {
    filters.actRange.min = Number.parseInt(params.min_act, 10) || 0;
  }
  if (params.max_act && typeof params.max_act === "string") {
    filters.actRange.max = Number.parseInt(params.max_act, 10) || 36;
  }

  // Parse admission rate
  if (params.min_admission && typeof params.min_admission === "string") {
    filters.admissionRate.min = Number.parseFloat(params.min_admission) || 0;
  }
  if (params.max_admission && typeof params.max_admission === "string") {
    filters.admissionRate.max = Number.parseFloat(params.max_admission) || 1;
  }

  // Parse SAT range
  if (params.min_sat && typeof params.min_sat === "string") {
    filters.satRange.min = Number.parseInt(params.min_sat, 10) || 0;
  }
  if (params.max_sat && typeof params.max_sat === "string") {
    filters.satRange.max = Number.parseInt(params.max_sat, 10) || 1600;
  }

  // Parse student population
  if (params.min_population && typeof params.min_population === "string") {
    filters.studentPopulation.min =
      Number.parseInt(params.min_population, 10) || 0;
  }
  if (params.max_population && typeof params.max_population === "string") {
    filters.studentPopulation.max =
      Number.parseInt(params.max_population, 10) || 100000;
  }

  // Parse graduation rate
  if (params.min_graduation && typeof params.min_graduation === "string") {
    filters.graduationRate.min = Number.parseFloat(params.min_graduation) || 0;
  }
  if (params.max_graduation && typeof params.max_graduation === "string") {
    filters.graduationRate.max = Number.parseFloat(params.max_graduation) || 1;
  }

  // Parse annual cost
  if (params.min_cost && typeof params.min_cost === "string") {
    filters.annualCost.min = Number.parseInt(params.min_cost, 10) || 0;
  }
  if (params.max_cost && typeof params.max_cost === "string") {
    filters.annualCost.max = Number.parseInt(params.max_cost, 10) || 100000;
  }

  // Parse school types
  if (params.school_types) {
    const types = Array.isArray(params.school_types)
      ? params.school_types
      : [params.school_types];
    filters.schoolTypes = types;
  }

  // Parse pagination parameters
  const page =
    typeof params.page === "string" ? Number.parseInt(params.page, 10) : 1;
  const pageSize =
    typeof params.pageSize === "string"
      ? Number.parseInt(params.pageSize, 10)
      : 10;
  const skip = (page - 1) * pageSize;

  return {
    filters,
    skip,
    limit: pageSize,
  };
}

export function buildFilterQueryString(
  filters: UniversityFilters,
  page = 1,
  pageSize = 10
): string {
  const params = new URLSearchParams();

  // Add search query if provided
  if (filters.search) {
    params.set("search", filters.search);
  }

  // Add ACT range if modified from default
  if (filters.actRange.min > 0) {
    params.set("min_act", filters.actRange.min.toString());
  }
  if (filters.actRange.max < 36) {
    params.set("max_act", filters.actRange.max.toString());
  }

  // Add admission rate if modified from default
  if (filters.admissionRate.min > 0) {
    params.set("min_admission", filters.admissionRate.min.toString());
  }
  if (filters.admissionRate.max < 1) {
    params.set("max_admission", filters.admissionRate.max.toString());
  }

  // Add SAT range if modified from default
  if (filters.satRange.min > 0) {
    params.set("min_sat", filters.satRange.min.toString());
  }
  if (filters.satRange.max < 1600) {
    params.set("max_sat", filters.satRange.max.toString());
  }

  // Add student population if modified from default
  if (filters.studentPopulation.min > 0) {
    params.set("min_population", filters.studentPopulation.min.toString());
  }
  if (filters.studentPopulation.max < 100000) {
    params.set("max_population", filters.studentPopulation.max.toString());
  }

  // Add graduation rate if modified from default
  if (filters.graduationRate.min > 0) {
    params.set("min_graduation", filters.graduationRate.min.toString());
  }
  if (filters.graduationRate.max < 1) {
    params.set("max_graduation", filters.graduationRate.max.toString());
  }

  // Add annual cost if modified from default
  if (filters.annualCost.min > 0) {
    params.set("min_cost", filters.annualCost.min.toString());
  }
  if (filters.annualCost.max < 100000) {
    params.set("max_cost", filters.annualCost.max.toString());
  }

  // Add school types if any selected
  if (filters.schoolTypes.length > 0) {
    filters.schoolTypes.forEach((type) => {
      params.append("school_types", type);
    });
  }

  // Add pagination parameters
  params.set("page", page.toString());
  params.set("pageSize", pageSize.toString());

  return params.toString();
}

export const ensureUrlProtocol = (url?: string): string | null => {
  if (!url || typeof url !== "string") return null;

  // Reject URLs that don't start with http(s):// or www.
  if (!/^(https?:\/\/|www\.)/i.test(url.trim())) return null;

  // Add protocol if it's missing
  if (!/^https?:\/\//i.test(url)) {
    return `https://${url}`;
  }

  return url;
};

/**
 * Converts a backend timestamp to a proper Date object, assuming the backend timestamp is in UTC.
 * This handles the case where backend timestamps don't include timezone information.
 *
 * @param timestamp - The timestamp string from the backend (e.g., "2025-08-13T10:52:35.349486")
 * @returns A Date object representing the timestamp in UTC, which will display in user's local timezone
 */
export function parseBackendTimestamp(timestamp: string): Date {
  // If the timestamp already has timezone info (ends with 'Z' or has offset), use it as-is
  if (
    timestamp.endsWith("Z") ||
    timestamp.includes("+") ||
    timestamp.match(/-\d{2}:\d{2}$/)
  ) {
    return new Date(timestamp);
  }

  // Otherwise, assume it's UTC and append 'Z' to make it explicit
  return new Date(timestamp + "Z");
}
