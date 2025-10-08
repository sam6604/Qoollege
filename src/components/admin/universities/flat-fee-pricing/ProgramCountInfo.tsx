"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, DollarSign, Calculator, Settings, CheckCircle, AlertTriangle } from "lucide-react";
import { HelpButton } from "@/components/admin/universities/help/HelpButton";
import type { FlatFeePricingRule } from "@/types/pricing";

interface ProgramCountInfoProps {
  count: number;
  defaultRule: FlatFeePricingRule | null | undefined;
  overrides: FlatFeePricingRule[];
  onHelpClick?: () => void;
}

export function ProgramCountInfo({ count, defaultRule, overrides, onHelpClick }: ProgramCountInfoProps) {
  // Calculate auto-calculated vs manual override breakdown
  const hasDefault = !!defaultRule;
  const overrideCount = overrides.length;
  const autoCalculatedCount = hasDefault ? Math.max(0, count - overrideCount) : 0;
  const manualOverrideCount = overrideCount;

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
          {/* Flat Fee Programs Count */}
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-green-600" />
            <span className="text-green-700">Flat Fee Programs:</span>
            <Badge variant="secondary" className="text-green-800">{count}</Badge>
          </div>

          {/* Pricing Configuration */}
          {count > 0 && (
            <>
              <div className="h-4 w-px bg-slate-300" />

              {/* Default Pricing */}
              {hasDefault ? (
                <div className="flex items-center gap-1">
                  <CheckCircle className="h-3 w-3 text-green-600" />
                  <span className="text-green-700">Default:</span>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                    {formatCurrency(defaultRule.flat_fee_in_state || 0)} / {formatCurrency(defaultRule.flat_fee_out_of_state || 0)}
                  </Badge>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3 text-amber-500" />
                  <span className="text-amber-700">No Default Pricing</span>
                </div>
              )}

              {/* Auto-calculated vs Overrides */}
              {autoCalculatedCount > 0 && (
                <div className="flex items-center gap-1">
                  <Calculator className="h-3 w-3 text-green-600" />
                  <span className="text-green-700">Auto:</span>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                    {autoCalculatedCount}
                  </Badge>
                </div>
              )}

              {manualOverrideCount > 0 && (
                <div className="flex items-center gap-1">
                  <Settings className="h-3 w-3 text-orange-600" />
                  <span className="text-orange-700">Overrides:</span>
                  <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 text-xs">
                    {manualOverrideCount} degree{manualOverrideCount > 1 ? 's' : ''}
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