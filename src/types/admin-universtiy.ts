import { z } from "zod";
import type { PricingType } from "@/types/pricing";

export interface AcademicInfo {
  ownership: string;
  tuition: {
    in_state: number;
    out_of_state: number;
  };
  admission_rate: number | null;
  graduation_rate: number | null;
}

// Test score ranges
export interface TestScores {
  min: number | null;
  max: number | null;
  avg: number | null;
  perc25: number | null;
  perc50: number | null;
  perc75: number | null;
}

// Admissions information
export interface AdmissionsInfo {
  optional: boolean;
  SAT: TestScores;
  ACT: TestScores;
  CGPA: TestScores;
}

// Program cost per credit
export interface CostPerCredit {
  in_state: number | null;
  out_of_state: number | null;
}

// Academic program - Make cost_per_credit optional since it's not in API response
export interface Program {
  id: string | null;
  title: string;
  level: number;
  duration: string | null;
  credits: number | null;
  cip_code: number | null;
  pricing_type?: PricingType;
  flat_fee_in_state?: number | null;
  flat_fee_out_of_state?: number | null;
  is_estimated?: boolean;
  // Make optional since not present in API response but used in UI
  cost_per_credit?: {
    in_state: number;
    out_of_state: number;
  };
}

// Empty program structure used for form inputs
export interface EmptyProgram {
  title: string;
  level: number;
  duration: string | null;
  designation: string; // Added designation field
  credits: number | null;
  cip_code: number | null; // Optional field for CIP code
  pricing_type: PricingType;
  flat_fee_in_state: number | null;
  flat_fee_out_of_state: number | null;
  is_estimated?: boolean;
  cost_per_credit: {
    in_state: number;
    out_of_state: number;
  };
}

// Athletic program
export interface Athletic {
  id: string;
  title: string;
  gender: string;
  division: string;
  // div_num: number;
}

// Extracurricular activity
export interface Extracurricular {
  id: string;
  title: string;
}

export interface University {
  id: string;
  slug: string;
  version: string;
  unid?: string; // Add unid field that exists in API response
  s_card_id: number;
  name: string;
  // description: string;
  website: string;
  campus_setting: string | null;
  school_size: string | null;
  university_group: string | null;

  // Media
  logo_url: string | null;
  banner_image_url: string | null;

  // Contact
  contact_phone: string | null;
  contact_email: string | null;

  // Location
  city: string;
  state: string;
  region: string;
  division: string;
  address: string;
  latitude: number;
  longitude: number;

  // Academics
  ownership: string;
  // tuition_in_state: number;
  // tuition_out_of_state: number;
  cost_per_credit_in_state: number | null; //frontend for cost per credit
  cost_per_credit_out_of_state: number | null;
  common_app_url: string;
  institution_url: string;
  admission_rate: number | null;
  graduation_rate: number | null;

  // Deadlines
  early_action_deadline: string | null;
  regular_deadline: string | null;
  transfer_deadline: string | null;

  // SAT
  sat_optional: boolean;
  sat_min: number | null;
  // sat_max: number | null;
  sat_avg: number | null;
  sat_perc25: number | null;
  sat_perc50: number | null;
  sat_perc75: number | null;

  // ACT
  act_min: number | null;
  // act_max: number | null;
  act_avg: number | null;
  act_perc25: number | null;
  act_perc50: number | null;
  act_perc75: number | null;

  // CGPA
  cgpa_min: number | null;
  // cgpa_max: number | null;
  cgpa_avg: number | null;
  cgpa_perc25: number | null;
  cgpa_perc50: number | null;
  cgpa_perc75: number | null;
  is_rigor: boolean;

  // Tags
  public_tags: string[] | null;
  internal_tags: string[] | null;

  // academics: Academics[];

  // Programs
  programs: Program[];

  // Athletics
  athletics: Athletic[];

  // Extracurriculars
  extracurriculars: Extracurricular[];

  // Status
  status?: string;
}

// Collection of colleges
export interface UniversityData {
  universities: University[];
}

// Search filters for colleges
export interface CollegeFilters {
  name?: string;
  state?: string;
  region?: string;
  ownership?: string;
  tuitionMax?: number;
  programField?: string;
  athleticDivision?: string;
  hasExtracurriculars?: boolean;
}

// College comparison result
export interface UniversityComparison {
  universities: University[];
  similarities: string[];
  differences: {
    category: string;
    details: {
      [collegeId: number]: any;
    };
  }[];
}

interface Contact {
  phone?: string | null;
  email?: string | null;
}

interface Media {
  logo_url?: string | null;
  banner_image_url?: string | null;
}

