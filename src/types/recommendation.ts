// Recommendation types matching the Python backend response structure

export interface StatusDetails {
  title: string;
  message: string;
  action?: string | null;
}

export interface RecommendationMetadata {
  created_at: string | null;
  recommendation_count: number;
  requires_user_action: boolean;
}

export interface University {
  id: string;
  name: string;
  state?: string | null;
  academics: Record<string, any>;
  admissions: Record<string, any>;
  website: string;
}

export interface RecommendedUniversityResponse {
  recommendation_id: string;
  university_id: string;
  user_score: number;
  /**
   * LEGACY: Classification field (Match/Safety/Target/Reach) kept for historical records.
   * No longer displayed in UI - universities now ranked purely by match score.
   */
  classification: string;
  extra_data: Record<string, any>;
  university: University;
  min_score?: number | null;
  max_score?: number | null;
  acceptance_rate?: number | null;
  /**
   * LEGACY: Zone field kept for historical records.
   * No longer displayed in UI.
   */
  zone?: string | null;
}

export interface RecommendationResponse {
  status: string;
  status_details: StatusDetails;
  is_error: boolean;
  recommendations: RecommendedUniversityResponse[];
  metadata: RecommendationMetadata;
}
