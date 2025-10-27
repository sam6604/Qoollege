"use client";

import { useState } from "react";
import type { ChangeType, HistoryFilters } from "@/types/university-history";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-picker";
import { format } from "date-fns";

interface HistoryFiltersProps {
  filters: HistoryFilters;
  onFiltersChange: (filters: HistoryFilters) => void;
}

const CHANGE_TYPES: ChangeType[] = [
  "UNIVERSITY_UPDATE",
  "STATUS_CHANGE",
  "PROGRAM_ADD",
  "PROGRAM_UPDATE",
  "PROGRAM_DELETE",
  "ATHLETICS_ADD",
  "ATHLETICS_UPDATE",
  "ATHLETICS_DELETE",
  "EXTRACURRICULARS_ADD",
  "EXTRACURRICULARS_UPDATE",
  "EXTRACURRICULARS_DELETE",
  "PRICING_RULE_ADD",
  "PRICING_RULE_UPDATE",
  "PRICING_RULE_DELETE",
  "FLAT_FEE_UPDATE",
  "FLAT_FEE_DELETE",
];

const getActiveFilterCount = (filters: HistoryFilters): number => {
  let count = 0;
  if (filters.changeType) count++;
  if (filters.startDate) count++;
  if (filters.endDate) count++;
  return count;
};

const formatChangeType = (changeType: ChangeType): string => {
  return changeType
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export function HistoryFilters({ filters, onFiltersChange }: HistoryFiltersProps) {
  const activeCount = getActiveFilterCount(filters);

  const handleChangeTypeChange = (value: string) => {
    onFiltersChange({
      ...filters,
      changeType: value === "ALL" ? undefined : (value as ChangeType),
    });
  };

  const handleStartDateChange = (date: Date) => {
    onFiltersChange({
      ...filters,
      startDate: format(date, "yyyy-MM-dd"),
    });
  };

  const handleEndDateChange = (date: Date) => {
    onFiltersChange({
      ...filters,
      endDate: format(date, "yyyy-MM-dd"),
    });
  };
  
  // Convert string dates to Date objects for the DatePicker
  const startDate = filters.startDate ? new Date(filters.startDate) : null;
  const endDate = filters.endDate ? new Date(filters.endDate) : null;

  const clearAll = () => {
    onFiltersChange({});
  };

  return (
    <div className="space-y-4 p-4 bg-white border rounded-lg">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Filters</h3>
        {activeCount > 0 && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{activeCount} active</Badge>
            <Button variant="ghost" size="sm" onClick={clearAll}>
              Clear all
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Change Type Filter */}
        <div className="space-y-2">
          <Label htmlFor="changeType">Change Type</Label>
          <Select
            value={filters.changeType || "ALL"}
            onValueChange={handleChangeTypeChange}
          >
            <SelectTrigger id="changeType">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Changes</SelectItem>
              {CHANGE_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {formatChangeType(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Start Date Filter */}
        <div className="space-y-2">
          <Label htmlFor="startDate">From Date</Label>
          <DatePicker
            selectedDate={startDate}
            setDateFn={handleStartDateChange}
            maxDate={endDate || new Date()}
          />
        </div>

        {/* End Date Filter */}
        <div className="space-y-2">
          <Label htmlFor="endDate">To Date</Label>
          <DatePicker
            selectedDate={endDate}
            setDateFn={handleEndDateChange}
            maxDate={new Date()}
          />
        </div>
      </div>

      {/* Active Filters Display */}
      {activeCount > 0 && (
        <div className="flex flex-wrap gap-2 pt-2">
          {filters.changeType && (
            <Badge variant="secondary" className="flex items-center gap-1">
              {formatChangeType(filters.changeType)}
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0 hover:bg-transparent"
                onClick={() => handleChangeTypeChange("ALL")}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
          {filters.startDate && (
            <Badge variant="secondary" className="flex items-center gap-1">
              From: {filters.startDate}
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0 hover:bg-transparent"
                onClick={() => onFiltersChange({ ...filters, startDate: undefined })}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
          {filters.endDate && (
            <Badge variant="secondary" className="flex items-center gap-1">
              To: {filters.endDate}
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0 hover:bg-transparent"
                onClick={() => onFiltersChange({ ...filters, endDate: undefined })}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}

