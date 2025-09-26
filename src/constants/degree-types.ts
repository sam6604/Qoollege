export const DEGREE_TYPES = [
  {
    display: "Undergraduate Certificate or Diploma",
    apiValue: "UNDERGRADUATE_CERTIFICATE",
  },
  {
    display: "Associate's Degree",
    apiValue: "ASSOCIATES",
  },
  {
    display: "Bachelor's Degree",
    apiValue: "BACHELORS",
  },
  {
    display: "Post-baccalaureate Certificate",
    apiValue: "POST_BACCALAUREATE_CERTIFICATE",
  },
  {
    display: "Master's Degree",
    apiValue: "MASTERS",
  },
  {
    display: "Doctoral Degree",
    apiValue: "DOCTORAL",
  },
  {
    display: "First Professional Degree",
    apiValue: "FIRST_PROFESSIONAL",
  },
  {
    display: "Graduate/Professional Certificate",
    apiValue: "GRADUATE_PROFESSIONAL_CERTIFICATE",
  },
] as const;

// Helper functions to convert between display and API values
export const getApiValue = (displayName: string) => {
  const degree = DEGREE_TYPES.find((d) => d.display === displayName);
  return degree?.apiValue || displayName;
};

export const getDisplayName = (apiValue: string) => {
  const degree = DEGREE_TYPES.find((d) => d.apiValue === apiValue);
  return degree?.display || apiValue;
};

// Extract API values as enum-like type
export type DegreeTypeApiValue = typeof DEGREE_TYPES[number]['apiValue'];