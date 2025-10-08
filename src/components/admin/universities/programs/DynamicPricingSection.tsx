"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Calculator, DollarSign, Info, Zap } from "lucide-react";
import { PricingType } from "@/types/pricing";
import { getApiValue } from "@/constants/degree-types";
import type { EmptyProgram, PricingOverride } from "@/types/admin-universtiy";
import type { FlatFeePricingRule } from "@/types/pricing";
import {
  getDefaultFlatFeePricing,
  getFlatFeePricingOverrides,
} from "@/lib/actions/admin/pricing";

interface DynamicPricingSectionProps {
  program: EmptyProgram;
  onProgramChange: (field: keyof EmptyProgram, value: any) => void;
  universityId: string;
  inStateCostPerCredit: number | null;
  outOfStateCostPerCredit: number | null;
  overridePricingData: PricingOverride[] | null;
  designation: string;
}

export function DynamicPricingSection({
  program,
  onProgramChange,
  universityId,
  inStateCostPerCredit,
  outOfStateCostPerCredit,
  overridePricingData,
  designation,
}: DynamicPricingSectionProps) {
  const [defaultFlatFeeRule, setDefaultFlatFeeRule] =
    useState<FlatFeePricingRule | null>(null);
  const [overridesData, setOverridesData] = useState<{
    results: FlatFeePricingRule[];
    total: number;
  } | null>(null);

  // Fetch flat fee pricing data using server actions
  useEffect(() => {
    if (!universityId || program.pricing_type !== PricingType.FLAT_FEE) {
      return;
    }

    const fetchPricingData = async () => {
      try {
        const [defaultRule, overrides] = await Promise.all([
          getDefaultFlatFeePricing(universityId),
          getFlatFeePricingOverrides(universityId),
        ]);
        setDefaultFlatFeeRule(defaultRule);
        setOverridesData(overrides);
      } catch (error) {
        console.error("Error fetching flat fee pricing data:", error);
      }
    };

    fetchPricingData();
  }, [universityId, program.pricing_type]);

  // Get the applicable flat fee values for this program
  const getApplicableFlatFee = () => {
    if (!defaultFlatFeeRule && !overridesData?.results) return null;

    const designationApiValue = getApiValue(designation);
    const override = overridesData?.results.find(
      (rule) => rule.designation === designationApiValue
    );

    if (
      override &&
      override.flat_fee_in_state !== null &&
      override.flat_fee_out_of_state !== null
    ) {
      return {
        inState: override.flat_fee_in_state,
        outOfState: override.flat_fee_out_of_state,
        source: "override",
      };
    } else if (
      defaultFlatFeeRule &&
      defaultFlatFeeRule.flat_fee_in_state !== null &&
      defaultFlatFeeRule.flat_fee_out_of_state !== null
    ) {
      return {
        inState: defaultFlatFeeRule.flat_fee_in_state,
        outOfState: defaultFlatFeeRule.flat_fee_out_of_state,
        source: "default",
      };
    }

    return null;
  };

  // Get the applicable cost per credit for this program
  const getApplicableCostPerCredit = () => {
    if (
      !inStateCostPerCredit &&
      !outOfStateCostPerCredit &&
      !overridePricingData
    )
      return null;

    const designationApiValue = getApiValue(designation);
    const override = overridePricingData?.find(
      (item) => item.designation === designationApiValue
    );

    if (
      override &&
      override.cost_per_credit_in_state !== null &&
      override.cost_per_credit_out_of_state !== null
    ) {
      return {
        inState: override.cost_per_credit_in_state,
        outOfState: override.cost_per_credit_out_of_state,
        source: "override",
      };
    } else if (
      inStateCostPerCredit !== null &&
      outOfStateCostPerCredit !== null
    ) {
      return {
        inState: inStateCostPerCredit,
        outOfState: outOfStateCostPerCredit,
        source: "default",
      };
    }

    return null;
  };

  const applicableFlatFee = getApplicableFlatFee();
  const applicableCostPerCredit = getApplicableCostPerCredit();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const renderPricingTypeSelector = () => (
    <div className="space-y-3">
      <Label className="text-sm font-medium">Pricing Type</Label>
      <Select
        value={program.pricing_type}
        onValueChange={(value) =>
          onProgramChange("pricing_type", value as PricingType)
        }
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select pricing type" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={PricingType.UNKNOWN}>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-gray-400"></div>
              <div className="flex flex-col items-start">
                <span className="font-medium">Unknown</span>
                <span className="text-xs text-muted-foreground">
                  Pricing not determined
                </span>
              </div>
            </div>
          </SelectItem>
          <SelectItem value={PricingType.CREDIT_BASED}>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-500"></div>
              <div className="flex flex-col items-start">
                <span className="font-medium">Credit-Based</span>
                <span className="text-xs text-muted-foreground">
                  Price per credit hour
                </span>
              </div>
            </div>
          </SelectItem>
          <SelectItem value={PricingType.FLAT_FEE}>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <div className="flex flex-col items-start">
                <span className="font-medium">Flat Fee</span>
                <span className="text-xs text-muted-foreground">
                  Fixed program cost
                </span>
              </div>
            </div>
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );

  const renderUnknownState = () => (
    <Alert className="mt-4">
      <Info className="h-4 w-4" />
      <AlertDescription>
        Select <strong>Credit-Based</strong> or <strong>Flat Fee</strong> to see
        pricing options and configure costs for this program.
      </AlertDescription>
    </Alert>
  );

  const renderCreditBasedFields = () => (
    <div className="mt-6 space-y-4">
      <div className="border-t pt-4">
        <div className="flex items-center gap-2 mb-4">
          <Calculator className="h-4 w-4 text-blue-600" />
          <h4 className="font-medium text-blue-900">Credit-Based Pricing</h4>
        </div>

        {/* Cost per credit information */}
        {applicableCostPerCredit ? (
          <div className="bg-blue-50 p-4 rounded-lg mb-4">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-medium text-blue-900">
                Cost per credit for this program level
              </span>
              {applicableCostPerCredit.source === "override" && (
                <Badge
                  variant="secondary"
                  className="bg-orange-100 text-orange-700"
                >
                  Override
                </Badge>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-blue-700">In-State:</span>{" "}
                <span className="font-semibold">
                  {formatCurrency(applicableCostPerCredit.inState)}
                </span>
              </div>
              <div>
                <span className="text-blue-700">Out-of-State:</span>{" "}
                <span className="font-semibold">
                  {formatCurrency(applicableCostPerCredit.outOfState)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <Alert className="mb-4">
            <Info className="h-4 w-4" />
            <AlertDescription>
              No cost per credit configured for this program level. Set up
              pricing rules in the Credit-Based Pricing tab.
            </AlertDescription>
          </Alert>
        )}

        {/* Credits input */}
        <div className="space-y-3">
          <div>
            <Label className="text-sm">Program Credits</Label>
            <Input
              type="number"
              min="0"
              step="0.5"
              value={program.credits?.toString() || ""}
              onChange={(e) =>
                onProgramChange(
                  "credits",
                  e.target.value ? Number(e.target.value) : null
                )
              }
              placeholder="Enter total program credits"
              className="mt-1"
            />
          </div>

          {program.credits && applicableCostPerCredit && (
            <div className="bg-green-50 p-3 rounded-lg border border-green-200">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-green-700">Total In-State:</span>{" "}
                  <span className="font-semibold text-green-800">
                    {formatCurrency(
                      applicableCostPerCredit.inState * program.credits
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-green-700">Total Out-of-State:</span>{" "}
                  <span className="font-semibold text-green-800">
                    {formatCurrency(
                      applicableCostPerCredit.outOfState * program.credits
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderFlatFeeFields = () => (
    <div className="mt-6 space-y-4">
      <div className="border-t pt-4">
        <div className="flex items-center gap-2 mb-4">
          <Zap className="h-4 w-4 text-green-600" />
          <h4 className="font-medium text-green-900">Flat Fee Pricing</h4>
        </div>

        {/* Auto-calculated values display */}
        {applicableFlatFee && (
          <div className="bg-green-50 p-4 rounded-lg mb-4">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="h-4 w-4 text-green-600" />
              <span className="text-sm font-medium text-green-900">
                Auto-calculated flat fee for this program level
              </span>
              {applicableFlatFee.source === "override" && (
                <Badge
                  variant="secondary"
                  className="bg-orange-100 text-orange-700"
                >
                  Override
                </Badge>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-green-700">In-State:</span>{" "}
                <span className="font-semibold">
                  {formatCurrency(applicableFlatFee.inState)}
                </span>
              </div>
              <div>
                <span className="text-green-700">Out-of-State:</span>{" "}
                <span className="font-semibold">
                  {formatCurrency(applicableFlatFee.outOfState)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Override fields */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-sm">
              Flat Fee In-State ($)
              {applicableFlatFee && (
                <span className="ml-1 text-xs text-muted-foreground">
                  (Override default)
                </span>
              )}
            </Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={program.flat_fee_in_state?.toString() || ""}
              onChange={(e) =>
                onProgramChange(
                  "flat_fee_in_state",
                  e.target.value ? parseFloat(e.target.value) : null
                )
              }
              placeholder={
                applicableFlatFee
                  ? formatCurrency(applicableFlatFee.inState)
                  : "Enter flat fee"
              }
              className={
                program.flat_fee_in_state && applicableFlatFee
                  ? "border-orange-300 focus-visible:ring-orange-500"
                  : ""
              }
            />
            {program.flat_fee_in_state && applicableFlatFee && (
              <div className="text-xs text-muted-foreground mt-1">
                <span className="line-through">
                  {formatCurrency(applicableFlatFee.inState)}
                </span>{" "}
                <span className="text-orange-600 font-medium">
                  → {formatCurrency(program.flat_fee_in_state)}
                </span>
              </div>
            )}
          </div>

          <div>
            <Label className="text-sm">
              Flat Fee Out-of-State ($)
              {applicableFlatFee && (
                <span className="ml-1 text-xs text-muted-foreground">
                  (Override default)
                </span>
              )}
            </Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={program.flat_fee_out_of_state?.toString() || ""}
              onChange={(e) =>
                onProgramChange(
                  "flat_fee_out_of_state",
                  e.target.value ? parseFloat(e.target.value) : null
                )
              }
              placeholder={
                applicableFlatFee
                  ? formatCurrency(applicableFlatFee.outOfState)
                  : "Enter flat fee"
              }
              className={
                program.flat_fee_out_of_state && applicableFlatFee
                  ? "border-orange-300 focus-visible:ring-orange-500"
                  : ""
              }
            />
            {program.flat_fee_out_of_state && applicableFlatFee && (
              <div className="text-xs text-muted-foreground mt-1">
                <span className="line-through">
                  {formatCurrency(applicableFlatFee.outOfState)}
                </span>{" "}
                <span className="text-orange-600 font-medium">
                  → {formatCurrency(program.flat_fee_out_of_state)}
                </span>
              </div>
            )}
          </div>
        </div>

        {!applicableFlatFee && (
          <Alert className="mt-4">
            <Info className="h-4 w-4" />
            <AlertDescription>
              No default flat fee configured. Set up default pricing in the Flat
              Fee Pricing tab or enter values manually above.
            </AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {renderPricingTypeSelector()}

      {program.pricing_type === PricingType.UNKNOWN && renderUnknownState()}
      {program.pricing_type === PricingType.CREDIT_BASED &&
        renderCreditBasedFields()}
      {program.pricing_type === PricingType.FLAT_FEE && renderFlatFeeFields()}
    </div>
  );
}
