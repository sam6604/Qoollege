// Types for the recommendation API response
export interface RecommendationResponse {
  status:
    | "NONE"
    | "none"
    | "PROCESSING"
    | "COMPLETED"
    | "COMPLETED_WITH_ENRICHMENT"
    | "MAJOR_NOT_FOUND"
    | "CGPA_NOT_FOUND"
    | "RECOMMENDATION_ENGINE_ERROR";
  recommendations: UniversityRecommendation[];
}

export interface UniversityRecommendation {
  user_score: number;
  id: string;
  max_score: number;
  classification: string | null;
  extra_data: {
    unid: string;
    reason: string[];
    suggest: string[];
    budget_match: boolean;
    location_match: boolean;
    user_athletic_score: number;
    programs: string[];
  };
  recommendation_id: string;
  university_id: string;
  min_score: number;
  acceptance_rate: number;
  zone: string | null;
  university: {
    unid: string;
    name: string;
    website: string;
    academics: {
      ownership: string;
      tuition: {
        in_state: number;
        out_of_state: number;
      };
      application_methods: {
        common_app_url: string;
        institution_url: string;
      };
      deadline: {
        early_action?: string;
        regular: string;
      };
      admission_rate: number;
      graduation_rate: number | null;
    };
    admissions: {
      optional: boolean;
      SAT: {
        min: number | string;
        max: number | string;
        avg: number | string;
        perc25: number | string;
        perc50: number | string;
        perc75: number | string;
      };
      ACT: {
        min: number;
        max: number;
        avg: number;
        perc25: number | string;
        perc50: number | string;
        perc75: number | string;
      };
      CGPA: {
        min: number;
        max: number;
        avg: number;
        perc25: number;
        perc50: number;
        perc75: number;
      };
      weighted_CGPA: {
        min: number;
        max: number;
        avg: number;
        perc25: number;
        perc50: number;
        perc75: number;
      };
    };
  };

  isCompared?: boolean; // Client-side state
}
