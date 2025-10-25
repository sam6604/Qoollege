"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import Loader from "@/components/ui/loader";
import type { PreferencesState } from "@/types/preferences";

interface FinancialTabProps {
  preferences: PreferencesState["financialData"];
  updatePreferences: <K extends keyof PreferencesState>(
    section: K,
    field: keyof PreferencesState[K],
    value: PreferencesState[K][keyof PreferencesState[K]]
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
  isReadOnly?: boolean;
}

export default function FinancialTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
  isReadOnly = false,
}: FinancialTabProps) {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Financial Considerations</h2>
        <Button
          className="rounded-full"
          onClick={onSave}
          disabled={!hasChanges || isSaving}
        >
          {isSaving ? (
            <span className="flex items-center gap-2">
              <Loader className="size-4" /> Saving...
            </span>
          ) : hasChanges ? (
            "Save & Next"
          ) : (
            "Saved"
          )}
        </Button>
      </div>

      <p className="text-sm text-muted-foreground italic border-l-4 rounded-tl-sm rounded-bl-sm border-primary pl-3 mt-2">
        The financial data is collected for statistical purposes, it does not
        influence the recommendations.
      </p>

      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between">
            <Label htmlFor="budget" className="text-sm font-medium">
              Annual Budget
            </Label>
            <span className="text-sm text-muted-foreground font-medium">
              {preferences.budget
                ? `$${preferences.budget.toLocaleString()}`
                : "Please select a budget"}
            </span>
          </div>
          <Slider
            id="budget"
            min={10000}
            max={100000}
            step={1000}
            value={preferences.budget ? [preferences.budget] : undefined}
            onValueChange={(value) => {
              updatePreferences("financialData", "budget", value[0]);
            }}
          />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>$10,000</span>
            <span>$100,000</span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <Switch
            id="scholarships"
            className="h-5 w-9"
            checked={preferences.scholarships}
            onCheckedChange={(checked) => {
              updatePreferences("financialData", "scholarships", checked);
            }}
          />
          <Label htmlFor="scholarships" className="text-sm font-medium">
            Interested in scholarships
          </Label>
        </div>
      </div>
    </div>
  );
}
