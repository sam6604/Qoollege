"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import toast from "react-hot-toast";
import type { University } from "@/types/admin-universtiy";
import type { FlatFeePricingRule, DesignationType } from "@/types/pricing";
import {
  upsertFlatFeePricingOverride,
  deleteFlatFeePricingOverride,
} from "@/lib/actions/admin/pricing";
import {
  DEGREE_TYPES,
  getApiValue,
  getDisplayName,
} from "@/constants/degree-types";

interface OverrideRow {
  id: string;
  degreeType: string;
  inStateFee: number | null;
  outOfStateFee: number | null;
  isNew: boolean;
  originalRule?: FlatFeePricingRule;
}

interface FlatFeeOverrideRowProps {
  university: University;
  override: OverrideRow;
  selectedDegrees: string[];
  onSuccess: () => void;
  onRemove?: () => void;
  isExisting: boolean;
}

export function FlatFeeOverrideRow({
  university,
  override,
  selectedDegrees,
  onSuccess,
  onRemove,
  isExisting,
}: FlatFeeOverrideRowProps) {
  const [isEditing, setIsEditing] = useState(!override.degreeType); // Start in edit mode if no degree selected
  const [localDegreeType, setLocalDegreeType] = useState(override.degreeType);
  const [localInStateFee, setLocalInStateFee] = useState<string>(
    override.inStateFee?.toString() || ""
  );
  const [localOutOfStateFee, setLocalOutOfStateFee] = useState<string>(
    override.outOfStateFee?.toString() || ""
  );
  const [errors, setErrors] = useState<{
    degreeType?: string;
    inStateFee?: string;
    outOfStateFee?: string;
  }>({});
  const [isLoading, setIsLoading] = useState(false);

  // Update local state when override prop changes
  useEffect(() => {
    setLocalDegreeType(override.degreeType);
    setLocalInStateFee(override.inStateFee?.toString() || "");
    setLocalOutOfStateFee(override.outOfStateFee?.toString() || "");
  }, [override]);

  const validateForm = () => {
    const newErrors: typeof errors = {};

    if (!localDegreeType) {
      newErrors.degreeType = "Please select a degree type";
    }

    const inStateFeeNum = parseFloat(localInStateFee);
    if (!localInStateFee || isNaN(inStateFeeNum) || inStateFeeNum < 0) {
      newErrors.inStateFee = "Please enter a valid positive number";
    }

    const outOfStateFeeNum = parseFloat(localOutOfStateFee);
    if (
      !localOutOfStateFee ||
      isNaN(outOfStateFeeNum) ||
      outOfStateFeeNum < 0
    ) {
      newErrors.outOfStateFee = "Please enter a valid positive number";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const data = {
        university_id: university.id,
        designation: getApiValue(localDegreeType) as DesignationType,
        flat_fee_in_state: parseFloat(localInStateFee),
        flat_fee_out_of_state: parseFloat(localOutOfStateFee),
      };

      // Use upsert method which handles both create and update
      await upsertFlatFeePricingOverride(
        university.id,
        getApiValue(localDegreeType) as DesignationType,
        {
          flat_fee_in_state: data.flat_fee_in_state,
          flat_fee_out_of_state: data.flat_fee_out_of_state,
        }
      );
      toast.success("Flat fee override saved successfully");

      setIsEditing(false);
      setErrors({});
      onSuccess();
    } catch (error) {
      console.error("Failed to save flat fee override:", error);
      toast.error("Failed to save flat fee override");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!isExisting) {
      // For new rows, just remove from UI
      onRemove?.();
      return;
    }

    if (!override.originalRule) return;

    setIsLoading(true);
    try {
      await deleteFlatFeePricingOverride(
        university.id,
        getApiValue(override.degreeType) as DesignationType
      );
      toast.success("Flat fee override deleted successfully");
      onSuccess();
    } catch (error) {
      console.error("Failed to delete flat fee override:", error);
      toast.error("Failed to delete flat fee override");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    // Reset to original values
    setLocalDegreeType(override.degreeType);
    setLocalInStateFee(override.inStateFee?.toString() || "");
    setLocalOutOfStateFee(override.outOfStateFee?.toString() || "");
    setErrors({});

    // If this was a new row (no degree type), remove it
    if (!override.degreeType) {
      onRemove?.();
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
      degree.display === override.degreeType
  );

  if (isEditing) {
    return (
      <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-lg p-3 bg-gray-50">
        <div className="col-span-4 space-y-1">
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

        <div className="col-span-3 space-y-1">
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="18000"
            value={localInStateFee}
            onChange={(e) => setLocalInStateFee(e.target.value)}
            className={errors.inStateFee ? "border-red-500" : ""}
          />
          {errors.inStateFee && (
            <p className="text-xs text-red-500">{errors.inStateFee}</p>
          )}
        </div>

        <div className="col-span-3 space-y-1">
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="32000"
            value={localOutOfStateFee}
            onChange={(e) => setLocalOutOfStateFee(e.target.value)}
            className={errors.outOfStateFee ? "border-red-500" : ""}
          />
          {errors.outOfStateFee && (
            <p className="text-xs text-red-500">{errors.outOfStateFee}</p>
          )}
        </div>

        <div className="col-span-2 flex gap-2">
          <Button onClick={handleSave} disabled={isLoading} size="sm">
            {isLoading ? "..." : "Save"}
          </Button>
          <Button
            variant="ghost"
            onClick={handleCancel}
            disabled={isLoading}
            size="sm"
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  // Display mode
  return (
    <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
      <div className="col-span-4">
        <span className="text-sm font-medium">{override.degreeType}</span>
      </div>

      <div className="col-span-3">
        <span className="text-sm">
          ${override.inStateFee?.toFixed(2) || "0.00"}
        </span>
      </div>

      <div className="col-span-3">
        <span className="text-sm">
          ${override.outOfStateFee?.toFixed(2) || "0.00"}
        </span>
      </div>

      <div className="col-span-2 flex gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleEdit}
          disabled={isLoading}
          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
        >
          Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDelete}
          disabled={isLoading}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}
