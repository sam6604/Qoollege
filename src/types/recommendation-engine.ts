/**
 * Recommendation Engine Types
 * TypeScript port of the Python recommendation engine types
 */

export interface AcademicProfile {
  gpa: number;
  sat_score?: number | null;
  act_score?: number | null;
  gpa_scale?: number;
}

export interface StudentPreferences {
  majors: string[];
  preferred_states?: string[];
  campus_size?: string | null;
  campus_setting?: string | null;
  course_rigor?: string | null;
  athletics?: Array<{
    sport: string;
    gender: string;
    div: number[];
  }>;
  extracurriculars?: string[];
  school_type?: string | null;
}

export interface RecommendationRequest {
  academic_profile: AcademicProfile;
  preferences: StudentPreferences;
  user_id: string;
  gender?: string | null;
}

export interface UniversitySearchCriteria {
  cip_pattern: string;
  campus_size_param: string;
  campus_size_numeric: number;
  campus_setting_param: string;
  course_rigor_param: boolean;
  course_rigor_enabled: boolean;
  preferred_states: string[];
  student_sat: number;
  student_act: number;
  student_gpa: number;
  athletics_list: string[];
  extracurriculars_list: string[];
  school_type_param: string;
  user_gender?: string | null;
}

export interface UniversityMatch {
  id: string;
  s_card_id: number;
  name: string;
  state: string;
  school_size: number;
  campus_setting: string;
  major_match: boolean;
  campus_size_match: boolean;
  campus_setting_match: boolean;
  location_match: boolean;
  course_rigor_match: boolean;
  sat_requirement_met: boolean;
  act_requirement_met: boolean;
  gpa_requirement_met: boolean;
  athletics_match: boolean;
  extracurricular_match: boolean;
  school_type_match: boolean;
  // Additional fields from database
  logo_url?: string;
  website?: string;
  ownership?: string;
  admission_rate?: number;
  graduation_rate?: number;
  sat_min?: number;
  sat_avg?: number;
  sat_perc25?: number;
  sat_perc50?: number;
  sat_perc75?: number;
  act_min?: number;
  act_avg?: number;
  act_perc25?: number;
  act_perc50?: number;
  act_perc75?: number;
  cgpa_min?: number;
  cgpa_avg?: number;
  cgpa_perc25?: number;
  cgpa_perc50?: number;
  cgpa_perc75?: number;
  early_action_deadline?: string;
  regular_deadline?: string;
  transfer_deadline?: string;
  common_app_url?: string;
  institution_url?: string;
}

export interface ScoredUniversity extends UniversityMatch {
  // Score components
  academic_score: number;
  preferences_score: number;
  activities_score: number;
  university_score: number;
  // Classification
  classification: string;
  zone?: string;
  // User's score for this university
  user_score: number;
  min_score?: number;
  max_score?: number;
  acceptance_rate?: number;
}

export interface EnrichedUniversity extends ScoredUniversity {
  programs: Array<{
    id: string;
    title: string;
    cip_code: number;
    level: number;
  }>;
  athletics: string[];
  extracurriculars: string[];
  // V2 Lite: Enhanced AI enrichment fields
  personalized_reasons?: string[];
  improvement_suggestions?: string;
  competitive_context?: string;
  fit_highlights?: string[];
  // Legacy fields (for backward compatibility)
  reason?: string[];
  suggest?: string[];
}

export interface RecommendationEngineResponse {
  status: "success" | "success_enriched" | "error" | "no_matches";
  recommendations: EnrichedUniversity[];
  error?: string;
  performance_metrics?: {
    total_time: number;
    university_search_time: number;
    scoring_time: number;
    batch_enrichment_time: number;
    ai_enrichment_time: number;
    persistence_time: number;
    universities_processed: number;
  };
}

export interface AIEnrichmentInput {
  university_data: Partial<EnrichedUniversity>;
}

export interface AIEnrichmentOutput {
  personalized_reasons: string[];
  improvement_suggestions: string;
  competitive_context: string;
  fit_highlights: string[];
}

export type RecommendationStatus =
  | "NEW"
  | "PROCESSING"
  | "COMPLETED"
  | "COMPLETED_WITH_ENRICHMENT"
  | "WARNING_ENRICHMENT_FAILED"
  | "WARNING_LIMITED_RESULTS"
  | "WARNING_INCOMPLETE_DATA"
  | "ERROR_EDUCATION_NOT_FOUND"
  | "ERROR_CGPA_NOT_FOUND"
  | "ERROR_MAJOR_NOT_FOUND"
  | "ERROR_PREFERENCES_INVALID"
  | "ERROR_TEST_SCORES_INVALID"
  | "ERROR_NO_MATCHING_UNIVERSITIES"
  | "ERROR_INVALID_RESPONSE_FORMAT"
  | "ERROR_DATABASE_CONNECTION"
  | "ERROR_EXTERNAL_API_FAILURE"
  | "ERROR_RECOMMENDATION_ENGINE"
  | "ERROR_SUBSCRIPTION_INACTIVE"
  | "ERROR_USER_NOT_AUTHORIZED"
  | "ERROR_RATE_LIMIT_EXCEEDED"
  | "ERROR_CONCURRENT_REQUEST"
  | "CANCELLED"
  | "EXPIRED"
  | "PENDING_RETRY";

export const RECOMMENDATION_STATUS = {
  NEW: "NEW" as const,
  PROCESSING: "PROCESSING" as const,
  COMPLETED: "COMPLETED" as const,
  COMPLETED_WITH_ENRICHMENT: "COMPLETED_WITH_ENRICHMENT" as const,
  ERROR_NO_MATCHING_UNIVERSITIES: "ERROR_NO_MATCHING_UNIVERSITIES" as const,
  ERROR_RECOMMENDATION_ENGINE: "ERROR_RECOMMENDATION_ENGINE" as const,
};
