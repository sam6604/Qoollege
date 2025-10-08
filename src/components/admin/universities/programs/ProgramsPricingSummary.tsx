"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCap,
  DollarSign,
  Calculator,
  Settings,
  HelpCircle,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import { PricingType } from "@/types/pricing";
import type { FlatFeePricingRule } from "@/types/pricing";
import { getApiValue } from "@/constants/degree-types";
import { HelpButton } from "@/components/admin/universities/help/HelpButton";
import type {
  EmptyProgram,
  Program,
  University,
  PricingOverride,
} from "@/types/admin-universtiy";
import { validateProgram } from "@/lib/utils/program-validation";
import {
  getDefaultFlatFeePricing,
  getFlatFeePricingOverrides,
} from "@/lib/actions/admin/pricing";

interface ProgramsPricingSummaryProps {
  university: University;
  programs: (EmptyProgram | Program)[];
  inStateCostPerCredit: number | null;
  outOfStateCostPerCredit: number | null;
  overridePricingData: PricingOverride[] | null;
  onHelpClick?: () => void;
}

export function ProgramsPricingSummary({
  university,
  programs,
  inStateCostPerCredit,
  outOfStateCostPerCredit,
  overridePricingData,
  onHelpClick,
}: ProgramsPricingSummaryProps) {
  const [defaultFlatFeeRule, setDefaultFlatFeeRule] =
    useState<FlatFeePricingRule | null>(null);
  const [flatFeeOverridesData, setFlatFeeOverridesData] = useState<{
    results: FlatFeePricingRule[];
    total: number;
  } | null>(null);

  // Fetch flat fee data for validation using server actions
  useEffect(() => {
    if (!university.id) return;

    const fetchPricingData = async () => {
      try {
        const [defaultRule, overrides] = await Promise.all([
          getDefaultFlatFeePricing(university.id),
          getFlatFeePricingOverrides(university.id),
        ]);
        setDefaultFlatFeeRule(defaultRule);
        setFlatFeeOverridesData(overrides);
      } catch (error) {
        console.error("Error fetching flat fee pricing data:", error);
      }
    };

    fetchPricingData();
  }, [university.id]);

  // Check if a program is complete using the new validation logic
  const isProgramComplete = (program: EmptyProgram | Program): boolean => {
    const validation = validateProgram(
      program,
      flatFeeOverridesData?.results,
      !!defaultFlatFeeRule
    );
    return validation.isValid;
  };

  // Calculate metrics
  const totalPrograms = programs.length;
  const validPrograms = programs.filter((p) => isProgramComplete(p)).length;
  const invalidPrograms = totalPrograms - validPrograms;
  const unknownPrograms = programs.filter(
    (p) => p.pricing_type === PricingType.UNKNOWN
  ).length;
  const creditBasedPrograms = programs.filter(
    (p) => p.pricing_type === PricingType.CREDIT_BASED
  ).length;
  const flatFeePrograms = programs.filter(
    (p) => p.pricing_type === PricingType.FLAT_FEE
  ).length;

  // Calculate flat fee overrides (match flat fee tab logic)
  const flatFeeOverrides = flatFeeOverridesData?.results?.length || 0;
  const programLevelOverrides = programs.filter(
    (p) =>
      p.pricing_type === PricingType.FLAT_FEE &&
      (p.flat_fee_in_state !== null || p.flat_fee_out_of_state !== null)
  ).length;

  return (
    <Card className="bg-slate-50 border-slate-200">
      <CardContent className="py-3">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          {onHelpClick && <HelpButton onClick={onHelpClick} />}
          {/* Total and Validity */}
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-slate-600" />
            <span className="text-slate-700">Total:</span>
            <Badge variant="secondary" className="text-slate-800">
              {totalPrograms}
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <CheckCircle className="h-3 w-3 text-green-600" />
              <span className="text-green-700">Valid:</span>
              <Badge
                variant="outline"
                className="bg-green-50 text-green-700 border-green-200 text-xs"
              >
                {validPrograms}
              </Badge>
            </div>
            {invalidPrograms > 0 && (
              <div className="flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 text-amber-500" />
                <span className="text-amber-700">Invalid:</span>
                <Badge
                  variant="outline"
                  className="bg-amber-50 text-amber-700 border-amber-200 text-xs"
                >
                  {invalidPrograms}
                </Badge>
              </div>
            )}
          </div>

          {/* Pricing Types */}
          <div className="h-4 w-px bg-slate-300" />

          {unknownPrograms > 0 && (
            <div className="flex items-center gap-1">
              <HelpCircle className="h-3 w-3 text-gray-500" />
              <span className="text-gray-600">Unknown:</span>
              <Badge
                variant="outline"
                className="bg-gray-50 text-gray-700 border-gray-200 text-xs"
              >
                {unknownPrograms}
              </Badge>
            </div>
          )}

          {creditBasedPrograms > 0 && (
            <div className="flex items-center gap-1">
              <Calculator className="h-3 w-3 text-blue-600" />
              <span className="text-blue-700">Credit-Based:</span>
              <Badge
                variant="outline"
                className="bg-blue-50 text-blue-700 border-blue-200 text-xs"
              >
                {creditBasedPrograms}
              </Badge>
            </div>
          )}

          {flatFeePrograms > 0 && (
            <div className="flex items-center gap-1">
              <DollarSign className="h-3 w-3 text-green-600" />
              <span className="text-green-700">Flat Fee:</span>
              <Badge
                variant="outline"
                className="bg-green-50 text-green-700 border-green-200 text-xs"
              >
                {flatFeePrograms}
              </Badge>
              {(flatFeeOverrides > 0 || programLevelOverrides > 0) && (
                <>
                  <Settings className="h-3 w-3 text-orange-600 ml-1" />
                  <Badge
                    variant="outline"
                    className="bg-orange-50 text-orange-700 border-orange-200 text-xs"
                  >
                    {flatFeeOverrides > 0 &&
                      `${flatFeeOverrides} rule${flatFeeOverrides > 1 ? "s" : ""}`}
                    {flatFeeOverrides > 0 && programLevelOverrides > 0 && ", "}
                    {programLevelOverrides > 0 &&
                      `${programLevelOverrides} program${programLevelOverrides > 1 ? "s" : ""}`}
                  </Badge>
                </>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
