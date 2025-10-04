"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import type { University } from "@/types/admin-universtiy";
import type { FlatFeePricingRule } from "@/types/pricing";
import { ProgramCountInfo } from "./ProgramCountInfo";
import { DefaultPricingSection } from "./DefaultPricingSection";
import { DegreeOverridesSection } from "./DegreeOverridesSection";
import { getUniversityById } from "@/lib/actions/admin/universities";
import {
  getDefaultFlatFeePricing,
  getFlatFeePricingOverrides,
} from "@/lib/actions/admin/pricing";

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
  const [currentUniversityData, setCurrentUniversityData] = useState<any>(null);
  const [defaultRule, setDefaultRule] = useState<FlatFeePricingRule | null>(
    null
  );
  const [overridesData, setOverridesData] = useState<{
    results: FlatFeePricingRule[];
    total: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Count flat fee programs from current data
  const flatFeeProgramCount =
    currentUniversityData?.programs?.filter(
      (program: any) => program.pricing_type === "FLAT_FEE"
    ).length || 0;

  // Fetch all data using server actions
  const fetchData = async () => {
    if (!university.id) return;

    setIsLoading(true);
    try {
      const [universityData, defaultPricing, overrides] = await Promise.all([
        getUniversityById(university.id),
        getDefaultFlatFeePricing(university.id),
        getFlatFeePricingOverrides(university.id),
      ]);

      setCurrentUniversityData(universityData);
      setDefaultRule(defaultPricing);
      setOverridesData(overrides);
    } catch (error) {
      console.error("Error fetching flat fee pricing data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Initial data fetch
  useEffect(() => {
    fetchData();
  }, [university.id]);

  const handleDefaultRuleChange = () => {
    // Refetch default rule after changes
    if (university.id) {
      getDefaultFlatFeePricing(university.id).then(setDefaultRule);
    }
  };

  const handleOverridesChange = () => {
    // Refetch overrides after changes
    if (university.id) {
      getFlatFeePricingOverrides(university.id).then(setOverridesData);
    }
  };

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
        <Button onClick={onSave} disabled={isSaving} className="min-w-[120px]">
          {isSaving ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}
