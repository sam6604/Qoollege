import type { DegreeTypeApiValue } from "@/constants/degree-types";

// Use the same degree types as cost per credit system
export type DesignationType = DegreeTypeApiValue;

export enum PricingType {
  UNKNOWN = "UNKNOWN",
  CREDIT_BASED = "CREDIT_BASED",
  FLAT_FEE = "FLAT_FEE"
}

export interface FlatFeePricingRule {
  id: string;
  university_id: string;
  designation: DesignationType | null;
  flat_fee_in_state: number;
  flat_fee_out_of_state: number;
  created_at: string;
  updated_at: string;
}

export interface CreateFlatFeePricingRuleRequest {
  university_id: string;
  designation?: DesignationType;
  flat_fee_in_state: number;
  flat_fee_out_of_state: number;
}

export interface UpdateFlatFeePricingRuleRequest {
  flat_fee_in_state?: number;
  flat_fee_out_of_state?: number;
}

export interface FlatFeePricingRulesResponse {
  total: number;
  results: FlatFeePricingRule[];
}

export interface ProgramWithPricing {
  id: string | null;
  title: string;
  level: number;
  duration: string | null;
  credits: number | null;
  cip_code: number | null;
  pricing_type: PricingType;
  flat_fee_in_state?: number | null;
  flat_fee_out_of_state?: number | null;
  cost_per_credit?: {
    in_state: number;
    out_of_state: number;
  };
}