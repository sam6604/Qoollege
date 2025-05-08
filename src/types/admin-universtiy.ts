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
  weighted_CGPA: TestScores;
}

// Program cost per credit
export interface CostPerCredit {
  in_state: number | null;
  out_of_state: number | null;
}

// Academic program
export interface Program {
  id: string | null;
  title: string;
  designation: string;
  level: number;
  duration: string | null;
  credits: number | null;
  cost_per_credit: CostPerCredit;
  field: string;
}

// Athletic program
export interface Athletic {
  id: string;
  title: string;
  gender: string;
  division: string;
  div_num: number;
}

// Extracurricular activity
export interface Extracurricular {
  id: string;
  title: string;
  type: string;
}

export interface University {
  id: string;
  version: string;

  s_card_id: number;
  name: string;
  description: string;
  website: string;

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
  tuition_in_state: number;
  tuition_out_of_state: number;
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
  sat_max: number | null;
  sat_avg: number | null;
  sat_perc25: number | null;
  sat_perc50: number | null;
  sat_perc75: number | null;

  // ACT
  act_min: number | null;
  act_max: number | null;
  act_avg: number | null;
  act_perc25: number | null;
  act_perc50: number | null;
  act_perc75: number | null;

  // CGPA
  cgpa_min: number | null;
  cgpa_max: number | null;
  cgpa_avg: number | null;
  cgpa_perc25: number | null;
  cgpa_perc50: number | null;
  cgpa_perc75: number | null;

  // Weighted CGPA
  weighted_CGPA_min: number | null;
  weighted_CGPA_max: number | null;
  weighted_CGPA_avg: number | null;
  weighted_CGPA_perc25: number | null;
  weighted_CGPA_perc50: number | null;
  weighted_CGPA_perc75: number | null;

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

interface WeightedCGPA {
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
  weighted_CGPA?: WeightedCGPA | null;
}

export interface UniversityResponse {
  id: string;
  version?: string | null;
  unid?: string | null;
  s_card_id?: number | null;
  status?: string | null;
  name?: string | null;
  description?: string | null;
  website?: string | null;
  contact?: Contact | null;
  media?: Media | null;
  location?: Location | null;
  academics?: Academics | null;
  admissions?: Admissions | null;
  programs?: Program[] | null;
  athletics?: Athletic[] | null;
  extracurriculars?: Extracurricular[] | null;
}

export interface UniversityFieldSource {
  university_id: string;
  field: string;
  id: string;
  source: string[];
};