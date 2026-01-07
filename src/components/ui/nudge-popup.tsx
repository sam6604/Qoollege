"use client";

import { AlertCircle, Check, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { PLANS, BUNDLES } from "@/config/stripe";

interface NudgePopupProps {
  isOpen: boolean;
  onClose: () => void;
  selectedGrade: string;
  onSelectBundle: () => void;
  onContinueSubscription: () => void;
}

// Helper to get bundle data by grade
const getBundleData = (grade: string) => {
  const bundleMap = {
    "9": BUNDLES.GRADE_9,
    "10": BUNDLES.GRADE_10,
    "11": BUNDLES.GRADE_11,
    "12": BUNDLES.GRADE_12,
  };
  return bundleMap[grade as keyof typeof bundleMap] || BUNDLES.GRADE_12;
};

export function NudgePopup({
  isOpen,
  onClose,
  selectedGrade,
  onSelectBundle,
  onContinueSubscription,
}: NudgePopupProps) {
  const plan = getBundleData(selectedGrade);

  if (!plan) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden rounded-2xl">
        <DialogTitle className="sr-only">Bundle Savings Offer</DialogTitle>
        <div className="p-6">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center mb-4">
              <AlertCircle className="h-8 w-8 text-white" />
            </div>
            <h3 className="text-2xl font-bold text-foreground mb-2">
              Wait! You're Missing Out
            </h3>
            <p className="text-muted-foreground">
              Save big with our bundle plan
            </p>
          </div>

          {/* Savings Comparison */}
          <div className="space-y-4 mb-6">
            {/* Single Plan */}
            <div className="p-4 bg-muted/50 rounded-xl border border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Single Year Plan
                </span>
                <Badge variant="outline" className="text-xs">
                  Current Selection
                </Badge>
              </div>
              <div className="text-2xl font-bold text-foreground">
                ${PLANS.YEARLY.price}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  /year
                </span>
              </div>
            </div>

            {/* Bundle Plan */}
            <div className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl border-2 border-primary/30 relative overflow-hidden">
              <div className="absolute top-2 right-2">
                <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 font-bold">
                  SAVE ${plan.savings}
                </Badge>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-primary">
                  {plan.name}
                </span>
              </div>
              <div className="mb-3">
                <div className="text-2xl font-bold text-foreground">
                  ${plan.price}
                  <span className="text-sm font-normal text-muted-foreground ml-1">
                    one-time
                  </span>
                </div>
                <div className="text-xs text-muted-foreground line-through">
                  Original: ${plan.originalPrice}
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-primary font-medium">
                <Check className="h-4 w-4" />
                <span>
                  {plan.gradeLabel} • {plan.duration} access
                </span>
              </div>
            </div>
          </div>

          {/* Savings Highlight */}
          <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 rounded-xl border border-green-200 dark:border-green-800 mb-6">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0 w-10 h-10 bg-green-500 rounded-full flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-bold text-green-900 dark:text-green-100">
                  You'll save ${plan.savings} with the bundle!
                </p>
                <p className="text-xs text-green-700 dark:text-green-300">
                  That's {plan.discount}% off for {plan.duration} of premium
                  access
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <Button
              onClick={onSelectBundle}
              className="w-full bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary text-primary-foreground font-bold py-3 shadow-lg hover:shadow-xl transition-all"
            >
              Switch to Bundle & Save ${plan.savings}
            </Button>
            <Button
              onClick={onContinueSubscription}
              variant="outline"
              className="w-full"
            >
              Continue with Single Year
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
