"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Calculator,
  DollarSign,
  Settings,
  CheckCircle,
  AlertTriangle
} from "lucide-react";
import { HelpButton } from "@/components/admin/universities/help/HelpButton";
import type { University, PricingOverride } from "@/types/admin-universtiy";
import { PricingType } from "@/types/pricing";

interface CostPerCreditSummaryProps {
  university: University;
  inStateCostPerCredit: number | null;
  outOfStateCostPerCredit: number | null;
  overridePricingData: PricingOverride[] | null;
  onHelpClick?: () => void;
}

export function CostPerCreditSummary({
  university,
  inStateCostPerCredit,
  outOfStateCostPerCredit,
  overridePricingData,
  onHelpClick,
}: CostPerCreditSummaryProps) {
  // Get credit-based programs
  const creditBasedPrograms = university.programs?.filter(
    (program) => program.pricing_type === PricingType.CREDIT_BASED
  ) || [];

  const totalCreditPrograms = creditBasedPrograms.length;

  // Check which programs have valid credits
  const programsWithCredits = creditBasedPrograms.filter(p =>
    p.credits !== null && p.credits !== undefined && p.credits > 0
  ).length;

  const programsWithoutCredits = totalCreditPrograms - programsWithCredits;

  // Check default pricing configuration
  const hasDefaultPricing = inStateCostPerCredit !== null && outOfStateCostPerCredit !== null;

  // Count degree-specific overrides
  const overrideCount = overridePricingData?.length || 0;

  // Calculate total credits across all credit-based programs
  const totalCredits = creditBasedPrograms.reduce((sum, p) => sum + (p.credits || 0), 0);
  const avgCredits = totalCreditPrograms > 0 ? Math.round(totalCredits / totalCreditPrograms) : 0;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <Card className="bg-slate-50 border-slate-200">
      <CardContent className="py-3">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          {onHelpClick && (
            <HelpButton onClick={onHelpClick} />
          )}
          {/* Credit-Based Programs Count */}
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-blue-600" />
            <span className="text-blue-700">Credit-Based Programs:</span>
            <Badge variant="secondary" className="text-blue-800">{totalCreditPrograms}</Badge>
          </div>

          {/* Program Status */}
          {totalCreditPrograms > 0 && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <CheckCircle className="h-3 w-3 text-green-600" />
                <span className="text-green-700">With Credits:</span>
                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                  {programsWithCredits}
                </Badge>
              </div>
              {programsWithoutCredits > 0 && (
                <div className="flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3 text-amber-500" />
                  <span className="text-amber-700">Missing Credits:</span>
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-xs">
                    {programsWithoutCredits}
                  </Badge>
                </div>
              )}
            </div>
          )}

          {/* Credits Info */}
          {totalCredits > 0 && (
            <>
              <div className="h-4 w-px bg-slate-300" />
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Total Credits:</span>
                <Badge variant="outline" className="text-slate-700">{totalCredits}</Badge>
              </div>
              {avgCredits > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-600">Avg:</span>
                  <Badge variant="outline" className="text-slate-700">{avgCredits}</Badge>
                </div>
              )}
            </>
          )}

          {/* Pricing Configuration */}
          {totalCreditPrograms > 0 && (
            <>
              <div className="h-4 w-px bg-slate-300" />

              {/* Default Pricing */}
              {hasDefaultPricing ? (
                <div className="flex items-center gap-1">
                  <DollarSign className="h-3 w-3 text-green-600" />
                  <span className="text-green-700">Default:</span>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                    {formatCurrency(inStateCostPerCredit!)} / {formatCurrency(outOfStateCostPerCredit!)}
                  </Badge>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3 text-amber-500" />
                  <span className="text-amber-700">No Default Pricing</span>
                </div>
              )}

              {/* Overrides */}
              {overrideCount > 0 && (
                <div className="flex items-center gap-1">
                  <Settings className="h-3 w-3 text-orange-600" />
                  <span className="text-orange-700">Overrides:</span>
                  <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 text-xs">
                    {overrideCount} degree{overrideCount > 1 ? 's' : ''}
                  </Badge>
                </div>
              )}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}