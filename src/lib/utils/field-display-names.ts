/**
 * Program level to display name mapping
 */
export const LEVEL_DISPLAY_MAPPING: Record<number, string> = {
  1: "Undergraduate Certificate or Diploma",
  2: "Associate's Degree",
  3: "Bachelor's Degree",
  4: "Post-baccalaureate Certificate",
  5: "Master's Degree",
  6: "Doctoral Degree",
  7: "First Professional Degree",
  8: "Graduate/Professional Certificate",
};

/**
 * Map database field names to human-readable display names
 */
export const FIELD_DISPLAY_NAMES: Record<string, string> = {
  // University fields
  name: "Name",
  website: "Website",
  contactPhone: "Phone Number",
  contactEmail: "Contact Email",
  logoUrl: "Logo URL",
  bannerImageUrl: "Banner Image URL",
  city: "City",
  state: "State",
  region: "Region",
  division: "Division",
  address: "Address",
  latitude: "Latitude",
  longitude: "Longitude",
  ownership: "Ownership Type",
  commonAppUrl: "Common App URL",
  institutionUrl: "Institution URL",
  admissionRate: "Admission Rate",
  graduationRate: "Graduation Rate",
  earlyActionDeadline: "Early Action Deadline",
  regularDeadline: "Regular Deadline",
  transferDeadline: "Transfer Deadline",
  satOptional: "SAT Optional",
  satMin: "SAT Minimum",
  satAvg: "SAT Average",
  satPerc25: "SAT 25th Percentile",
  satPerc50: "SAT 50th Percentile",
  satPerc75: "SAT 75th Percentile",
  actMin: "ACT Minimum",
  actAvg: "ACT Average",
  actPerc25: "ACT 25th Percentile",
  actPerc50: "ACT 50th Percentile",
  actPerc75: "ACT 75th Percentile",
  cgpaMin: "CGPA Minimum",
  cgpaAvg: "CGPA Average",
  cgpaPerc25: "CGPA 25th Percentile",
  cgpaPerc50: "CGPA 50th Percentile",
  cgpaPerc75: "CGPA 75th Percentile",
  campusSetting: "Campus Setting",
  schoolSize: "School Size",
  universityGroup: "University Group",
  isRigor: "Rigor Status",
  status: "Status",

  // Program fields
  title: "Title",
  level: "Level",
  duration: "Duration",
  credits: "Credits",
  cipCode: "CIP Code",
  pricingType: "Pricing Type",
  flatFeeInState: "Flat Fee In-State",
  flatFeeOutOfState: "Flat Fee Out-of-State",

  // Athletics fields
  gender: "Gender",
  division: "Division",
  athletics: "Athletics",

  // Extracurricular fields
  extracurriculars: "Extracurriculars",

  // Pricing fields
  designation: "Designation",
  costPerCreditInState: "Cost Per Credit In-State",
  costPerCreditOutOfState: "Cost Per Credit Out-of-State",
  flatFeeInState: "Flat Fee In-State",
  flatFeeOutOfState: "Flat Fee Out-of-State",
};

/**
 * Get human-readable display name for a field
 */
export function getFieldDisplayName(fieldName: string): string {
  return (
    FIELD_DISPLAY_NAMES[fieldName] ||
    fieldName
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (str) => str.toUpperCase())
      .trim()
  );
}

/**
 * Get human-readable display name for a program level
 */
export function getLevelDisplayName(level: number): string {
  return LEVEL_DISPLAY_MAPPING[level] || `Level ${level}`;
}

/**
 * Get section name for a group of fields
 */
export function getSectionName(
  fields: string[]
): { section: string; fields: string[] } {
  const sections: Record<string, string[]> = {
    "Contact Information": [
      "contactPhone",
      "contactEmail",
      "logoUrl",
      "bannerImageUrl",
    ],
    Location: ["city", "state", "region", "division", "address"],
    Academics: [
      "ownership",
      "commonAppUrl",
      "institutionUrl",
      "admissionRate",
      "graduationRate",
      "campusSetting",
      "schoolSize",
    ],
    Deadlines: [
      "earlyActionDeadline",
      "regularDeadline",
      "transferDeadline",
    ],
    "SAT Scores": [
      "satOptional",
      "satMin",
      "satAvg",
      "satPerc25",
      "satPerc50",
      "satPerc75",
    ],
    "ACT Scores": [
      "actMin",
      "actAvg",
      "actPerc25",
      "actPerc50",
      "actPerc75",
    ],
    "CGPA Scores": [
      "cgpaMin",
      "cgpaAvg",
      "cgpaPerc25",
      "cgpaPerc50",
      "cgpaPerc75",
    ],
  };

  // Find the first section that contains any of the fields
  for (const [section, sectionFields] of Object.entries(sections)) {
    if (fields.some((field) => sectionFields.includes(field))) {
      return { section, fields };
    }
  }

  // Default to "General" if no section matches
  return { section: "General", fields };
}

