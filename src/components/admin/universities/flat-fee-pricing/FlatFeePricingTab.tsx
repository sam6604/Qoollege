"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { University } from "@/types/admin-universtiy";
import type { FlatFeePricingRule, PricingType } from "@/types/pricing";
import { flatFeePricingService } from "@/lib/api/flat-fee-pricing-rules";
import { universityService } from "@/lib/api/university-service";
import { ProgramCountInfo } from "./ProgramCountInfo";
import { DefaultPricingSection } from "./DefaultPricingSection";
import { DegreeOverridesSection } from "./DegreeOverridesSection";

interface FlatFeePricingTabProps {
  university: University;
  onSave: () => void;
  isSaving?: boolean;
  onHelpClick?: () => void;
}

export default function FlatFeePricingTab({
  university,
  onSave,
  isSaving = false,
  onHelpClick,
}: FlatFeePricingTabProps) {
  // Fetch current university data to get accurate program count
  const { data: currentUniversityData } = useQuery({
    queryKey: ["university", university.id],
    queryFn: () => universityService.getUniversity(university.id),
    enabled: !!university.id,
  });

  // Count flat fee programs from current data
  const flatFeeProgramCount = currentUniversityData?.programs?.filter(
    (program: any) => program.pricing_type === "FLAT_FEE"
  ).length || 0;

  // Fetch default flat fee pricing rule
  const {
    data: defaultRule,
    refetch: refetchDefaultRule,
    isLoading: isLoadingDefault,
  } = useQuery({
    queryKey: ["flatFeeDefaultRule", university.id],
    queryFn: () => flatFeePricingService.getDefaultRule(university.id),
    enabled: !!university.id,
  });

  // Fetch degree-specific overrides
  const {
    data: overridesData,
    refetch: refetchOverrides,
    isLoading: isLoadingOverrides,
  } = useQuery({
    queryKey: ["flatFeeOverrides", university.id],
    queryFn: () => flatFeePricingService.getOverrides(university.id),
    enabled: !!university.id,
  });

  const handleDefaultRuleChange = () => {
    refetchDefaultRule();
  };

  const handleOverridesChange = () => {
    refetchOverrides();
  };

  const isLoading = isLoadingDefault || isLoadingOverrides;

  return (
    <div className="space-y-6">
      {/* Program Count Info */}
      <ProgramCountInfo
        count={flatFeeProgramCount}
        defaultRule={defaultRule}
        overrides={overridesData?.results || []}
        onHelpClick={onHelpClick}
      />

      {/* Default Pricing Section */}
      <DefaultPricingSection
        university={university}
        defaultRule={defaultRule}
        onRuleChange={handleDefaultRuleChange}
        isLoading={isLoading}
      />

      {/* Degree-Specific Overrides Section */}
      <DegreeOverridesSection
        university={university}
        overrides={overridesData?.results || []}
        onOverridesChange={handleOverridesChange}
        isLoading={isLoading}
      />

      {/* Save Button */}
      <div className="flex justify-end pt-4 border-t">
        <Button
          onClick={onSave}
          disabled={isSaving}
          className="min-w-[120px]"
        >
          {isSaving ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}