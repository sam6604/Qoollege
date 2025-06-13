"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Trash2 } from "lucide-react";
import { JsonBuilder } from "./json-builder";
import { JsonArrayEditor } from "./json-array-editor";
import toast from "react-hot-toast";

type FieldType = "text" | "number" | "boolean" | "list" | "collection";

interface JsonFieldRendererProps {
  fieldKey: string; // The key as known by the parent (JsonBuilder)
  fieldValue: any;
  onKeyChange: (oldKey: string, newKey: string) => boolean; // Parent validates and returns true if accepted
  onValueChange: (key: string, value: any) => void;
  onDelete: (key: string) => void;
}

const determineType = (value: any): FieldType => {
  if (Array.isArray(value)) return "list";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (typeof value === "object" && value !== null) return "collection";
  return "text";
};

const convertValue = (value: any, type: FieldType) => {
  switch (type) {
    case "text":
      return String(value ?? ""); // Ensure it's a string, handle null/undefined
    case "number":
      const num = Number(value);
      return isNaN(num) ? 0 : num; // Ensure it's a valid number
    case "boolean":
      return value === "true" || value === true;
    case "list":
      return [];
    case "collection":
      return {};
    default:
      return value;
  }
};

export const JsonFieldRenderer: React.FC<JsonFieldRendererProps> = ({
  fieldKey,
  fieldValue,
  onKeyChange,
  onValueChange,
  onDelete,
}) => {
  const type = determineType(fieldValue);
  const [currentKey, setCurrentKey] = React.useState(fieldKey);

  // Effect to synchronize local currentKey if fieldKey prop changes (e.g., parent accepted a change or renamed it)
  React.useEffect(() => {
    setCurrentKey(fieldKey);
  }, [fieldKey]);

  const handleLocalKeyInputChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setCurrentKey(e.target.value);
  };

  const handleLocalKeyInputBlur = () => {
    const trimmedNewKey = currentKey.trim();

    if (trimmedNewKey === "") {
      toast.error("Field name cannot be empty.");
      setCurrentKey(fieldKey); // Revert to original key
      return;
    }

    if (trimmedNewKey !== fieldKey) {
      const accepted = onKeyChange(fieldKey, trimmedNewKey);
      if (!accepted) {
        // Parent rejected the change (e.g., duplicate key), revert local state
        setCurrentKey(fieldKey);
      }
      // If accepted, parent will update its state, fieldKey prop will change,
      // and the useEffect above will sync currentKey.
    }
    // If trimmedNewKey === fieldKey, no actual change, do nothing.
  };

  const handleTypeChange = (newType: FieldType) => {
    if (newType !== type) {
      const newValue = convertValue(fieldValue, newType);
      // Use fieldKey (the committed key) for onValueChange
      onValueChange(fieldKey, newValue);
    }
  };

  const renderValueInput = () => {
    switch (type) {
      case "text":
        return (
          <Input
            value={String(fieldValue ?? "")}
            onChange={(e) => onValueChange(fieldKey, e.target.value)}
            placeholder="Enter text"
          />
        );
      case "number":
        return (
          <Input
            type="number"
            value={String(fieldValue ?? 0)}
            onChange={(e) => {
              const num = Number.parseFloat(e.target.value);
              onValueChange(fieldKey, isNaN(num) ? fieldValue : num); // Keep old value if parse fails
            }}
            placeholder="Enter a number"
          />
        );
      case "boolean":
        return (
          <Switch
            checked={!!fieldValue}
            onCheckedChange={(checked) => onValueChange(fieldKey, checked)}
          />
        );
      case "list":
        return (
          <JsonArrayEditor
            value={Array.isArray(fieldValue) ? fieldValue : []}
            onChange={(newValue) => onValueChange(fieldKey, newValue)}
          />
        );
      case "collection":
        return (
          <JsonBuilder
            value={
              typeof fieldValue === "object" &&
              fieldValue !== null &&
              !Array.isArray(fieldValue)
                ? fieldValue
                : {}
            }
            onChange={(newValue) => onValueChange(fieldKey, newValue)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex items-start gap-2 p-2 border rounded-md bg-background">
      <div className="space-y-2 flex-grow">
        <div className="flex items-center gap-2">
          <Input
            value={currentKey} // Use local state for display and editing
            onChange={handleLocalKeyInputChange} // Update local state on each keystroke
            onBlur={handleLocalKeyInputBlur} // Commit change to parent on blur
            placeholder="Field Name"
            className="font-semibold"
          />
          <Select
            value={type}
            onValueChange={(v) => handleTypeChange(v as FieldType)}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Text</SelectItem>
              <SelectItem value="number">Number</SelectItem>
              <SelectItem value="boolean">Yes/No</SelectItem>
              <SelectItem value="list">List</SelectItem>
              <SelectItem value="collection">Collection</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="pl-4">{renderValueInput()}</div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onDelete(fieldKey)}
        aria-label={`Delete field ${fieldKey}`}
      >
        <Trash2 className="h-4 w-4 text-red-500" />
      </Button>
    </div>
  );
};
