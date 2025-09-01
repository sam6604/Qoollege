/**
 * University data formatting utilities
 * Provides consistent formatting for scores, ranges, and other university metrics
 */

/**
 * Format currency values
 */
export const formatCurrency = (amount: number | undefined | null): string => {
  if (amount === undefined || amount === null) return "Not available";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
};

/**
 * Format percentage values
 */
export const formatPercentage = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return "0%";

  // Clamp value to a maximum of 1
  const clampedValue = Math.min(Math.max(value, 0), 1);

  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(clampedValue);
};

/**
 * Format school size with compact notation for large numbers
 */
export const formatSchoolSize = (size: number | undefined | null): string => {
  if (size === undefined || size === null) return "N/A";
  
  if (size >= 1000) {
    return new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(size);
  }
  
  return new Intl.NumberFormat("en-US").format(size);
};

/**
 * Format SAT/ACT score ranges intelligently
 */
export const formatScoreRange = (
  min: number | null, 
  avg: number | null, 
  perc50: number | null, 
  perc75: number | null
): string => {
  // If no minimum score, show N/A
  if (!min || min < 1) {
    return "N/A";
  }
  
  // Handle obviously invalid placeholder data
  if (min === 400) {
    return "N/A";
  }
  
  // Determine the best "max" value to use for range
  let maxValue = null;
  
  // Prefer 75th percentile, then 50th percentile, then average
  if (perc75 && perc75 > min && perc75 !== 400) {
    maxValue = perc75;
  } else if (perc50 && perc50 > min && perc50 !== 400) {
    maxValue = perc50;
  } else if (avg && avg > min && avg !== 400) {
    maxValue = avg;
  }
  
  // If we have a valid range, show it
  if (maxValue && maxValue !== min) {
    return `${min}-${maxValue}`;
  }
  
  // Otherwise, just show minimum with "+" indicator
  return `${min}+`;
};

/**
 * Format CGPA/GPA ranges with decimal precision
 */
export const formatCGPARange = (
  min: number | null, 
  avg: number | null, 
  perc50: number | null, 
  perc75: number | null
): string => {
  // If no minimum CGPA, show N/A
  if (min === null || min === undefined || min < 0.1) {
    return "N/A";
  }
  
  // Format CGPA to 1 decimal place
  const formatGPA = (value: number) => value.toFixed(1);
  
  // Determine the best "max" value to use for range
  let maxValue = null;
  
  // Prefer 75th percentile, then 50th percentile, then average
  if (perc75 !== null && perc75 > min && perc75 <= 4.0) {
    maxValue = perc75;
  } else if (perc50 !== null && perc50 > min && perc50 <= 4.0) {
    maxValue = perc50;
  } else if (avg !== null && avg > min && avg <= 4.0) {
    maxValue = avg;
  }
  
  // If we have a valid range, show it
  if (maxValue !== null && Math.abs(maxValue - min) > 0.01) {
    return `${formatGPA(min)}-${formatGPA(maxValue)}`;
  }
  
  // Otherwise, just show minimum with "+" indicator
  return `${formatGPA(min)}+`;
};

/**
 * Safe value accessor with fallback
 */
export const safeGet = <T,>(accessor: () => T, fallback: T): T => {
  try {
    const value = accessor();
    return value !== undefined && value !== null ? value : fallback;
  } catch (e) {
    return fallback;
  }
};

/**
 * Format score value with fallback
 */
export const formatScore = (score: number | string | null | undefined): string => {
  if (score === null || score === undefined || score === "" || score === 0) {
    return "N/A";
  }
  
  if (typeof score === "string") {
    const parsed = parseFloat(score);
    if (isNaN(parsed)) return "N/A";
    return parsed.toString();
  }
  
  return score.toString();
};

/**
 * Format GPA score with proper decimal formatting
 */
export const formatGPAScore = (score: number | string | null | undefined): string => {
  if (score === null || score === undefined || score === "" || score === 0) {
    return "N/A";
  }
  
  if (typeof score === "string") {
    const parsed = parseFloat(score);
    if (isNaN(parsed)) return "N/A";
    return parsed.toFixed(2);
  }
  
  return score.toFixed(2);
};

/**
 * Check if score data is valid for display
 */
export const hasValidScoreData = (
  perc25: number | string | null | undefined,
  perc50: number | string | null | undefined,
  perc75: number | string | null | undefined
): boolean => {
  return (
    (perc25 !== null && perc25 !== undefined && perc25 !== 0 && perc25 !== "") ||
    (perc50 !== null && perc50 !== undefined && perc50 !== 0 && perc50 !== "") ||
    (perc75 !== null && perc75 !== undefined && perc75 !== 0 && perc75 !== "")
  );
};