interface Location {
  city?: string | null;
  state?: string | null;
  region?: string | null;
  division?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

interface Tuition {
  in_state?: number | null;
  out_of_state?: number | null;
}

interface ApplicationMethods {
  common_app_url?: string | null;
  institution_url?: string | null;
}

interface Deadline {
  early_action?: string | null;
  regular?: string | null;
  transfer?: string | null;
}

interface Academics {
  ownership?: string | null;
  tuition?: Tuition | null;
  application_methods?: ApplicationMethods | null;
  deadline?: Deadline | null;
  admission_rate?: number | null;
  graduation_rate?: number | null;
  cost_per_credit?: CostPerCredit | null;
}

interface SAT {
  min?: number | null;
  max?: number | null;
  avg?: number | null;
  perc25?: number | null;
  perc50?: number | null;
  perc75?: number | null;
}

interface ACT {
  min?: number | null;
  max?: number | null;
  avg?: number | null;
  perc25?: number | null;
  perc50?: number | null;
  perc75?: number | null;
}

interface CGPA {
  min?: number | null;
  max?: number | null;
  avg?: number | null;
  perc25?: number | null;
  perc50?: number | null;
  perc75?: number | null;
}

interface Admissions {
  optional?: boolean | null;
  SAT?: SAT | null;
  ACT?: ACT | null;
  CGPA?: CGPA | null;
}

export interface UniversityResponse {
  id: string;
  version?: string | null;
  unid?: string | null;
  s_card_id?: number | null;
  status?: string | null;
  university_group: string | null;
  campus_setting?: string | null;
  school_size?: number | null;
  name?: string | null;
  description?: string | null;
  website?: string | null;
  cost_per_credit_in_state?: number | null;
  cost_per_credit_out_of_state?: number | null;
  contact?: Contact | null;
  media?: Media | null;
  location?: Location | null;
  academics?: Academics | null;
  admissions?: Admissions | null;
  programs?: Program[] | null;
  athletics?: Athletic[] | null;
  extracurriculars?: Extracurricular[] | null;
  is_rigor?: boolean;
}

export interface UniversityExtraData {
  id: string;
  university_id: string;
  key: string;
  value: string;
  created_at: string;
  updated_at?: string | null;
}

export interface UniversityFieldSource {
  university_id: string;
  field: string;
  id: string;
  source: string[];
}

export interface CPCPricingRules {
  id: string;
  university_id: string;
  designation: null;
  cost_per_credit_in_state: number | null;
  cost_per_credit_out_of_state: number | null;
}

export interface PricingOverride {
  id: string;
  university_id: string;
  designation: string;
  cost_per_credit_in_state: number | null;
  cost_per_credit_out_of_state: number | null;
}

export interface UniversityStatesResponse {
  state: string;
  abb: string;
  published: number;
  ready: number;
}

export const UniversityDetailsSchema = z.object({
  name: z
    .string()
    .min(1, "University name is required")
    .max(100, "University name must be less than 100 characters")
    .regex(
      /^[a-zA-Z0-9\s\-&.,()]+$/,
      "University name can only contain letters, numbers, spaces, and basic punctuation"
    ),

  website: z
    .string()
    .url("Invalid website URL")
    .max(200, "Website URL must be less than 200 characters")
    .optional()
    .nullable(),

  contact_email: z.union([
    z.literal(""),
    z.string().email("Invalid email format"),
  ]),
  // .regex(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, "Invalid email format"),

  contact_phone: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    // .regex(/^\(\d{3}\) \d{3}-\d{4}$/, "Contact phone number must be in format (123) 456-7890")
    .optional()
    .nullable(),
});

export const CostPerCreditSchema = z.object({
  in_state: z
    .number()
    .min(100, "In-state cost per credit must be at least 100")
    .max(10000, "In-state cost per credit must be less than 10000")
    .nullable()
    .refine((val) => val === null || (val >= 100 && val <= 10000), {
      message: "In-state cost must be between 100 and 10000 or null",
    }),
  out_of_state: z
    .number()
    .min(100, "Out-of-state cost per credit must be at least 100")
    .max(10000, "Out-of-state cost per credit must be less than 10000")
    .nullable()
    .refine((val) => val === null || (val >= 100 && val <= 10000), {
      message: "Out-of-state cost must be between 100 and 10000 or null",
    }),
});

export const AdmissionAndGraduationRatesSchema = z.object({
  admission_rate: z
    .number()
    .min(0, "Admission rate must be at least 0%")
    .max(100, "Admission rate cannot exceed 100%")
    .nullable(),

  graduation_rate: z
    .number()
    .min(0, "Graduation rate must be at least 0%")
    .max(100, "Graduation rate cannot exceed 100%")
    .nullable(),
});

export const satScoresSchema = z
  .object({
    min: z
      .number()
      .min(400, "Min SAT must be at least 400")
      .max(1600, "Max is 1600")
      .nullable(),
    max: z
      .number()
      .min(400, "Max SAT must be at least 400")
      .max(1600, "Max is 1600")
      .nullable(),
    avg: z
      .number()
      .min(400, "Avg SAT must be at least 400")
      .max(1600, "Max is 1600")
      .nullable(),
    perc25: z
      .number()
      .min(400, "25th percentile must be at least 400")
      .max(1600, "Max is 1600")
      .nullable(),
    perc50: z
      .number()
      .min(400, "50th percentile must be at least 400")
      .max(1600, "Max is 1600")
      .nullable(),
    perc75: z
      .number()
      .min(400, "75th percentile must be at least 400")
      .max(1600, "Max is 1600")
      .nullable(),
  })
  .refine(
    (data) => {
      // Example: min should not be greater than max
      if (data.min && data.max && data.min > data.max) return false;
      return true;
    },
    { message: "SAT min cannot be greater than max", path: ["min"] }
  );

export const actScoresSchema = z
  .object({
    min: z
      .number()
      .min(1, "Min ACT must be at least 1")
      .max(36, "Max is 36")
      .nullable(),
    max: z
      .number()
      .min(1, "Max ACT must be at least 1")
      .max(36, "Max is 36")
      .nullable(),
    avg: z
      .number()
      .min(1, "Avg ACT must be at least 1")
      .max(36, "Max is 36")
      .nullable(),
    perc25: z
      .number()
      .min(1, "25th percentile must be at least 1")
      .max(36, "Max is 36")
      .nullable(),
    perc50: z
      .number()
      .min(1, "50th percentile must be at least 1")
      .max(36, "Max is 36")
      .nullable(),
    perc75: z
      .number()
      .min(1, "75th percentile must be at least 1")
      .max(36, "Max is 36")
      .nullable(),
  })
  .refine(
    (data) => {
      if (data.min && data.max && data.min > data.max) return false;
      return true;
    },
    { message: "ACT min cannot be greater than max", path: ["min"] }
  );
