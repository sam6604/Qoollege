"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import type { University } from "@/types/admin-universtiy";
import type { FlatFeePricingRule } from "@/types/pricing";
import { FlatFeeOverrideRow } from "./FlatFeeOverrideRow";
import { DEGREE_TYPES, getDisplayName } from "@/constants/degree-types";

interface DegreeOverridesSectionProps {
  university: University;
  overrides: FlatFeePricingRule[];
  onOverridesChange: () => void;
  isLoading: boolean;
}

interface NewOverrideRow {
  id: string;
  degreeType: string;
  inStateFee: number | null;
  outOfStateFee: number | null;
  isNew: boolean;
}

export function DegreeOverridesSection({
  university,
  overrides,
  onOverridesChange,
  isLoading,
}: DegreeOverridesSectionProps) {
  const [newRows, setNewRows] = useState<NewOverrideRow[]>([]);

  // Convert API overrides to display format
  const existingOverrides = overrides.map((override) => ({
    id: override.id,
    degreeType: getDisplayName(override.designation || ""),
    inStateFee: override.flat_fee_in_state,
    outOfStateFee: override.flat_fee_out_of_state,
    isNew: false,
    originalRule: override,
  }));

  // Get list of already selected degree types
  const selectedDegreeTypes = [
    ...existingOverrides.map((override) => override.degreeType),
    ...newRows.map((row) => row.degreeType),
  ].filter(Boolean);

  const addNewRow = () => {
    const newRow: NewOverrideRow = {
      id: `new-${Date.now()}`,
      degreeType: "",
      inStateFee: null,
      outOfStateFee: null,
      isNew: true,
    };
    setNewRows((prev) => [...prev, newRow]);
  };

  const removeNewRow = (id: string) => {
    setNewRows((prev) => prev.filter((row) => row.id !== id));
  };

  const updateNewRow = (id: string, updates: Partial<NewOverrideRow>) => {
    setNewRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...updates } : row))
    );
  };

  const handleOverrideSuccess = () => {
    // Remove any new rows that were successfully saved
    setNewRows([]);
    onOverridesChange();
  };

  const allRows = [...existingOverrides, ...newRows];
  const availableDegreeTypes = DEGREE_TYPES.filter(
    (degree) => !selectedDegreeTypes.includes(degree.display)
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Degree-Specific Overrides</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Create specific flat fee pricing rules for different degree types.
            </p>
          </div>
          <Button
            onClick={addNewRow}
            disabled={isLoading || availableDegreeTypes.length === 0}
            size="sm"
            className="flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Add Override
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {allRows.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>No degree-specific overrides configured.</p>
            <p className="text-sm mt-1">
              Add overrides to set different pricing for specific degree types.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 text-sm font-medium text-muted-foreground border-b pb-2">
              <div className="col-span-4">Degree Type</div>
              <div className="col-span-3">In-State Fee</div>
              <div className="col-span-3">Out-of-State Fee</div>
              <div className="col-span-2">Actions</div>
            </div>

            {/* Existing Overrides */}
            {existingOverrides.map((override) => (
              <FlatFeeOverrideRow
                key={override.id}
                university={university}
                override={override}
                selectedDegrees={selectedDegreeTypes}
                onSuccess={handleOverrideSuccess}
                isExisting={true}
              />
            ))}

            {/* New Rows */}
            {newRows.map((row) => (
              <FlatFeeOverrideRow
                key={row.id}
                university={university}
                override={row}
                selectedDegrees={selectedDegreeTypes}
                onSuccess={handleOverrideSuccess}
                onRemove={() => removeNewRow(row.id)}
                isExisting={false}
              />
            ))}
          </div>
        )}

        {availableDegreeTypes.length === 0 && allRows.length > 0 && (
          <p className="text-xs text-muted-foreground mt-4 text-center">
            All degree types have been configured.
          </p>
        )}
      </CardContent>
    </Card>
  );
}