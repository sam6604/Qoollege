/**
 * Academic Profile Validator
 * Comprehensive validation and normalization for academic profiles
 *
 * PORTED FROM: old-backend/support/recommendation_engine.py
 * Implements the same validation logic as Python's AcademicProfile class
 */

import { AcademicRequirements } from "@/constants/scoring";
import type { AcademicProfile } from "@/types/recommendation-engine";

/**
 * Validation result with normalized profile and warnings
 */
export interface ValidationResult {
  isValid: boolean;
  normalizedProfile: AcademicProfile;
  errors: string[];
  warnings: string[];
}

/**
 * ACT to SAT conversion table based on College Board concordance
 */
const ACT_TO_SAT_MAP: Record<number, number> = {
  36: 1600, 35: 1560, 34: 1520, 33: 1480, 32: 1440, 31: 1400,
  30: 1370, 29: 1330, 28: 1300, 27: 1260, 26: 1220, 25: 1190,
  24: 1160, 23: 1130, 22: 1100, 21: 1060, 20: 1030, 19: 1000,
  18: 970, 17: 930, 16: 890, 15: 850, 14: 800, 13: 760,
  12: 710, 11: 670, 10: 630, 9: 590, 8: 550, 7: 510,
  6: 470, 5: 430, 4: 400, 3: 400, 2: 400, 1: 400,
};

/**
 * AcademicProfileValidator class
 * Matches Python's AcademicProfile.validate() method
 */
export class AcademicProfileValidator {
  /**
   * Validate and normalize an academic profile
   * Python: AcademicProfile.validate()
   */
  validate(profile: AcademicProfile): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const normalizedProfile = { ...profile };

    // 1. Validate GPA scale
    const gpaScale = profile.gpa_scale ?? 4.0;

    if (!this.isValidNumber(gpaScale) || gpaScale <= 0) {
      errors.push("GPA scale must be a positive number");
      return this.createErrorResult(errors);
    }

    if (gpaScale > 100.0) {
      errors.push("GPA scale cannot exceed 100.0");
      return this.createErrorResult(errors);
    }

    // 2. Validate GPA (before normalization)
    if (!this.isValidNumber(profile.gpa)) {
      errors.push("GPA must be a valid number");
      return this.createErrorResult(errors);
    }

    if (profile.gpa < 0 || profile.gpa > gpaScale) {
      errors.push(`GPA must be between 0 and ${gpaScale}`);
      return this.createErrorResult(errors);
    }

    // 3. Validate test scores
    const testScoreValidation = this.validateTestScores(
      profile.sat_score ?? null,
      profile.act_score ?? null,
      profile.gpa
    );

    errors.push(...testScoreValidation.errors);
    warnings.push(...testScoreValidation.warnings);

    if (errors.length > 0) {
      return this.createErrorResult(errors);
    }

    // 4. Normalize GPA to 4.0 scale
    if (gpaScale !== 4.0) {
      const normalizedGPA = this.normalizeGPA(profile.gpa, gpaScale);
      warnings.push(
        `GPA normalized from ${profile.gpa} (scale: ${gpaScale}) to ${normalizedGPA.toFixed(2)} (4.0 scale)`
      );
      normalizedProfile.gpa = normalizedGPA;
      normalizedProfile.gpa_scale = 4.0;
    }

