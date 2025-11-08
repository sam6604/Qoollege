// Level to API designation mapping
export const LEVEL_API_MAPPING: Record<number, string> = {
  1: "UNDERGRADUATE_CERTIFICATE",
  2: "ASSOCIATES",
  3: "BACHELORS",
  4: "POST_BACCALAUREATE_CERTIFICATE",
  5: "MASTERS",
  6: "DOCTORAL",
  7: "FIRST_PROFESSIONAL",
  8: "GRADUATE_PROFESSIONAL_CERTIFICATE",
};

// Type for API designation values
export type DegreeTypeApiValue = typeof LEVEL_API_MAPPING[keyof typeof LEVEL_API_MAPPING];

// Level to human-readable designation mapping
export const LEVEL_DESIGNATION_MAPPING: Record<number, string> = {
  1: "Undergraduate Certificate or Diploma",
  2: "Associate's Degree",
  3: "Bachelor's Degree",
  4: "Post-baccalaureate Certificate",
  5: "Master's Degree",
  6: "Doctoral Degree",
  7: "First Professional Degree",
  8: "Graduate/Professional Certificate",
};

// Reverse mapping for designation to level
export const DESIGNATION_LEVEL_MAPPING: Record<string, number> = Object.entries(
  LEVEL_DESIGNATION_MAPPING
).reduce(
  (acc, [level, designation]) => {
    acc[designation] = Number(level);
    return acc;
  },
  {} as Record<string, number>
);

// Helper function to get display name from API designation
export const getDisplayName = (apiDesignation: string): string => {
  const level = Object.entries(LEVEL_API_MAPPING).find(
    ([_, value]) => value === apiDesignation
  )?.[0];
  return level ? LEVEL_DESIGNATION_MAPPING[Number(level)] : apiDesignation;
};

// Helper function to get API value from level
export const getApiValue = (levelOrDisplay: number | string): string => {
  // If it's a number, it's a level
  if (typeof levelOrDisplay === "number") {
    return LEVEL_API_MAPPING[levelOrDisplay] || "UNKNOWN";
  }
  
  // If it's a string, it's a display name - find the level first
  const level = DESIGNATION_LEVEL_MAPPING[levelOrDisplay];
  return level ? LEVEL_API_MAPPING[level] : "UNKNOWN";
};

// Array format for UI components (dropdowns, etc.)
export const DEGREE_TYPES = Object.entries(LEVEL_DESIGNATION_MAPPING).map(
  ([level, display]) => ({
    level: Number(level),
    display,
    apiValue: LEVEL_API_MAPPING[Number(level)],
  })
);
