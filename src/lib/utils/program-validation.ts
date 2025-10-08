import { PricingType } from "@/types/pricing";
import type { EmptyProgram, Program } from "@/types/admin-universtiy";
import type { FlatFeePricingRule } from "@/types/pricing";

// Union type that accepts both Program and EmptyProgram
type ProgramLike = Program | EmptyProgram;

// Level to API designation mapping
const LEVEL_API_MAPPING: Record<number, string> = {
  1: "UNDERGRADUATE_CERTIFICATE",
  2: "ASSOCIATES",
  3: "BACHELORS",
  4: "POST_BACCALAUREATE_CERTIFICATE",
  5: "MASTERS",
  6: "DOCTORAL",
  7: "FIRST_PROFESSIONAL",
  8: "GRADUATE_PROFESSIONAL_CERTIFICATE",
};

export interface ProgramValidationResult {
  isValid: boolean;
  missingFields: string[];
  errors: string[];
}

/**
 * Validates a program based on its pricing type
 *
 * For CREDIT_BASED: Requires title, credits, level, and CIP code
 * For FLAT_FEE: Requires title, level, CIP code, and either inline fees or rule-based fees
 * For UNKNOWN: Requires title, level, and CIP code (credits optional)
 */
export function validateProgram(
  program: ProgramLike,
  flatFeeRules?: FlatFeePricingRule[],
  hasDefaultFlatFeeRule?: boolean
): ProgramValidationResult {
  const missingFields: string[] = [];
  const errors: string[] = [];

  // Common validation for all pricing types
  if (!program.title || program.title.trim() === "") {
    missingFields.push("Title");
  }

  if (program.level === null || program.level === undefined) {
    missingFields.push("Level");
  }

  if (program.cip_code === null || program.cip_code === undefined) {
    missingFields.push("CIP Code");
  }

  // Pricing type specific validation
  switch (program.pricing_type) {
    case PricingType.CREDIT_BASED:
      // For credit-based programs, credits are required
      if (program.credits === null || program.credits === undefined || program.credits <= 0) {
        missingFields.push("Credits");
      }
      break;

    case PricingType.FLAT_FEE:
      // For flat fee programs, we need either:
      // 1. Inline flat fees (directly on the program)
      // 2. A matching flat fee rule for the program's degree
      // 3. A default flat fee rule

      const hasInlineFees =
        (program.flat_fee_in_state !== null && program.flat_fee_in_state !== undefined && program.flat_fee_in_state > 0) ||
        (program.flat_fee_out_of_state !== null && program.flat_fee_out_of_state !== undefined && program.flat_fee_out_of_state > 0);

      // Map program level (number) to API designation string
      const programDesignation = program.level ? LEVEL_API_MAPPING[program.level] : null;
      const hasMatchingRule = programDesignation && flatFeeRules?.some(rule =>
        rule.designation === programDesignation
      );

      if (!hasInlineFees && !hasMatchingRule && !hasDefaultFlatFeeRule) {
        errors.push("Flat fee pricing not configured (needs inline fees or pricing rule)");
      }

      // Credits are optional for flat fee programs
      break;

    case PricingType.UNKNOWN:
    default:
      // For unknown pricing type, show a specific error
      errors.push("Pricing type must be set");
      // Credits are optional for unknown pricing type
      break;
  }

  return {
    isValid: missingFields.length === 0 && errors.length === 0,
    missingFields,
    errors
  };
}

/**
 * Gets a summary of what's missing for a program
 */
export function getProgramValidationSummary(
  result: ProgramValidationResult
): string {
  const issues: string[] = [];

  if (result.missingFields.length > 0) {
    issues.push(`Missing: ${result.missingFields.join(", ")}`);
  }

  if (result.errors.length > 0) {
    issues.push(...result.errors);
  }

  return issues.join(" • ");
}

/**
 * Check if a program is complete (backward compatibility)
 */
export function isProgramComplete(
  program: ProgramLike,
  flatFeeRules?: FlatFeePricingRule[],
  hasDefaultFlatFeeRule?: boolean
): boolean {
  const validation = validateProgram(program, flatFeeRules, hasDefaultFlatFeeRule);
  return validation.isValid;
}