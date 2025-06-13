"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { JsonFieldRenderer } from "./json-field-renderer";
import toast from "react-hot-toast"; // Import toast

interface JsonBuilderProps {
  value: Record<string, any>;
  onChange: (newValue: Record<string, any>) => void;
}

export const JsonBuilder: React.FC<JsonBuilderProps> = ({
  value,
  onChange,
}) => {
  const handleKeyChange = React.useCallback(
    (oldKey: string, newKey: string): boolean => {
      // Return boolean
      if (oldKey === newKey) return true; // No change, considered accepted

      if (newKey.trim() === "") {
        // Should be caught by child, but double check
        toast.error("Field name cannot be empty.");
        return false;
      }

      if (newKey in value) {
        toast.error(`Field name "${newKey}" already exists.`);
        return false; // Change rejected
      }

      const { [oldKey]: val, ...rest } = value;
      onChange({ ...rest, [newKey]: val });
      return true; // Change accepted
    },
    [value, onChange]
  );

  const handleValueChange = React.useCallback(
    (key: string, newValue: any) => {
      onChange({ ...value, [key]: newValue });
    },
    [value, onChange]
  );

  const handleDelete = React.useCallback(
    (key: string) => {
      const { [key]: _, ...rest } = value;
      onChange(rest);
    },
    [value, onChange]
  );

  const handleAddField = () => {
    let newFieldKey = "newField";
    let count = 0;
    // Ensure the new key is unique
    while (`${newFieldKey}${count || ""}` in value) {
      count++;
    }
    newFieldKey = `${newFieldKey}${count || ""}`;
    onChange({ ...value, [newFieldKey]: "" }); // Default to empty string for new fields
  };

  return (
    <div className="space-y-3 p-2 border rounded-lg bg-slate-50 dark:bg-slate-900">
      <div className="space-y-2">
        {Object.entries(value).map(([key, val]) => (
          <JsonFieldRenderer
            key={key} // Crucial: React uses this to identify component instances
            fieldKey={key}
            fieldValue={val}
            onKeyChange={handleKeyChange}
            onValueChange={handleValueChange}
            onDelete={handleDelete}
          />
        ))}
      </div>
      <Button
        onClick={handleAddField}
        variant="outline"
        size="sm"
        className="flex items-center gap-1"
      >
        <Plus className="h-4 w-4" /> Add Field
      </Button>
    </div>
  );
};
