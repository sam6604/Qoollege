"use client";

import type React from "react";
import { useState, useEffect, useCallback, useMemo } from "react";
import type { CPCPricingRules, University } from "@/types/admin-universtiy";
import { Card, CardContent } from "@/components/ui/card";
import DegreeCostOverrideRow from "@/components/admin/universities/degree-cost-override-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, RefreshCw } from "lucide-react";
import { PricingOverride } from "@/types/admin-universtiy";
import { CostPerCreditSummary } from "@/components/admin/universities/cost-per-credit/CostPerCreditSummary";
import { upsertDefaultCPCPricing, refetchCostPerCreditPricing } from "@/lib/actions/admin/pricing";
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

interface CostPerCreditTabProps {
  university: University;
  onSave: () => Promise<void>;
  inStateCostPerCredit: number | null; // New prop
  outOfStateCostPerCredit: number | null; // New prop
  setInStateCostPerCredit: React.Dispatch<React.SetStateAction<number | null>>; // New prop
  setOutStateCostPerCredit: React.Dispatch<React.SetStateAction<number | null>>; // New prop
  overridePricingData: PricingOverride[] | null; // New prop for override data
  defaultPricing?: CPCPricingRules | null; // Optional prop for default pricing data
  onHelpClick?: () => void; // New prop for help callback
}

interface OverrideRow {
  id: number;
  degreeType: string;
  inStateCost: number | null;
  outOfStateCost: number | null;
  isExisting?: boolean; // Indicates if this row is from existing overrides
}

