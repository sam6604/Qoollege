"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import toast from "react-hot-toast";
import type { University } from "@/types/admin-universtiy";
import type { FlatFeePricingRule } from "@/types/pricing";
import { upsertDefaultFlatFeePricing } from "@/lib/actions/admin/pricing";

interface DefaultPricingSectionProps {
  university: University;
  defaultRule: FlatFeePricingRule | null | undefined;
  onRuleChange: () => void;
  isLoading: boolean;
}

export function DefaultPricingSection({
  university,
  defaultRule,
  onRuleChange,
  isLoading,
}: DefaultPricingSectionProps) {
  const [inStateFee, setInStateFee] = useState<string>("");
  const [outOfStateFee, setOutOfStateFee] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<{
    inStateFee?: string;
    outOfStateFee?: string;
  }>({});

  // Update form values when defaultRule changes
  useEffect(() => {
    if (defaultRule) {
      setInStateFee(defaultRule.flat_fee_in_state?.toString() || "");
      setOutOfStateFee(defaultRule.flat_fee_out_of_state?.toString() || "");
    } else {
      setInStateFee("");
      setOutOfStateFee("");
    }
  }, [defaultRule]);

  const validateForm = () => {
    const newErrors: typeof errors = {};

    const inStateFeeNum = parseFloat(inStateFee);
    if (!inStateFee || isNaN(inStateFeeNum) || inStateFeeNum < 0) {
      newErrors.inStateFee = "Please enter a valid positive number";
    }

    const outOfStateFeeNum = parseFloat(outOfStateFee);
    if (!outOfStateFee || isNaN(outOfStateFeeNum) || outOfStateFeeNum < 0) {
      newErrors.outOfStateFee = "Please enter a valid positive number";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      const data = {
        university_id: university.id,
        flat_fee_in_state: parseFloat(inStateFee),
        flat_fee_out_of_state: parseFloat(outOfStateFee),
      };

      // Use upsert method which handles both create and update
      await upsertDefaultFlatFeePricing(data);
      toast.success("Default flat fee pricing saved successfully");

      onRuleChange();
      setErrors({});
    } catch (error) {
      console.error("Failed to save default pricing rule:", error);
      toast.error("Failed to save default flat fee pricing");
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges = () => {
    if (!defaultRule) {
      return inStateFee !== "" || outOfStateFee !== "";
    }
    return (
      parseFloat(inStateFee || "0") !== (defaultRule.flat_fee_in_state || 0) ||
      parseFloat(outOfStateFee || "0") !==
        (defaultRule.flat_fee_out_of_state || 0)
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Default Flat Fee Pricing</CardTitle>
          {defaultRule && (
            <Badge variant="secondary" className="bg-green-100 text-green-800">
              Active
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Set default flat fee pricing that applies to all programs unless
          overridden by degree-specific rules.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="inStateFee">In-State Fee ($)</Label>
            <Input
              id="inStateFee"
              type="number"
              min="0"
              step="0.01"
              placeholder="18000"
              value={inStateFee}
              onChange={(e) => setInStateFee(e.target.value)}
              className={errors.inStateFee ? "border-red-500" : ""}
            />
            {errors.inStateFee && (
              <p className="text-xs text-red-500">{errors.inStateFee}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="outOfStateFee">Out-of-State Fee ($)</Label>
            <Input
              id="outOfStateFee"
              type="number"
              min="0"
              step="0.01"
              placeholder="32000"
              value={outOfStateFee}
              onChange={(e) => setOutOfStateFee(e.target.value)}
              className={errors.outOfStateFee ? "border-red-500" : ""}
            />
            {errors.outOfStateFee && (
              <p className="text-xs text-red-500">{errors.outOfStateFee}</p>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            onClick={handleSave}
            disabled={isSaving || isLoading || !hasChanges()}
            className="min-w-[100px]"
          >
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
