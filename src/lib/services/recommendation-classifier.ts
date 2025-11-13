/**
 * Recommendation Classifier - V2 Lite
 * Classifies universities as SAFE/TARGET/REACH based on acceptance rates
 * 
 * Uses acceptance rate as the primary signal for classification,
 * combined with fit score for refinement in moderate acceptance tiers.
 */

import { ACCEPTANCE_RATE_TIERS, FIT_SCORE_THRESHOLDS } from "@/constants/recommendation";

export type Classification = "SAFE" | "TARGET" | "REACH";

export interface ClassificationResult {
  classification: Classification;
  acceptance_rate: number;
  classification_tier: string;
  classification_reason: string;
}

/**
 * Classify a university based on acceptance rate and fit score
 * 
 * Classification Rules:
 * - Rule 1: acceptance_rate < 10% → REACH (hyper-competitive)
 * - Rule 2: acceptance_rate < 25% → REACH (highly selective)
 * - Rule 3: acceptance_rate < 50% → TARGET (moderately selective)
 * - Rule 4: acceptance_rate < 75% → fitScore > 80 ? TARGET : SAFE
 * - Rule 5: acceptance_rate >= 75% → SAFE
 * 
 * @param acceptanceRate - University acceptance rate (0.0-1.0, e.g., 0.156 = 15.6%)
 * @param fitScore - University fit score (0-100)
 * @returns Classification result with metadata
 */
export function classifyUniversity(
  acceptanceRate: number,
  fitScore: number
): ClassificationResult {
  
  // Normalize acceptance rate (ensure it's between 0 and 1)
  // Handle both decimal (0.098) and percentage (9.8) formats
  let normalizedRate = acceptanceRate;
  if (normalizedRate > 1) {
    // If value is > 1, it's likely stored as percentage (0-100), convert to decimal
    normalizedRate = normalizedRate / 100;
  }
  normalizedRate = Math.max(0, Math.min(1, normalizedRate));
  
  // Rule 1: Hyper-competitive schools (reach for everyone)
  if (normalizedRate < ACCEPTANCE_RATE_TIERS.HYPER_COMPETITIVE) {
    return {
      classification: "REACH",
      acceptance_rate: normalizedRate,
      classification_tier: "< 10%",
      classification_reason: "Elite institution - highly competitive for all applicants",
    };
  }
  
  // Rule 2: Highly selective schools
  if (normalizedRate < ACCEPTANCE_RATE_TIERS.HIGHLY_SELECTIVE) {
    return {
      classification: "REACH",
      acceptance_rate: normalizedRate,
      classification_tier: "10-25%",
      classification_reason: "Highly selective - competitive admissions",
    };
  }
  
  // Rule 3: Moderately selective schools
  if (normalizedRate < ACCEPTANCE_RATE_TIERS.MODERATELY_SELECTIVE) {
    return {
      classification: "TARGET",
      acceptance_rate: normalizedRate,
      classification_tier: "25-50%",
      classification_reason: "Moderately selective - balanced admissions",
    };
  }
  
  // Rule 4: Higher acceptance schools (classification depends on fit)
  if (normalizedRate < ACCEPTANCE_RATE_TIERS.HIGHER_ACCEPTANCE) {
    const classification = fitScore > FIT_SCORE_THRESHOLDS.EXCELLENT_FIT ? "TARGET" : "SAFE";
    return {
      classification,
      acceptance_rate: normalizedRate,
      classification_tier: "50-75%",
      classification_reason: fitScore > FIT_SCORE_THRESHOLDS.EXCELLENT_FIT
        ? "Good acceptance rate with excellent fit - TARGET school"
        : "Good acceptance rate - likely admission if requirements met",
    };
  }
  
  // Rule 5: Very high acceptance schools
  return {
    classification: "SAFE",
    acceptance_rate: normalizedRate,
    classification_tier: "> 75%",
    classification_reason: "High acceptance rate - accessible for qualified students",
  };
}

/**
 * Helper function to get classification color for UI
 */
export function getClassificationColor(classification: Classification): string {
  switch (classification) {
    case "SAFE":
      return "green";
    case "TARGET":
      return "blue";
    case "REACH":
      return "amber";
    default:
      return "gray";
  }
}

/**
 * Helper function to get classification badge classes for UI
 */
export function getClassificationBadgeClasses(classification: Classification): string {
  switch (classification) {
    case "SAFE":
      return "bg-green-500 hover:bg-green-600 text-white";
    case "TARGET":
      return "bg-blue-500 hover:bg-blue-600 text-white";
    case "REACH":
      return "bg-amber-500 hover:bg-amber-600 text-white";
    default:
      return "bg-gray-500 hover:bg-gray-600 text-white";
  }
}