const CostPerCreditTab: React.FC<CostPerCreditTabProps> = ({
  university,
  onSave,
  inStateCostPerCredit,
  outOfStateCostPerCredit,
  setInStateCostPerCredit,
  setOutStateCostPerCredit,
  overridePricingData, // Receive the override data
  defaultPricing,
  onHelpClick,
}) => {
  const [overrideRows, setOverrideRows] = useState<OverrideRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isRefetching, setIsRefetching] = useState(false);
  const [showRefetchDialog, setShowRefetchDialog] = useState(false);
  const router = useRouter();

  const degreeTypes = useMemo(
    () => [
      {
        display: "Undergraduate Certificate or Diploma",
        apiValue: "UNDERGRADUATE_CERTIFICATE",
      },
      { display: "Associate's Degree", apiValue: "ASSOCIATES" },
      { display: "Bachelor's Degree", apiValue: "BACHELORS" },
      {
        display: "Post-baccalaureate Certificate",
        apiValue: "POST_BACCALAUREATE_CERTIFICATE",
      },
      { display: "Master's Degree", apiValue: "MASTERS" },
      { display: "Doctoral Degree", apiValue: "DOCTORAL" },
      { display: "First Professional Degree", apiValue: "FIRST_PROFESSIONAL" },
      {
        display: "Graduate/Professional Certificate",
        apiValue: "GRADUATE_PROFESSIONAL_CERTIFICATE",
      },
    ],
    []
  ); // Empty dependency array means it will only be created once

  const getDisplayName = useCallback(
    (apiValue: string) => {
      const degree = degreeTypes.find((d) => d.apiValue === apiValue);
      return degree?.display || apiValue;
    },
    [degreeTypes]
  );

  // Initialize override rows from API data
  useEffect(() => {
    if (overridePricingData) {
      const apiOverrides: OverrideRow[] = overridePricingData.map(
        (override, index) => ({
          id: isNaN(parseInt(override.id))
            ? Date.now() + index
            : parseInt(override.id),
          degreeType: getDisplayName(override.designation),
          inStateCost: override.cost_per_credit_in_state,
          outOfStateCost: override.cost_per_credit_out_of_state,
          isExisting: true,
        })
      );
      setOverrideRows(apiOverrides);
    }
  }, [overridePricingData, getDisplayName]);

  // Track unsaved changes
  useEffect(() => {
    const initialInState = defaultPricing?.cost_per_credit_in_state ?? null;
    const initialOutOfState =
      defaultPricing?.cost_per_credit_out_of_state ?? null;
    const hasChanges =
      inStateCostPerCredit !== initialInState ||
      outOfStateCostPerCredit !== initialOutOfState;
    setHasUnsavedChanges(hasChanges);
  }, [inStateCostPerCredit, outOfStateCostPerCredit, defaultPricing]);

  const addOverrideRow = () => {
    const newRow: OverrideRow = {
      id: Date.now(),
      degreeType: "",
      inStateCost: null,
      outOfStateCost: null,
    };
    setOverrideRows((prev) => [...prev, newRow]);
  };

  const removeOverrideRow = (idToRemove: number) => {
    setOverrideRows((prev) => prev.filter((row) => row.id !== idToRemove));
  };

  const updateOverrideRow = (id: number, updates: Partial<OverrideRow>) => {
    setOverrideRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...updates } : row))
    );
  };

  const handleSaveOrUpdate = async () => {
    if (inStateCostPerCredit === null || outOfStateCostPerCredit === null) {
      toast.error("Please enter both in-state and out-of-state costs");
      return;
    }

    setIsLoading(true);

    try {
      // Use upsert server action (handles both create and update)
      await upsertDefaultCPCPricing(
        university.id,
        inStateCostPerCredit,
        outOfStateCostPerCredit
      );

      const isUpdate = !!defaultPricing;
      toast.success(
        `Cost per credit pricing ${isUpdate ? "updated" : "created"} successfully`
      );

      // Call the parent onSave if needed
      await onSave();
    } catch (error) {
      console.error("Error saving cost per credit pricing:", error);
      toast.error("Failed to save cost per credit pricing");
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (
    setter: React.Dispatch<React.SetStateAction<number | null>>,
    value: string
  ) => {
    const numValue = value === "" ? null : Number.parseFloat(value);
    setter(numValue);
  };

  const selectedDegrees = overrideRows
    .filter((row) => row.degreeType)
    .map((row) => row.degreeType);

  const handleRefetchClick = () => {
    setShowRefetchDialog(true);
  };

  const handleRefetchConfirm = async () => {
    setShowRefetchDialog(false);
    setIsRefetching(true);

    const location = `${university.city || ""}, ${university.state || ""}`.trim();
    
    try {
      const result = await refetchCostPerCreditPricing(
        university.id,
        university.name,
        location
      );

      if (result.success) {
        if (result.inStateCost !== null) {
          setInStateCostPerCredit(result.inStateCost);
        }
        if (result.outOfStateCost !== null) {
          setOutStateCostPerCredit(result.outOfStateCost);
        }
        toast.success(
          `Successfully refetched cost per credit pricing!`,
          { duration: 5000 }
        );
        router.refresh();
      } else {
        toast.error(result.error || "Failed to refetch cost per credit pricing");
      }
    } catch (error) {
      console.error("Error refetching cost per credit pricing:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsRefetching(false);
    }
  };

  return (
    <>
      <div className="space-y-6">
      {/* Cost Per Credit Summary */}
      <CostPerCreditSummary
        university={university}
        inStateCostPerCredit={inStateCostPerCredit}
        outOfStateCostPerCredit={outOfStateCostPerCredit}
        overridePricingData={overridePricingData}
        onHelpClick={onHelpClick}
      />

      <Card className="w-full">
        <CardContent className="pt-6">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold mb-2">Cost Information</h3>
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
            <div>
              {defaultPricing ? (
                <p className="text-sm text-gray-600 mb-4">
                  Default Pricing (applies to all degree types)
                </p>
              ) : (
                <div className="mb-4">
                  <p className="text-sm text-gray-600 mb-2">
                    Set up default pricing for this university
                  </p>
                  <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                    <p className="text-sm text-blue-800">
                      This university doesn't have default pricing rules yet.
                      Enter the cost per credit values below to create the
                      initial pricing structure.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="in-state-cost-per-credit"
                    className="text-sm font-medium"
                  >
                    In-State Cost Per Credit ($)
                  </Label>
                  <Input
                    id="in-state-cost-per-credit"
                    type="number"
                    min="0"
                    step="0.01"
                    value={inStateCostPerCredit?.toString() || ""}
                    onChange={(e) =>
                      handleInputChange(setInStateCostPerCredit, e.target.value)
                    }
                    placeholder="Enter in-state cost per credit"
                    className="h-10"
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="out-of-state-cost-per-credit"
                    className="text-sm font-medium"
                  >
                    Out-of-State Cost Per Credit ($)
                  </Label>
                  <Input
                    id="out-of-state-cost-per-credit"
                    type="number"
                    min="0"
                    step="0.01"
                    value={outOfStateCostPerCredit?.toString() || ""}
                    onChange={(e) =>
                      handleInputChange(
                        setOutStateCostPerCredit,
                        e.target.value
                      )
                    }
                    placeholder="Enter out-of-state cost per credit"
                    className="h-10"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  onClick={handleSaveOrUpdate}
                  disabled={isLoading || !hasUnsavedChanges}
                  className="min-w-[120px]"
                >
                  {isLoading && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {defaultPricing ? "Update Pricing" : "Create Pricing Rules"}
                </Button>
              </div>
            </div>

            {/* Degree-Specific Pricing Overrides Section */}
            <div className="border-t pt-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-1">
                    Degree-Specific Pricing Overrides
                  </h4>
                  <p className="text-sm text-gray-500">
                    Add specific degree types that have different pricing than
                    the default
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addOverrideRow}
                >
                  + Add Degree Type Override
                </Button>
              </div>

              {overrideRows.length > 0 && (
                <>
                  <div className="grid grid-cols-12 text-sm font-medium text-gray-700 mb-3 px-2">
                    <div className="col-span-3">Degree Type</div>
                    <div className="col-span-4">In-State Cost ($)</div>
                    <div className="col-span-4">Out-of-State Cost ($)</div>
                    <div className="col-span-1">Actions</div>
                  </div>

                  <div className="space-y-3">
                    {overrideRows.map((row) => (
                      <DegreeCostOverrideRow
                        key={row.id}
                        university={university}
                        row={row}
                        selectedDegrees={selectedDegrees.filter(
                          (degree) => degree !== row.degreeType
                        )}
                        onUpdate={(updates) =>
                          updateOverrideRow(row.id, updates)
                        }
                        onRemove={() => removeOverrideRow(row.id)}
                      />
                    ))}
                  </div>
                </>
              )}

              {overrideRows.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-sm">
                    No degree-specific overrides configured
                  </p>
                  <p className="text-xs mt-1">
                    Click "Add Degree Type Override" to create pricing
                    exceptions
                  </p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>

    {/* Refetch Confirmation Dialog */}
    <AlertDialog open={showRefetchDialog} onOpenChange={setShowRefetchDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Refetch Cost Per Credit Pricing with AI?</AlertDialogTitle>
          <AlertDialogDescription>
            This will update the default cost per credit pricing for{" "}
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
};

export default CostPerCreditTab;
