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
  refetchFlatFeePricing,
} from "@/lib/actions/admin/pricing";
import { RefreshCw } from "lucide-react";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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
  const [isRefetching, setIsRefetching] = useState(false);
  const [showRefetchDialog, setShowRefetchDialog] = useState(false);
  const router = useRouter();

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

  const handleRefetchClick = () => {
    setShowRefetchDialog(true);
  };

  const handleRefetchConfirm = async () => {
    setShowRefetchDialog(false);
    setIsRefetching(true);

    const location = `${university.city || ""}, ${university.state || ""}`.trim();
    
    try {
      const result = await refetchFlatFeePricing(
        university.id,
        university.name,
        location
      );

      if (result.success) {
        // Refetch data to update UI
        await fetchData();
        toast.success(
          `Successfully refetched flat fee pricing!`,
          { duration: 5000 }
        );
        router.refresh();
      } else {
        toast.error(result.error || "Failed to refetch flat fee pricing");
      }
    } catch (error) {
      console.error("Error refetching flat fee pricing:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsRefetching(false);
    }
  };

  return (
    <>
      <div className="space-y-6">
        {/* Refetch Button */}
        <div className="flex justify-end">
          <Button
            onClick={handleRefetchClick}
            disabled={isRefetching}
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1.5 bg-white hover:bg-blue-50 border-blue-200 text-blue-700 hover:text-blue-800"
          >
            <RefreshCw className={`h-3 w-3 ${isRefetching ? "animate-spin" : ""}`} />
            {isRefetching ? "Refetching..." : "Refetch Pricing"}
          </Button>
        </div>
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

    {/* Refetch Confirmation Dialog */}
    <AlertDialog open={showRefetchDialog} onOpenChange={setShowRefetchDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Refetch Flat Fee Pricing with AI?</AlertDialogTitle>
          <AlertDialogDescription>
            This will update the default flat fee pricing for{" "}
            <strong>{university.name}</strong> using AI with Google Search.
            <br />
            <br />
            Existing pricing will be updated with the latest information found online.
            This action may overwrite current values.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRefetching}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleRefetchConfirm}
            disabled={isRefetching}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isRefetching ? "Refetching..." : "Continue"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
