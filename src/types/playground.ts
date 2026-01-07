// Playground API Types

export interface PlaygroundAcademicProfile {
  gpa?: number;
  sat_composite?: number;
  sat_math?: number;
  sat_verbal?: number;
  act_composite?: number;
  class_rank_percentile?: number;
}

export interface PlaygroundStudentPreferences {
  majors: string[];
  preferred_states: string[];
  school_size_preferences: string[];
  athletics_interests: string[];
  extracurricular_interests: string[];
}

export interface PlaygroundDatasetFilter {
  type: "state" | "group" | "wildcard";
  value: string;
}

export interface PlaygroundRequest {
  academic_profile: PlaygroundAcademicProfile;
  preferences: PlaygroundStudentPreferences;
  dataset_filter: PlaygroundDatasetFilter;
  max_universities?: number;
}

export interface MatchAnalysis {
  status: string;
  match_score: number;
  details: Record<string, any>;
  reasoning: string;
}

// Program data from backend
export interface ProgramData {
  id: string;
  title: string;
  cip_code?: string;
  level?: string;
  duration?: string;
  credits?: number;
  pricing_type?: string;
  flat_fee_in_state?: number;
  flat_fee_out_of_state?: number;
}

// Athletics data from backend
export interface AthleticsData {
  id: string;
  title: string;
  gender?: string;
  division?: string;
}

// Extracurriculars data from backend
export interface ExtracurricularsData {
  id: string;
  title: string;
}

// Comprehensive university data from backend
export interface UniversityData {
  // Basic university information
  id: string;
  slug: string;
  s_card_id?: string;
  name: string;
  version?: string;
  website?: string;

  // Location and basic details
  state?: string;
  city?: string;
  address?: string;
  region?: string;
  division?: string;
  latitude?: number;
  longitude?: number;

  // Classification and enrollment
  classification?: string;
  enrollment: number;
  school_size?: number | null;
  campus_setting?: string;
  ownership?: string;

  // Contact information
  contact_phone?: string;
  contact_email?: string;
  logo_url?: string;
  banner_image_url?: string;

  // Application URLs and deadlines
  common_app_url?: string;
  institution_url?: string;
  early_action_deadline?: string;
  regular_deadline?: string;
  transfer_deadline?: string;

  // Academic data - SAT
  sat_optional?: boolean | null;
  min_sat?: number | null;
  avg_sat?: number | null;
  sat_25th?: number | null;
  sat_50th?: number | null;
  sat_75th?: number | null;

  // Academic data - ACT
  min_act?: number | null;
  avg_act?: number | null;
  act_25th?: number | null;
  act_50th?: number | null;
  act_75th?: number | null;

  // Academic data - GPA
  min_gpa?: number | null;
  avg_gpa?: number | null;
  gpa_25th?: number | null;
  gpa_50th?: number | null;
  gpa_75th?: number | null;

  // Additional academic metrics
  admission_rate?: number | null;
  graduation_rate?: number | null;
  is_rigor?: boolean | null;

  // System fields
  status?: string;
  created_at?: string;
  updated_at?: string;

  // Comprehensive data from related tables
  programs: ProgramData[];
  athletics: AthleticsData[];
  extracurriculars: ExtracurricularsData[];
}

// Frontend-computed analysis (will be calculated on client side)
export interface UniversityAnalysis {
  id: string;
  name: string;
  basic_info: UniversityBasicInfo;
  recommendation_status: RecommendationStatus;
  detailed_match_analysis: Record<string, MatchAnalysis>;
  recommendation_reasoning: string;
  improvement_suggestions: string[];
}

export interface UniversityBasicInfo {
  state?: string;
  city?: string;
  classification?: string;
  enrollment: number;
  tuition_in_state: number;
  tuition_out_state: number;
  website?: string;
}

export interface RecommendationStatus {
  is_recommended: boolean;
  overall_match_score: number;
  recommendation_tier: string;
  primary_strengths: string[];
  primary_concerns: string[];
}

export interface PlaygroundSummary {
  total_universities: number;
  filter_applied?: {
    type: string;
    value: string;
    description: string;
  };
  data_timestamp?: string;
  // These are no longer provided by backend
  recommended_count?: number;
  average_match_score?: number;
  common_mismatch_reasons?: string[];
  analysis_timestamp?: string;
}

export interface PlaygroundResponse {
  request_id: string;
  summary: PlaygroundSummary;
  processing_time_seconds: number;
  universities: UniversityData[];  // Now returns raw data, not analysis
}

export interface PlaygroundError {
  detail: string;
}

// API Response wrapper types
export interface PlaygroundApiResponse {
  data?: PlaygroundResponse;
  error?: string;
}