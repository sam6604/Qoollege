"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  GraduationCap,
  DollarSign,
  Calculator,
  Settings,
  HelpCircle,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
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
import { refetchUniversityPrograms } from "@/lib/actions/admin/programs";
import { validateInvalidPrograms } from "@/lib/actions/admin/validate-invalid-programs";
import { toast } from "react-hot-toast";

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
  const router = useRouter();
  const searchParams = useSearchParams();
  const [defaultFlatFeeRule, setDefaultFlatFeeRule] =
    useState<FlatFeePricingRule | null>(null);
  const [flatFeeOverridesData, setFlatFeeOverridesData] = useState<{
    results: FlatFeePricingRule[];
    total: number;
  } | null>(null);
  const [isRefetching, setIsRefetching] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [showValidateDialog, setShowValidateDialog] = useState(false);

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

  // Handle refetch button click
  const handleRefetchClick = () => {
    if (programs.length > 0) {
      setShowConfirmDialog(true);
    } else {
      handleRefetchConfirm();
    }
  };

  // Handle refetch confirmation
  const handleRefetchConfirm = async () => {
    setShowConfirmDialog(false);
    setIsRefetching(true);

    const location = `${university.city || ""}, ${university.state || ""}`.trim();
    
    try {
      const result = await refetchUniversityPrograms(
        university.id,
        university.name,
        location
      );

      if (result.success) {
        // Clear loading state first
        setIsRefetching(false);
        
        const message = `Successfully refetched programs!\n${result.totalInserted} programs fetched\n${result.totalDeleted} programs deleted\n${result.validatedCount} validated, ${result.invalidCount} need attention`;
        
        toast.success(message, { duration: 6000 });
        
        if (result.warning) {
          toast(result.warning, { 
            duration: 8000,
            icon: "⚠️"
          });
        }
        
        // Use window.location for full page reload to ensure data is refreshed
        window.location.href = `/admin/universities/${university.slug}?tab=programs&refetchSuccess=true&refetchedCount=${result.totalInserted}`;
      } else {
        toast.error(result.error || "Failed to refetch programs");
        setIsRefetching(false);
      }
    } catch (error) {
      console.error("Error refetching programs:", error);
      toast.error("An unexpected error occurred");
      setIsRefetching(false);
    }
  };

  // Handle validate invalid programs
  const handleValidateClick = () => {
    if (invalidPrograms > 0) {
      setShowValidateDialog(true);
    }
  };

  const handleValidateConfirm = async () => {
    setShowValidateDialog(false);
    setIsValidating(true);

    try {
      const result = await validateInvalidPrograms(
        university.id,
        university.name
      );

      if (result.success) {
        // Clear loading state first
        setIsValidating(false);
        
        const message = result.totalUpdated > 0
          ? `Validation complete!\n${result.totalUpdated} programs updated\n${result.totalEstimated} with estimated data\n${result.failures} failures`
          : `All ${result.totalProcessed} programs checked - no updates needed`;
        
        toast.success(message, { duration: 6000 });
        
        // Use window.location for full page reload to ensure data is refreshed
        window.location.href = `/admin/universities/${university.slug}?tab=programs&refetchSuccess=true&validatedCount=${result.totalUpdated}`;
      } else {
        toast.error(result.error || "Failed to validate programs");
        setIsValidating(false);
      }
    } catch (error) {
      console.error("Error validating programs:", error);
      toast.error("An unexpected error occurred");
      setIsValidating(false);
    }
  };

  return (
    <>
      <Card className="bg-slate-50 border-slate-200">
        <CardContent className="py-3">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {onHelpClick && <HelpButton onClick={onHelpClick} />}
            
            {/* Refetch Programs Button */}
            <Button
              onClick={handleRefetchClick}
              disabled={isRefetching || isValidating}
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1.5 bg-white hover:bg-blue-50 border-blue-200 text-blue-700 hover:text-blue-800"
            >
              <RefreshCw className={`h-3 w-3 ${isRefetching ? "animate-spin" : ""}`} />
              {isRefetching ? "Refetching..." : "Refetch Programs"}
            </Button>

            {/* Validate Invalid Programs Button */}
            <Button
              onClick={handleValidateClick}
              disabled={isValidating || isRefetching || invalidPrograms === 0}
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1.5 bg-white hover:bg-green-50 border-green-200 text-green-700 hover:text-green-800"
            >
              <CheckCircle className={`h-3 w-3 ${isValidating ? "animate-spin" : ""}`} />
              {isValidating ? "Validating..." : `Validate Invalid (${invalidPrograms})`}
            </Button>

            <div className="h-4 w-px bg-slate-300" />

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

    {/* Refetch Confirmation Dialog */}
    <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-destructive">⚠️ Replace All Programs with Fresh Data?</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <p className="font-semibold text-destructive">
              This will DELETE all {programs.length} existing programs and fetch fresh data using AI.
            </p>
            <p>This action cannot be undone. All program data will be lost.</p>
            <p className="text-sm text-muted-foreground">
              Consider using "Validate Invalid Programs" to preserve existing data.
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRefetching}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleRefetchConfirm}
            disabled={isRefetching}
            className="bg-destructive hover:bg-destructive/90"
          >
            {isRefetching ? "Deleting & Refetching..." : "Delete & Refetch"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    {/* Validate Invalid Programs Dialog */}
    <AlertDialog open={showValidateDialog} onOpenChange={setShowValidateDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Validate Invalid Programs?</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <p>
              This will use AI to fill missing details for <strong>{invalidPrograms} invalid program{invalidPrograms !== 1 ? "s" : ""}</strong> at {university.name}.
            </p>
            <p className="text-sm">
              AI will search for official data first. If not available, reasonable estimates will be made and marked accordingly.
            </p>
            <p className="text-sm text-muted-foreground">
              This process may take a few minutes depending on the number of programs.
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isValidating}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleValidateConfirm}
            disabled={isValidating}
            className="bg-green-600 hover:bg-green-700"
          >
            {isValidating ? "Processing..." : "Continue"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>
  );
}
