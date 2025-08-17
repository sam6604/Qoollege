// Types for the recommendation API response
export interface RecommendationResponse {
  status: // Success States
  | "NEW"
    | "PROCESSING"
    | "COMPLETED"
    | "COMPLETED_WITH_ENRICHMENT"
    // Warning States
    | "WARNING_ENRICHMENT_FAILED"
    | "WARNING_LIMITED_RESULTS"
    | "WARNING_INCOMPLETE_DATA"
    // Error States - Data Issues
    | "ERROR_EDUCATION_NOT_FOUND"
    | "ERROR_CGPA_NOT_FOUND"
    | "ERROR_MAJOR_NOT_FOUND"
    | "ERROR_PREFERENCES_INVALID"
    | "ERROR_TEST_SCORES_INVALID"
    // Error States - Processing Issues
    | "ERROR_NO_MATCHING_UNIVERSITIES"
    | "ERROR_INVALID_RESPONSE_FORMAT"
    | "ERROR_DATABASE_CONNECTION"
    | "ERROR_EXTERNAL_API_FAILURE"
    | "ERROR_RECOMMENDATION_ENGINE"
    // Error States - Business Logic
    | "ERROR_SUBSCRIPTION_INACTIVE"
    | "ERROR_USER_NOT_AUTHORIZED"
    | "ERROR_RATE_LIMIT_EXCEEDED"
    | "ERROR_CONCURRENT_REQUEST"
    // System States
    | "CANCELLED"
    | "EXPIRED"
    | "PENDING_RETRY"
    // Legacy states for backward compatibility
    | "none"
    | "NONE"
    | "MAJOR_NOT_FOUND"
    | "CGPA_NOT_FOUND"
    | "RECOMMENDATION_ENGINE_ERROR";
  status_details?: {
    title: string;
    message: string;
    action: string | null;
  };
  is_error: boolean;
  recommendations: UniversityRecommendation[];
  metadata?: {
    created_at: string | null;
    recommendation_count: number;
    requires_user_action: boolean;
  };
}

export interface UniversityRecommendation {
  recommendation_id: string;
  university_id: string;
  user_score: number;
  classification: string | null;
  extra_data: {
    name: string;
    state: string;
    reason: string[];
    suggest: string[];
    athletics: string[];
    s_card_id: number;
    major_match: boolean;
    school_size: number;
    academic_score: number;
    campus_setting: string;
    location_match: boolean;
    athletics_match: boolean;
    activities_score: number;
    extracurriculars: string[];
    university_score: number;
    campus_size_match: boolean;
    preferences_score: number;
    school_type_match: boolean;
    course_rigor_match: boolean;
    act_requirement_met: boolean;
    gpa_requirement_met: boolean;
    sat_requirement_met: boolean;
    campus_setting_match: boolean;
    extracurricular_match: boolean;
  };
  university: {
    id: string;
    name: string;
    state: string;
    academics: {
      ownership: string;
      application_methods: {
        common_app_url: string;
        institution_url: string;
      };
      deadline: {
        early_action?: string | null;
        regular?: string | null;
        transfer?: string | null;
      };
      admission_rate: number | null;
      graduation_rate: number | null;
      cost_per_credit: {
        in_state: number | null;
        out_of_state: number | null;
      };
    };
    admissions: {
      optional: boolean;
      SAT: {
        min: number;
        avg: number;
        perc25: number;
        perc50: number;
        perc75: number;
      };
      ACT: {
        min: number;
        avg: number;
        perc25: number;
        perc50: number;
        perc75: number;
      };
      CGPA: {
        min: number;
        avg: number;
        perc25: number;
        perc50: number;
        perc75: number;
      };
      weighted_CGPA: {
        min: number;
        avg: number;
      };
    };
    website: string;
  };

  // Client-side state
  isCompared?: boolean;
  // Legacy field for backward compatibility
  id?: string;
}
