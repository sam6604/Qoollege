"use client";

import type React from "react";

import { useState, useEffect } from "react";
import { Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { UniversityFilterParams } from "@/types/university";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";
import { useTransition } from "react";

interface UniversityFiltersProps {
  currentFilters: UniversityFilterParams;
  onApplyFilters: (filters: UniversityFilterParams) => void;
}

// All US states and territories
const allStates = [
  { value: "AL", label: "Alabama" },
  { value: "AK", label: "Alaska" },
  { value: "AZ", label: "Arizona" },
  { value: "AR", label: "Arkansas" },
  { value: "CA", label: "California" },
  { value: "CO", label: "Colorado" },
  { value: "CT", label: "Connecticut" },
  { value: "DE", label: "Delaware" },
  { value: "DC", label: "District of Columbia" },
  { value: "FL", label: "Florida" },
  { value: "GA", label: "Georgia" },
  { value: "HI", label: "Hawaii" },
  { value: "ID", label: "Idaho" },
  { value: "IL", label: "Illinois" },
  { value: "IN", label: "Indiana" },
  { value: "IA", label: "Iowa" },
  { value: "KS", label: "Kansas" },
  { value: "KY", label: "Kentucky" },
  { value: "LA", label: "Louisiana" },
  { value: "ME", label: "Maine" },
  { value: "MD", label: "Maryland" },
  { value: "MA", label: "Massachusetts" },
  { value: "MI", label: "Michigan" },
  { value: "MN", label: "Minnesota" },
  { value: "MS", label: "Mississippi" },
  { value: "MO", label: "Missouri" },
  { value: "MT", label: "Montana" },
  { value: "NE", label: "Nebraska" },
  { value: "NV", label: "Nevada" },
  { value: "NH", label: "New Hampshire" },
  { value: "NJ", label: "New Jersey" },
  { value: "NM", label: "New Mexico" },
  { value: "NY", label: "New York" },
  { value: "NC", label: "North Carolina" },
  { value: "ND", label: "North Dakota" },
  { value: "OH", label: "Ohio" },
  { value: "OK", label: "Oklahoma" },
  { value: "OR", label: "Oregon" },
  { value: "PA", label: "Pennsylvania" },
  { value: "RI", label: "Rhode Island" },
  { value: "SC", label: "South Carolina" },
  { value: "SD", label: "South Dakota" },
  { value: "TN", label: "Tennessee" },
  { value: "TX", label: "Texas" },
  { value: "UT", label: "Utah" },
  { value: "VT", label: "Vermont" },
  { value: "VA", label: "Virginia" },
  { value: "WA", label: "Washington" },
  { value: "WV", label: "West Virginia" },
  { value: "WI", label: "Wisconsin" },
  { value: "WY", label: "Wyoming" },
];

// Default filter values
const defaultFilters: UniversityFilterParams = {
  name_search: "",
  min_act_score: 0,
  max_act_score: 36,
  min_admission_rate: 0,
  max_admission_rate: 1,
  min_sat_score: 400,
  max_sat_score: 1600,
  // min_student_population: 0,
  // max_student_population: 99999,
  min_graduation_rate: 0,
  max_graduation_rate: 1,
  min_cgpa_score: 0,
  max_cgpa_score: 4.0,
  ownership_type: "",
  state: "",
  limit: 10,
  skip: 0,
};

export function UniversityFilters({
  currentFilters,
  onApplyFilters,
}: UniversityFiltersProps) {
  // Local state for filters that will be applied on submit
  const [filters, setFilters] = useState<UniversityFilterParams>({
    ...defaultFilters,
    ...currentFilters,
  });

  // Loading state for filter application
  const [isApplying, setIsApplying] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [stateSearch, setStateSearch] = useState("");
  const [showStateDropdown, setShowStateDropdown] = useState(false);

  // Filter states based on search
  const filteredStates = allStates.filter(state =>
    state.label.toLowerCase().includes(stateSearch.toLowerCase()) ||
    state.value.toLowerCase().includes(stateSearch.toLowerCase())
  );

  // Get selected state for display
  const selectedState = allStates.find(state => state.value === filters.state);

  // Update local filters when currentFilters change
  useEffect(() => {
    setFilters({ ...defaultFilters, ...currentFilters });
    setIsApplying(false);
  }, [currentFilters]);

  // Check if filters have been modified from default
  const isFiltersModified = () => {
    return (
      filters.name_search !== defaultFilters.name_search ||
      filters.min_act_score !== defaultFilters.min_act_score ||
      filters.max_act_score !== defaultFilters.max_act_score ||
      filters.min_admission_rate !== defaultFilters.min_admission_rate ||
      filters.max_admission_rate !== defaultFilters.max_admission_rate ||
      filters.min_sat_score !== defaultFilters.min_sat_score ||
      filters.max_sat_score !== defaultFilters.max_sat_score ||
      // filters.min_student_population !==
      //   defaultFilters.min_student_population ||
      // filters.max_student_population !==
      //   defaultFilters.max_student_population ||
      filters.min_graduation_rate !== defaultFilters.min_graduation_rate ||
      filters.max_graduation_rate !== defaultFilters.max_graduation_rate ||
      filters.min_cgpa_score !== defaultFilters.min_cgpa_score ||
      filters.max_cgpa_score !== defaultFilters.max_cgpa_score ||
      filters.ownership_type !== defaultFilters.ownership_type ||
      filters.state !== defaultFilters.state
    );
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters({ ...filters, name_search: e.target.value });
  };

  const handleRangeChange = (
    key: keyof UniversityFilterParams,
    value: number
  ) => {
    setFilters({
      ...filters,
      [key]: value,
    });
  };

  const handleSchoolTypeChange = (type: string, checked: boolean) => {
    setFilters({
      ...filters,
      ownership_type: checked ? type : "",
    });
  };

  const handleStateChange = (state: string) => {
    setFilters({
      ...filters,
      state: state,
    });
    setShowStateDropdown(false);
    setStateSearch("");
  };

  const clearStateSelection = () => {
    setFilters({
      ...filters,
      state: "",
    });
  };

  const resetFilters = () => {
    setIsApplying(true);
    startTransition(() => {
      // Keep the pagination limit but reset all other filters
      const resetFilters = {
        ...defaultFilters,
        limit: filters.limit,
      };
      setFilters(resetFilters);
      onApplyFilters(resetFilters);
    });
  };

  const applyFilters = () => {
    setIsApplying(true);
    startTransition(() => {
      // Preserve the limit from current filters
      onApplyFilters({
        ...filters,
        skip: 0, // Reset to first page when applying new filters
      });
    });
  };

  return (
    <div className="flex flex-col h-full bg-card/30 backdrop-blur-sm border-l border-border/50 relative">
      {/* Loading overlay */}
      {(isApplying || isPending) && (
        <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-50 flex items-center justify-center rounded-lg">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Applying filters...</p>
          </div>
        </div>
      )}
      
      {/* Sticky header with buttons at the top */}
      <div className="sticky top-0 bg-card/95 backdrop-blur-sm border-b border-border/50 p-4 z-10">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-primary"></div>
            <h3 className="text-lg font-semibold text-foreground">Filters</h3>
          </div>

          {/* Apply and Reset Filters buttons */}
          <div className="flex gap-2">
            <Button 
              className="flex-1 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-md hover:shadow-lg transition-all duration-200" 
              onClick={applyFilters}
              disabled={isApplying || isPending}
            >
              {(isApplying || isPending) ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Applying...
                </>
              ) : (
                "Apply Filters"
              )}
            </Button>

            {isFiltersModified() && (
              <Button
                variant="outline"
                size="default"
                onClick={resetFilters}
                className="flex-1 rounded-xl border-border/50 hover:bg-muted/50 transition-all duration-200"
                disabled={isApplying || isPending}
              >
                {(isApplying || isPending) ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  "Reset"
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
      
      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-4">

        <div className="space-y-3">
        <div className="relative pb-4">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
          <Input
            placeholder="Search colleges..."
            className="pl-10 h-10 rounded-xl border-border/50 bg-background/50 backdrop-blur-sm focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
            value={filters.name_search || ""}
            onChange={handleSearchChange}
            disabled={isApplying || isPending}
          />
        </div>
        <Accordion
          type="multiple"
          defaultValue={[]}
          className="space-y-3"
        >
          <AccordionItem value="act" className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200">
            <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
              🎯 ACT Score Range
            </AccordionTrigger>
            <AccordionContent className="pt-4 pb-3 px-2">
              <div className="space-y-5">
                <div className="flex justify-between items-center px-2 py-2 bg-muted/30 rounded-lg">
                  <span className="text-sm font-semibold text-primary">
                    Min: {filters.min_act_score}
                  </span>
                  <span className="text-sm font-semibold text-primary">
                    Max: {filters.max_act_score}
                  </span>
                </div>
                <div className="space-y-5">
                  <div className="space-y-3">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Minimum ACT Score
                    </Label>
                    <Slider
                      min={0}
                      max={36}
                      step={1}
                      value={[filters.min_act_score || 0]}
                      onValueChange={(value) =>
                        handleRangeChange("min_act_score", value[0])
                      }
                      className="py-2"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Maximum ACT Score
                    </Label>
                    <Slider
                      min={0}
                      max={36}
                      step={1}
                      value={[filters.max_act_score || 36]}
                      onValueChange={(value) =>
                        handleRangeChange("max_act_score", value[0])
                      }
                      className="py-2"
                    />
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="sat" className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200">
            <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
              📚 SAT Score Range
            </AccordionTrigger>
            <AccordionContent className="pt-4 pb-3 px-2">
              <div className="space-y-5">
                <div className="flex justify-between items-center px-2 py-2 bg-muted/30 rounded-lg">
                  <span className="text-sm font-semibold text-primary">
                    Min: {filters.min_sat_score}
                  </span>
                  <span className="text-sm font-semibold text-primary">
                    Max: {filters.max_sat_score}
                  </span>
                </div>
                <div className="space-y-5">
                  <div className="space-y-3">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Minimum SAT Score
                    </Label>
                    <Slider
                      min={400}
                      max={1600}
                      step={10}
                      value={[filters.min_sat_score || 400]}
                      onValueChange={(value) =>
                        handleRangeChange("min_sat_score", value[0])
                      }
                      className="py-2"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Maximum SAT Score
                    </Label>
                    <Slider
                      min={400}
                      max={1600}
                      step={10}
                      value={[filters.max_sat_score || 1600]}
                      onValueChange={(value) =>
                        handleRangeChange("max_sat_score", value[0])
                      }
                      className="py-2"
                    />
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="cgpa" className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200">
            <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
              🎓 CGPA Range
            </AccordionTrigger>
            <AccordionContent className="pt-4 pb-3 px-2">
              <div className="space-y-5">
                <div className="flex justify-between items-center px-2 py-2 bg-muted/30 rounded-lg">
                  <span className="text-sm font-semibold text-primary">
                    Min: {(filters.min_cgpa_score || 0).toFixed(1)}
                  </span>
                  <span className="text-sm font-semibold text-primary">
                    Max: {(filters.max_cgpa_score || 4.0).toFixed(1)}
                  </span>
                </div>
                <div className="space-y-5">
                  <div className="space-y-3">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Minimum CGPA
                    </Label>
                    <Slider
                      min={0}
                      max={4.0}
                      step={0.1}
                      value={[filters.min_cgpa_score || 0]}
                      onValueChange={(value) =>
                        handleRangeChange("min_cgpa_score", value[0])
                      }
                      className="py-2"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Maximum CGPA
                    </Label>
                    <Slider
                      min={0}
                      max={4.0}
                      step={0.1}
                      value={[filters.max_cgpa_score || 4.0]}
                      onValueChange={(value) =>
                        handleRangeChange("max_cgpa_score", value[0])
                      }
                      className="py-2"
                    />
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="admission"
            className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
          >
            <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
              🎓 Admission Rate
            </AccordionTrigger>
            <AccordionContent className="pt-4 pb-3 px-2">
              <div className="space-y-5">
                <div className="flex justify-between items-center px-2 py-2 bg-muted/30 rounded-lg">
                  <span className="text-sm font-semibold text-primary">
                    Min: {(filters.min_admission_rate || 0).toFixed(0)}%
                  </span>
                  <span className="text-sm font-semibold text-primary">
                    Max: {(filters.max_admission_rate || 100).toFixed(0)}%
                  </span>
                </div>
                <div className="space-y-5">
                  <div className="space-y-3">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Minimum Admission Rate
                    </Label>
                    <Slider
                      min={0}
                      max={1}
                      step={0.01}
                      value={[filters.min_admission_rate || 0]}
                      onValueChange={(value) =>
                        handleRangeChange("min_admission_rate", value[0])
                      }
                      className="py-2"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Maximum Admission Rate
                    </Label>
                    <Slider
                      min={0}
                      max={1}
                      step={0.01}
                      value={[filters.max_admission_rate || 1]}
                      onValueChange={(value) =>
                        handleRangeChange("max_admission_rate", value[0])
                      }
                      className="py-2"
                    />
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* <AccordionItem
            value="population"
            className="border rounded-md px-3 py-1"
          >
            <AccordionTrigger className="py-2 hover:no-underline">
              Student Population
            </AccordionTrigger>
            <AccordionContent className="pt-3 pb-2 px-1">
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">
                    Min:{" "}
                    {(filters.min_student_population || 0).toLocaleString()}
                  </span>
                  <span className="text-sm font-medium">
                    Max:{" "}
                    {(filters.max_student_population || 99999).toLocaleString()}
                  </span>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Minimum Population
                    </Label>
                    <Slider
                      min={0}
                      max={99999}
                      step={1000}
                      value={[filters.min_student_population || 0]}
                      onValueChange={(value) =>
                        handleRangeChange("min_student_population", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Maximum Population
                    </Label>
                    <Slider
                      min={0}
                      max={99999}
                      step={1000}
                      value={[filters.max_student_population || 99999]}
                      onValueChange={(value) =>
                        handleRangeChange("max_student_population", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem> */}

          <AccordionItem
            value="graduation"
            className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
          >
            <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
              🎓 Graduation Rate
            </AccordionTrigger>
            <AccordionContent className="pt-3 pb-2 px-1">
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">
                    Min: {(filters.min_graduation_rate || 0).toFixed(0)}
                    %
                  </span>
                  <span className="text-sm font-medium">
                    Max: {(filters.max_graduation_rate || 100).toFixed(0)}
                    %
                  </span>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Minimum Rate
                    </Label>
                    <Slider
                      min={0}
                      max={1}
                      step={0.01}
                      value={[filters.min_graduation_rate || 0]}
                      onValueChange={(value) =>
                        handleRangeChange("min_graduation_rate", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Maximum Rate
                    </Label>
                    <Slider
                      min={0}
                      max={1}
                      step={0.01}
                      value={[filters.max_graduation_rate || 1]}
                      onValueChange={(value) =>
                        handleRangeChange("max_graduation_rate", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="type" className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200">
            <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
              🏛️ Type of School
            </AccordionTrigger>
            <AccordionContent className="pt-4 pb-3 px-2">
              <div className="space-y-3">
                {[
                  { value: "public", label: "Public" },
                  { value: "private", label: "Private" },
                  { value: "private-non-profit", label: "Private Non-Profit" },
                  { value: "for-profit", label: "For-Profit" },
                  { value: "proprietary", label: "Proprietary" },
                ].map((type) => (
                  <div key={type.value} className="flex items-center space-x-3 py-2 px-3 rounded-lg bg-muted/20 hover:bg-muted/40 transition-all duration-200">
                    <Checkbox
                      id={`type-${type.value}`}
                      checked={filters.ownership_type === type.value}
                      onCheckedChange={(checked) =>
                        handleSchoolTypeChange(type.value, checked as boolean)
                      }
                      className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                    <Label htmlFor={`type-${type.value}`} className="text-sm font-medium cursor-pointer">
                      {type.label}
                    </Label>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="state" className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200">
            <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
              📍 State
            </AccordionTrigger>
            <AccordionContent className="pt-4 pb-3 px-2">
              <div className="space-y-3">
                {/* Selected state display */}
                {selectedState && (
                  <div className="flex items-center justify-between p-2 bg-primary/10 rounded-lg border">
                    <span className="text-sm font-medium">{selectedState.label}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearStateSelection}
                      className="h-6 w-6 p-0 hover:bg-destructive/10"
                    >
                      ×
                    </Button>
                  </div>
                )}
                
                {/* Search input */}
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search states..."
                    value={stateSearch}
                    onChange={(e) => setStateSearch(e.target.value)}
                    onFocus={() => setShowStateDropdown(true)}
                    className="pl-10 text-sm h-10"
                  />
                </div>

                {/* Dropdown results */}
                {showStateDropdown && stateSearch && (
                  <div className="max-h-48 overflow-y-auto border rounded-lg bg-card">
                    {filteredStates.length > 0 ? (
                      filteredStates.map((state) => (
                        <div
                          key={state.value}
                          onClick={() => handleStateChange(state.value)}
                          className="px-3 py-2 text-sm hover:bg-muted cursor-pointer border-b last:border-b-0"
                        >
                          <span className="font-medium">{state.label}</span>
                          <span className="text-muted-foreground ml-2">({state.value})</span>
                        </div>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        No states found
                      </div>
                    )}
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        </div>
      </div>
    </div>
  );
}
