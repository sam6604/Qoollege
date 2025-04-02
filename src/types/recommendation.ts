// Types for the recommendation API response
export interface RecommendationResponse {
  status: "none" | "processing" | "completed";
  recommendations: UniversityRecommendation[];
}

export interface UniversityRecommendation {
  user_score: number;
  id: string;
  max_score: number;
  classification: string | null;
  extra_data: {
    un_id: string;
    reason: string[];
    suggest: string[];
    budget_match: boolean;
    location_match: boolean;
    user_athletic_score: number;
  };
  recommendation_id: string;
  university_id: string;
  min_score: number;
  acceptance_rate: number;
  zone: string | null;
  university: {
    un_id: string;
    name: string;
    academic: {
      ownership: string;
      tuition: {
        in_state: number;
        out_of_state: number;
      };
      application_methods: {
        common_url: string;
        ins_url: string;
      };
      deadlines: {
        early_action?: string;
        regular: string;
        transfer?: string;
      };
      admission_rate: number;
      graduation_rate: number;
    };
    admissions: {
      optional: boolean;
      SAT: {
        min: number;
        max: number;
        average: number;
        "25th": number;
        "50th": number;
        "75th": number;
      };
      ACT: {
        min: number;
        max: number;
        average: number;
        "25th": number;
        "50th": number;
        "75th": number;
      };
      CGPA: {
        min: number;
        max: number;
        average: number;
        "25th": number;
        "50th": number;
        "75th": number;
      };
      weighted_CGPA: {
        min: number;
        max: number;
        average: number;
        "25th": number;
        "50th": number;
        "75th": number;
      };
    };
  };
  isCompared?: boolean; // Client-side state
}
