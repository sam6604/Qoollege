/**
 * Shared helper functions for university comparison modals
 */

/**
 * Safe accessor function with type safety and error handling
 */
export function safeGet<T>(accessor: () => T, fallback: T): T {
  try {
    const value = accessor();
    return value !== undefined && value !== null ? value : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Check if a test score object has valid data
 */
export function hasValidScoreData(
  perc25: number | string | null | undefined,
  perc50: number | string | null | undefined,
  perc75: number | string | null | undefined
): boolean {
  const isValid = (val: number | string | null | undefined) => {
    if (val === null || val === undefined) return false;
    const numVal = typeof val === "string" ? parseFloat(val) : val;
    return !isNaN(numVal) && numVal !== 0;
  };

  return isValid(perc25) || isValid(perc50) || isValid(perc75);
}

/**
 * Check if SAT scores are valid
 */
export function hasValidSAT(
  SAT: {
    perc25?: number | string | null;
    perc50?: number | string | null;
    perc75?: number | string | null;
    min?: number | null;
    avg?: number | null;
  } | null
): boolean {
  if (!SAT) return false;

  const isValidValue = (val: number | string | null | undefined) => {
    if (val === null || val === undefined) return false;
    const numVal = typeof val === "string" ? parseFloat(val) : val;
    return !isNaN(numVal) && numVal !== 0;
  };

  return (
    isValidValue(SAT.perc25) ||
    isValidValue(SAT.perc50) ||
    isValidValue(SAT.perc75) ||
    isValidValue(SAT.min) ||
    isValidValue(SAT.avg)
  );
}

/**
 * Check if ACT scores are valid
 */
export function hasValidACT(
  ACT: {
    perc25?: number | string | null;
    perc50?: number | string | null;
    perc75?: number | string | null;
    min?: number | null;
    avg?: number | null;
  } | null
): boolean {
  if (!ACT) return false;

  const isValidValue = (val: number | string | null | undefined) => {
    if (val === null || val === undefined) return false;
    const numVal = typeof val === "string" ? parseFloat(val) : val;
    return !isNaN(numVal) && numVal !== 0;
  };

  return (
    isValidValue(ACT.perc25) ||
    isValidValue(ACT.perc50) ||
    isValidValue(ACT.perc75) ||
    isValidValue(ACT.min) ||
    isValidValue(ACT.avg)
  );
}

/**
 * Check if CGPA scores are valid
 */
export function hasValidCGPA(
  CGPA: {
    perc25?: number | string | null;
    perc50?: number | string | null;
    perc75?: number | string | null;
    min?: number | null;
    avg?: number | null;
  } | null
): boolean {
  if (!CGPA) return false;

  const isValidValue = (val: number | string | null | undefined) => {
    if (val === null || val === undefined) return false;
    const numVal = typeof val === "string" ? parseFloat(val) : val;
    return !isNaN(numVal) && numVal !== 0;
  };

  return (
    isValidValue(CGPA.perc25) ||
    isValidValue(CGPA.perc50) ||
    isValidValue(CGPA.perc75) ||
    isValidValue(CGPA.min) ||
    isValidValue(CGPA.avg)
  );
}

/**
 * Check if deadline information is available
 */
export function hasValidDeadline(
  deadline: {
    early_action?: string | null;
    regular?: string | null;
    transfer?: string | null;
  } | null
): boolean {
  if (!deadline) return false;

  return (
    (deadline.early_action != null && deadline.early_action !== "") ||
    (deadline.regular != null && deadline.regular !== "") ||
    (deadline.transfer != null && deadline.transfer !== "")
  );
}

/**
 * Check if application methods are available
 */
export function hasValidApplicationMethods(
  methods: {
    common_app_url?: string | null;
    institution_url?: string | null;
  } | null
): boolean {
  if (!methods) return false;

  return (
    (methods.common_app_url != null && methods.common_app_url !== "") ||
    (methods.institution_url != null && methods.institution_url !== "")
  );
}

/**
 * Get match color based on score percentage
 */
export function getMatchColor(percentage: number): string {
  if (percentage >= 90) return "bg-[hsl(var(--success))]";
  if (percentage >= 75) return "bg-primary";
  return "bg-amber-500";
}

/**
 * Get border color for match percentage
 */
export function getMatchBorderColor(percentage: number): string {
  if (percentage >= 90) return "#10b981"; // green-500
  if (percentage >= 75) return "#3b82f6"; // blue-500
  return "#f59e0b"; // amber-500
}

/**
 * Format CGPA for recommendations (handles scaled values)
 */
export function formatRecommendationCGPA(
  min: number | null,
  avg: number | null,
  perc50: number | null,
  perc75: number | null,
  formatFn: (
    min: number | null,
    avg: number | null,
    perc50: number | null,
    perc75: number | null
  ) => string
): string {
  // Check if values are scaled (> 10 suggests scaled values)
  const isScaled = (val: number | null) => val !== null && val > 10;

  // Convert scaled values to 4.0 scale if needed
  const convertValue = (val: number | null) => {
    if (val === null || val === undefined) return null;
    if (val === 0) return null;
    if (isScaled(val)) {
      // Convert from scaled value (assuming 800 scale max) to 4.0 scale
      return Math.min(val / 200, 4.0);
    }
    return val;
  };

  const convertedMin = convertValue(min);
  const convertedAvg = convertValue(avg);
  const convertedPerc50 = convertValue(perc50);
  const convertedPerc75 = convertValue(perc75);

  return formatFn(convertedMin, convertedAvg, convertedPerc50, convertedPerc75);
}
