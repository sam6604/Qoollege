import type { University } from "@/types/university";

// Classification types for university recommendations
export type RecommendationClassification =
  | "Safety"
  | "Target"
  | "Reach"
  | "Dream";
export type RecommendationZone = "green" | "yellow" | "orange" | "red";

// Extra data included with recommendations
export interface RecommendationExtraData {
  budgetMatch: boolean;
  locationMatch: boolean;
  reason: string[];
  suggest: string[];
}

// Main recommendation type
export interface UniversityRecommendation {
  uuid: string;
  acceptance_rate: number;
  user_score: number;
  min_score: number;
  max_score: number;
  classification: RecommendationClassification;
  zone: RecommendationZone;
  university: University;
  extra_data: RecommendationExtraData;
  isLiked?: boolean;
  isCompared?: boolean;
}
