"use client";

import React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

interface GradeSelectorProps {
  value?: string | number;
  onValueChange: (value: string) => void;
  className?: string;
  error?: string;
  required?: boolean;
  label?: string;
  placeholder?: string;
}

const GRADE_OPTIONS = [
  { value: "9", label: "9th Grade" },
  { value: "10", label: "10th Grade" },
  { value: "11", label: "11th Grade" },
  { value: "12", label: "12th Grade" },
  { value: "not_a_student", label: "Not a student" },
];

export default function GradeSelector({
  value,
  onValueChange,
  className,
  error,
  required = false,
  label = "Current Grade",
  placeholder = "Select your grade",
}: GradeSelectorProps) {
  const stringValue = value ? String(value) : "";

  return (
    <div className={className}>
      {label && (
        <Label htmlFor="current-grade">
          {label} {required && <span className="text-red-500">*</span>}
        </Label>
      )}
      <Select value={stringValue} onValueChange={onValueChange}>
        <SelectTrigger
          id="current-grade"
          className={error ? "border-red-500" : ""}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {GRADE_OPTIONS.map((grade) => (
            <SelectItem key={grade.value} value={grade.value}>
              {grade.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <p className="text-sm text-red-500 mt-1">{error}</p>}
    </div>
  );
}