    return {
      isValid: true,
      normalizedProfile,
      errors: [],
      warnings,
    };
  }

  /**
   * Validate test scores with comprehensive edge case handling
   * Python: AcademicProfile._validate_test_scores()
   */
  private validateTestScores(
    sat: number | null,
    act: number | null,
    gpa: number
  ): { errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    const satScore = sat ?? 0;
    const actScore = act ?? 0;

    // Validate SAT if provided
    if (satScore !== 0) {
      if (!this.isValidNumber(satScore)) {
        errors.push("SAT score must be a valid number");
      } else if (
        satScore < AcademicRequirements.MIN_SAT ||
        satScore > AcademicRequirements.MAX_SAT
      ) {
        errors.push(
          `SAT score must be between ${AcademicRequirements.MIN_SAT} and ${AcademicRequirements.MAX_SAT}`
        );
      }
    }

    // Validate ACT if provided
    if (actScore !== 0) {
      if (!this.isValidNumber(actScore)) {
        errors.push("ACT score must be a valid number");
      } else if (
        actScore < AcademicRequirements.MIN_ACT ||
        actScore > AcademicRequirements.MAX_ACT
      ) {
        errors.push(
          `ACT score must be between ${AcademicRequirements.MIN_ACT} and ${AcademicRequirements.MAX_ACT}`
        );
      }
    }

    // Check for no standardized test scores
    if (satScore === 0 && actScore === 0) {
      warnings.push(
        "No standardized test scores provided - recommendations may be less accurate"
      );
    }

    // Check for conflicting high scores (potential data entry errors)
    if (satScore > 0 && actScore > 0) {
      const actToSatEquivalent = this.convertActToSat(actScore);
      const scoreDifference = Math.abs(satScore - actToSatEquivalent);

      if (scoreDifference > 100) {
        warnings.push(
          `SAT (${satScore}) and ACT (${actScore}) scores show significant discrepancy. ` +
            `SAT equivalent of ACT would be ~${actToSatEquivalent}`
        );
      }
    }

    // Check for unrealistic score patterns
    if (satScore > 0 && satScore < 800 && gpa > 3.5) {
      warnings.push(
        `Low SAT score (${satScore}) with high GPA (${gpa.toFixed(
          2
        )}) - unusual pattern detected`
      );
    }

    if (actScore > 0 && actScore < 18 && gpa > 3.5) {
      warnings.push(
        `Low ACT score (${actScore}) with high GPA (${gpa.toFixed(
          2
        )}) - unusual pattern detected`
      );
    }

    return { errors, warnings };
  }

  /**
   * Normalize GPA to 4.0 scale for consistent processing
   * Python: AcademicProfile._normalize_gpa()
   */
  private normalizeGPA(gpa: number, scale: number): number {
    let normalizedGPA: number;

    if (scale === 5.0) {
      // Common weighted GPA scale
      if (gpa <= 4.0) {
        // Already on 4.0 scale
        normalizedGPA = gpa;
      } else {
        // Weighted GPA - normalize more conservatively
        normalizedGPA = Math.min((gpa / 5.0) * 4.0, 4.0);
      }
    } else if (scale === 100.0) {
      // Percentage-based
      normalizedGPA = (gpa / 100.0) * 4.0;
    } else if (scale === 10.0) {
      // Some international systems
      normalizedGPA = (gpa / 10.0) * 4.0;
    } else {
      // Generic linear scaling
      normalizedGPA = (gpa / scale) * 4.0;
    }

    // Ensure normalized GPA doesn't exceed 4.0
    return Math.min(normalizedGPA, 4.0);
  }

  /**
   * Convert ACT score to SAT equivalent using concordance tables
   * Python: AcademicProfile._convert_act_to_sat()
   */
  convertActToSat(actScore: number): number {
    return ACT_TO_SAT_MAP[Math.round(actScore)] || 400;
  }

  /**
   * Check if a value is a valid number (not NaN, not Infinity)
   */
  private isValidNumber(value: any): value is number {
    return (
      typeof value === "number" &&
      !isNaN(value) &&
      isFinite(value)
    );
  }

  /**
   * Create an error result
   */
  private createErrorResult(errors: string[]): ValidationResult {
    return {
      isValid: false,
      normalizedProfile: {
        gpa: 0,
        sat_score: null,
        act_score: null,
        gpa_scale: 4.0,
      },
      errors,
      warnings: [],
    };
  }

  /**
   * Quick validation helper - returns true if valid, false otherwise
   */
  isValid(profile: AcademicProfile): boolean {
    const result = this.validate(profile);
    return result.isValid;
  }

  /**
   * Get normalized profile or throw if invalid
   */
  validateAndNormalize(profile: AcademicProfile): AcademicProfile {
    const result = this.validate(profile);

    if (!result.isValid) {
      throw new Error(
        `Invalid academic profile: ${result.errors.join(", ")}`
      );
    }

    // Log warnings if any
    if (result.warnings.length > 0) {
      console.warn(
        "Academic profile validation warnings:",
        result.warnings
      );
    }

    return result.normalizedProfile;
  }
}

/**
 * Create a singleton instance for convenience
 */
export const academicProfileValidator = new AcademicProfileValidator();
