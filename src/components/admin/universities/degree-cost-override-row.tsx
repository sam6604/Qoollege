"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { University } from "@/types/admin-universtiy";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { DEGREE_TYPES, getApiValue } from "@/constants/degree-types";
import type { DesignationType } from "@/types/pricing";
import {
  upsertCPCPricingOverride,
  deleteCPCPricingOverride,
} from "@/lib/actions/admin/pricing";
import { useRouter } from "next/navigation";

interface OverrideRow {
  id: number;
  degreeType: string;
  inStateCost: number | null;
  outOfStateCost: number | null;
  isExisting?: boolean;
}

interface DegreeCostOverrideRowProps {
  university: University;
  row: OverrideRow;
  onUpdate: (updates: Partial<OverrideRow>) => void;
  onRemove: () => void;
  selectedDegrees?: string[]; // List of already selected degrees from other rows
}

export default function DegreeCostOverrideRow({
  row,
  onUpdate,
  onRemove,
  selectedDegrees = [],
  university,
}: DegreeCostOverrideRowProps) {
  const router = useRouter();

  // Local state for editing
  const [isEditing, setIsEditing] = useState(!row.degreeType); // Start in edit mode if no degree selected
  const [localDegreeType, setLocalDegreeType] = useState(row.degreeType);
  const [localInStateCost, setLocalInStateCost] = useState<string>(
    row.inStateCost?.toString() || ""
  );
  const [localOutOfStateCost, setLocalOutOfStateCost] = useState<string>(
    row.outOfStateCost?.toString() || ""
  );
  const [errors, setErrors] = useState<{
    degreeType?: string;
    inStateCost?: string;
    outOfStateCost?: string;
  }>({});
  const [isLoading, setIsLoading] = useState(false);

  // Update local state when row prop changes
  useEffect(() => {
    setLocalDegreeType(row.degreeType);
    setLocalInStateCost(row.inStateCost?.toString() || "");
    setLocalOutOfStateCost(row.outOfStateCost?.toString() || "");
  }, [row.degreeType, row.inStateCost, row.outOfStateCost]);

  const validateForm = () => {
    const newErrors: typeof errors = {};

    if (!localDegreeType) {
      newErrors.degreeType = "Please select a degree type";
    }

    const inStateCostNum = Number.parseFloat(localInStateCost);
    if (!localInStateCost || isNaN(inStateCostNum) || inStateCostNum < 0) {
      newErrors.inStateCost = "Please enter a valid positive number";
    }

    const outOfStateCostNum = Number.parseFloat(localOutOfStateCost);
    if (
      !localOutOfStateCost ||
      isNaN(outOfStateCostNum) ||
      outOfStateCostNum < 0
    ) {
      newErrors.outOfStateCost = "Please enter a valid positive number";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      // Use upsert server action (handles both create and update)
      await upsertCPCPricingOverride(
        university.id,
        getApiValue(localDegreeType) as DesignationType,
        Number.parseFloat(localInStateCost),
        Number.parseFloat(localOutOfStateCost)
      );

      toast.success(
        `Degree override ${row.isExisting ? "updated" : "created"} successfully`
      );

      const updates: Partial<OverrideRow> = {
        degreeType: localDegreeType,
        inStateCost: Number.parseFloat(localInStateCost),
        outOfStateCost: Number.parseFloat(localOutOfStateCost),
        isExisting: true,
      };

      onUpdate(updates);
      setIsEditing(false);
      setErrors({});

      // Refresh data
      router.refresh();
    } catch (error) {
      console.error("Failed to save override:", error);
      toast.error("Failed to save degree override");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!row.isExisting) {
      // For new rows, just remove from UI
      onRemove();
      return;
    }

    setIsLoading(true);
    try {
      await deleteCPCPricingOverride(
        university.id,
        getApiValue(row.degreeType) as DesignationType
      );

      toast.success("Degree override deleted successfully");
      onRemove();

      // Refresh data
      router.refresh();
    } catch (error) {
      console.error("Failed to delete override:", error);
      toast.error("Failed to delete degree override");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    // Reset to original values
    setLocalDegreeType(row.degreeType);
    setLocalInStateCost(row.inStateCost?.toString() || "");
    setLocalOutOfStateCost(row.outOfStateCost?.toString() || "");
    setErrors({});

    // If this was a new row (no degree type), remove it
    if (!row.degreeType) {
      onRemove();
    } else {
      setIsEditing(false);
    }
  };

  const handleEdit = () => {
    setIsEditing(true);
    setErrors({});
  };

  // Filter out already selected degrees, but allow the current row's degree
  const availableDegrees = DEGREE_TYPES.filter(
    (degree) =>
      !selectedDegrees.includes(degree.display) ||
      degree.display === row.degreeType
  );

  if (isEditing) {
    return (
      <div className="flex items-start gap-4 border border-gray-200 rounded-lg p-3 bg-gray-50">
        <div className="flex-1 space-y-1">
          <Select value={localDegreeType} onValueChange={setLocalDegreeType}>
            <SelectTrigger
              className={`w-full ${errors.degreeType ? "border-red-500" : ""}`}
            >
              <SelectValue placeholder="Select degree type" />
            </SelectTrigger>
            <SelectContent>
              {availableDegrees.map((degree) => (
                <SelectItem key={degree.apiValue} value={degree.display}>
                  {degree.display}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.degreeType && (
            <p className="text-xs text-red-500">{errors.degreeType}</p>
          )}
        </div>

        <div className="flex-1 space-y-1">
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="In-state cost"
            value={localInStateCost}
            onChange={(e) => setLocalInStateCost(e.target.value)}
            className={errors.inStateCost ? "border-red-500" : ""}
          />
          {errors.inStateCost && (
            <p className="text-xs text-red-500">{errors.inStateCost}</p>
          )}
        </div>

        <div className="flex-1 space-y-1">
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Out-of-state cost"
            value={localOutOfStateCost}
            onChange={(e) => setLocalOutOfStateCost(e.target.value)}
            className={errors.outOfStateCost ? "border-red-500" : ""}
          />
          {errors.outOfStateCost && (
            <p className="text-xs text-red-500">{errors.outOfStateCost}</p>
          )}
        </div>

        <div className="flex gap-2 shrink-0">
          <Button
            onClick={handleSave}
            disabled={isLoading}
            size="sm"
            title="Save"
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Saving...
              </>
            ) : (
              <>Save</>
            )}
          </Button>
          <Button
            variant="ghost"
            onClick={handleCancel}
            disabled={isLoading}
            size="sm"
            title="Cancel"
          >
            Close
          </Button>
        </div>
      </div>
    );
  }

  // Display mode
  return (
    <div className="flex items-center gap-4 border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
      <div className="flex-1">
        <span className="text-sm font-medium">{row.degreeType}</span>
      </div>

      <div className="flex-1">
        <span className="text-sm">
          ${row.inStateCost?.toFixed(2) || "0.00"}
        </span>
      </div>

      <div className="flex-1">
        <span className="text-sm">
          ${row.outOfStateCost?.toFixed(2) || "0.00"}
        </span>
      </div>

      <div className="flex gap-2 shrink-0">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleEdit}
          disabled={isLoading}
          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
          title="Edit"
        >
          Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDelete}
          disabled={isLoading}
          title="Delete"
        >
          Delete
        </Button>
      </div>
    </div>
  );
}
