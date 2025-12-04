"use client";

import type React from "react";

import { useState, useEffect, useTransition, useRef } from "react";
import { Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RangeSlider } from "@/components/ui/range-slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { UniversityFilterParams } from "@/types/university";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  skip: number;
  limit: number;
}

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

// Score and rate limit constants
export const SCORE_LIMITS = {
  ACT: { MIN: 0, MAX: 36 },
  SAT: { MIN: 400, MAX: 1600 },
  CGPA: { MIN: 0, MAX: 4 },
  ADMISSION_RATE: { MIN: 0, MAX: 100 },
  GRADUATION_RATE: { MIN: 0, MAX: 100 },
} as const;

// Default filter values
const defaultFilters: UniversityFilterParams = {
  name_search: "",
  min_act_score: SCORE_LIMITS.ACT.MIN,
  max_act_score: SCORE_LIMITS.ACT.MAX,
  min_admission_rate: SCORE_LIMITS.ADMISSION_RATE.MIN,
  max_admission_rate: SCORE_LIMITS.ADMISSION_RATE.MAX,
  min_sat_score: SCORE_LIMITS.SAT.MIN,
  max_sat_score: SCORE_LIMITS.SAT.MAX,
  min_graduation_rate: SCORE_LIMITS.GRADUATION_RATE.MIN,
  max_graduation_rate: SCORE_LIMITS.GRADUATION_RATE.MAX,
  min_cgpa_score: SCORE_LIMITS.CGPA.MIN,
  max_cgpa_score: SCORE_LIMITS.CGPA.MAX,
  ownership_type: "",
  state: "",
  limit: 10,
  skip: 0,
};

export function UniversityFilters({
  currentFilters,
  onApplyFilters,
}: UniversityFiltersProps) {
  // Local state for filters that will be applied on submit (excluding search which is handled separately)
  const [filters, setFilters] = useState<UniversityFilterParams>({
    ...defaultFilters,
    ...currentFilters,
    name_search: undefined, // Don't sync search from currentFilters
  });

  // Loading state for filter application
  const [isApplying, setIsApplying] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Debounce timer ref for auto-applying filters
  const filterTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);
  const [stateSearch, setStateSearch] = useState("");
  const [showStateDropdown, setShowStateDropdown] = useState(false);

  // Filter states based on search
  const filteredStates = allStates.filter(
    (state) =>
      state.label.toLowerCase().includes(stateSearch.toLowerCase()) ||
      state.value.toLowerCase().includes(stateSearch.toLowerCase())
  );

  // Get selected state for display
  const selectedState = allStates.find(
    (state) => state.value === filters.state
  );

  // Update local filters when currentFilters change (excluding search)
  useEffect(() => {
    setFilters({
      ...defaultFilters,
      ...currentFilters,
      name_search: undefined, // Don't sync search from currentFilters
    });
    setIsApplying(false);
  }, [currentFilters]);

  // Auto-apply filters with debounce (similar to search functionality)
  useEffect(() => {
    // Skip on initial mount
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    // Clear existing timeout
    if (filterTimeoutRef.current) {
      clearTimeout(filterTimeoutRef.current);
    }

    // Set new timeout for debouncing (800ms like search)
    filterTimeoutRef.current = setTimeout(() => {
      // Only apply if there are changes
      if (hasChangesToApply()) {
        applyFilters();
      }
    }, 800);

    // Cleanup timeout on unmount or when filters change
    return () => {
      if (filterTimeoutRef.current) {
        clearTimeout(filterTimeoutRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]); // Run whenever filters change

  // Check if filters have been modified from default (excluding search which is handled separately)
  const isFiltersModified = () => {
    return (
      filters.min_act_score !== defaultFilters.min_act_score ||
      filters.max_act_score !== defaultFilters.max_act_score ||
      filters.min_admission_rate !== defaultFilters.min_admission_rate ||
      filters.max_admission_rate !== defaultFilters.max_admission_rate ||
      filters.min_sat_score !== defaultFilters.min_sat_score ||
      filters.max_sat_score !== defaultFilters.max_sat_score ||
      filters.min_graduation_rate !== defaultFilters.min_graduation_rate ||
      filters.max_graduation_rate !== defaultFilters.max_graduation_rate ||
      filters.min_cgpa_score !== defaultFilters.min_cgpa_score ||
      filters.max_cgpa_score !== defaultFilters.max_cgpa_score ||
      filters.ownership_type !== defaultFilters.ownership_type ||
      filters.state !== defaultFilters.state
    );
  };

  // Check if current local filters are different from applied filters (excluding search)
  const hasChangesToApply = () => {
    // List of filter keys to check (excluding name_search, limit, skip, userId)
    const filterKeys: (keyof UniversityFilterParams)[] = [
      "min_act_score",
      "max_act_score",
      "min_admission_rate",
      "max_admission_rate",
      "min_sat_score",
      "max_sat_score",
      "min_graduation_rate",
      "max_graduation_rate",
      "min_cgpa_score",
      "max_cgpa_score",
      "ownership_type",
      "state",
    ];

    return filterKeys.some((key) => {
      const filterValue = filters[key] ?? defaultFilters[key];
      const currentValue = currentFilters[key] ?? defaultFilters[key];
      return filterValue !== currentValue;
    });
  };

  // Check if any filters are active (excluding pagination, default values, and search which is handled separately)
  const hasActiveFilters = () => {
    return !!(
      (currentFilters.min_act_score !== undefined &&
        currentFilters.min_act_score !== 0) ||
      (currentFilters.max_act_score !== undefined &&
        currentFilters.max_act_score !== 36) ||
      (currentFilters.min_admission_rate !== undefined &&
        currentFilters.min_admission_rate !== 0) ||
      (currentFilters.max_admission_rate !== undefined &&
        currentFilters.max_admission_rate !== 100) ||
      (currentFilters.min_sat_score !== undefined &&
        currentFilters.min_sat_score !== 400) ||
      (currentFilters.max_sat_score !== undefined &&
        currentFilters.max_sat_score !== 1600) ||
      (currentFilters.min_graduation_rate !== undefined &&
        currentFilters.min_graduation_rate !== 0) ||
      (currentFilters.max_graduation_rate !== undefined &&
        currentFilters.max_graduation_rate !== 100) ||
      (currentFilters.min_cgpa_score !== undefined &&
        currentFilters.min_cgpa_score !== 0) ||
      (currentFilters.max_cgpa_score !== undefined &&
        currentFilters.max_cgpa_score !== 4) ||
      currentFilters.ownership_type ||
      currentFilters.state
    );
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
      // Reset all filters except search (which is handled separately)
      const resetFilters: UniversityFilterParams = {
        min_act_score: defaultFilters.min_act_score,
        max_act_score: defaultFilters.max_act_score,
        min_admission_rate: defaultFilters.min_admission_rate,
        max_admission_rate: defaultFilters.max_admission_rate,
        min_sat_score: defaultFilters.min_sat_score,
        max_sat_score: defaultFilters.max_sat_score,
        min_graduation_rate: defaultFilters.min_graduation_rate,
        max_graduation_rate: defaultFilters.max_graduation_rate,
        min_cgpa_score: defaultFilters.min_cgpa_score,
        max_cgpa_score: defaultFilters.max_cgpa_score,
        ownership_type: defaultFilters.ownership_type,
        state: defaultFilters.state,
        skip: 0,
      };
      setFilters(resetFilters);
      onApplyFilters(resetFilters);
      setIsApplying(false);
    });
  };

  const applyFilters = () => {
    setIsApplying(true);
    startTransition(() => {
      // Apply filters without search (search is handled separately)
      // Build filter object without name_search
      const trimmedFilters: UniversityFilterParams = {
        min_act_score: filters.min_act_score,
        max_act_score: filters.max_act_score,
        min_admission_rate: filters.min_admission_rate,
        max_admission_rate: filters.max_admission_rate,
        min_sat_score: filters.min_sat_score,
        max_sat_score: filters.max_sat_score,
        min_graduation_rate: filters.min_graduation_rate,
        max_graduation_rate: filters.max_graduation_rate,
        min_cgpa_score: filters.min_cgpa_score,
        max_cgpa_score: filters.max_cgpa_score,
        ownership_type: filters.ownership_type,
        state: filters.state,
        skip: 0, // Reset to first page when applying new filters
      };
      onApplyFilters(trimmedFilters);
      setIsApplying(false);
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
            <h3 className="text-lg font-semibold text-foreground mb-2">
              {hasActiveFilters() ? "🔍 Active Filters" : "📋 Filters"}
            </h3>
          </div>

          {/* Reset Filters button */}
          {isFiltersModified() && (
            <Button
              variant="outline"
              size="default"
              onClick={resetFilters}
              className="rounded-xl border-border/50 hover:bg-muted/50 transition-all duration-200"
              disabled={isApplying || isPending}
            >
              {isApplying || isPending ? (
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

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="space-y-3">
          <Accordion type="multiple" defaultValue={[]} className="space-y-3">
            <AccordionItem
              value="act"
              className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
            >
              <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
                ACT Score Range: {filters.min_act_score || SCORE_LIMITS.ACT.MIN}{" "}
                to {filters.max_act_score || SCORE_LIMITS.ACT.MAX}
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-3 px-2">
                <div className="space-y-3">
                  <RangeSlider
                    min={SCORE_LIMITS.ACT.MIN}
                    max={SCORE_LIMITS.ACT.MAX}
                    step={1}
                    value={[
                      filters.min_act_score || SCORE_LIMITS.ACT.MIN,
                      filters.max_act_score || SCORE_LIMITS.ACT.MAX,
                    ]}
                    onValueChange={(values) => {
                      setFilters({
                        ...filters,
                        min_act_score: values[0],
                        max_act_score: values[1],
                      });
                    }}
                    className="py-2"
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem
              value="sat"
              className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
            >
              <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
                SAT Score Range: {filters.min_sat_score || SCORE_LIMITS.SAT.MIN}{" "}
                to {filters.max_sat_score || SCORE_LIMITS.SAT.MAX}
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-3 px-2">
                <div className="space-y-3">
                  <RangeSlider
                    min={SCORE_LIMITS.SAT.MIN}
                    max={SCORE_LIMITS.SAT.MAX}
                    step={10}
                    value={[
                      filters.min_sat_score || SCORE_LIMITS.SAT.MIN,
                      filters.max_sat_score || SCORE_LIMITS.SAT.MAX,
                    ]}
                    onValueChange={(values) => {
                      setFilters({
                        ...filters,
                        min_sat_score: values[0],
                        max_sat_score: values[1],
                      });
                    }}
                    className="py-2"
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem
              value="admission"
              className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
            >
              <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
                Admission Rate:{" "}
                {(
                  filters.min_admission_rate || SCORE_LIMITS.ADMISSION_RATE.MIN
                ).toFixed(0)}
                % to{" "}
                {(
                  filters.max_admission_rate || SCORE_LIMITS.ADMISSION_RATE.MAX
                ).toFixed(0)}
                %
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-3 px-2">
                <div className="space-y-3">
                  <RangeSlider
                    min={SCORE_LIMITS.ADMISSION_RATE.MIN}
                    max={SCORE_LIMITS.ADMISSION_RATE.MAX}
                    step={1}
                    value={[
                      filters.min_admission_rate ||
                        SCORE_LIMITS.ADMISSION_RATE.MIN,
                      filters.max_admission_rate ||
                        SCORE_LIMITS.ADMISSION_RATE.MAX,
                    ]}
                    onValueChange={(values) => {
                      // Clamp values to valid range
                      const [min, max] = values.map((v) =>
                        Math.min(
                          Math.max(v, SCORE_LIMITS.ADMISSION_RATE.MIN),
                          SCORE_LIMITS.ADMISSION_RATE.MAX
                        )
                      );
                      setFilters({
                        ...filters,
                        min_admission_rate: min,
                        max_admission_rate: max,
                      });
                    }}
                    className="py-2"
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem
              value="graduation"
              className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
            >
              <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
                Graduation Rate:{" "}
                {(
                  filters.min_graduation_rate ||
                  SCORE_LIMITS.GRADUATION_RATE.MIN
                ).toFixed(0)}
                % to{" "}
                {(
                  filters.max_graduation_rate ||
                  SCORE_LIMITS.GRADUATION_RATE.MAX
                ).toFixed(0)}
                %
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-3 px-2">
                <div className="space-y-3">
                  <RangeSlider
                    min={SCORE_LIMITS.GRADUATION_RATE.MIN}
                    max={SCORE_LIMITS.GRADUATION_RATE.MAX}
                    step={1}
                    value={[
                      filters.min_graduation_rate ||
                        SCORE_LIMITS.GRADUATION_RATE.MIN,
                      filters.max_graduation_rate ||
                        SCORE_LIMITS.GRADUATION_RATE.MAX,
                    ]}
                    onValueChange={(values) => {
                      // Clamp values to valid range
                      const [min, max] = values.map((v) =>
                        Math.min(
                          Math.max(v, SCORE_LIMITS.GRADUATION_RATE.MIN),
                          SCORE_LIMITS.GRADUATION_RATE.MAX
                        )
                      );
                      setFilters({
                        ...filters,
                        min_graduation_rate: min,
                        max_graduation_rate: max,
                      });
                    }}
                    className="py-2"
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem
              value="cgpa"
              className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
            >
              <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
                GPA Range:{" "}
                {(filters.min_cgpa_score || SCORE_LIMITS.CGPA.MIN).toFixed(1)}{" "}
                to{" "}
                {(filters.max_cgpa_score || SCORE_LIMITS.CGPA.MAX).toFixed(1)}
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-3 px-2">
                <div className="space-y-3">
                  <RangeSlider
                    min={SCORE_LIMITS.CGPA.MIN}
                    max={SCORE_LIMITS.CGPA.MAX}
                    step={0.1}
                    value={[
                      filters.min_cgpa_score || SCORE_LIMITS.CGPA.MIN,
                      filters.max_cgpa_score || SCORE_LIMITS.CGPA.MAX,
                    ]}
                    onValueChange={(values) => {
                      setFilters({
                        ...filters,
                        min_cgpa_score: values[0],
                        max_cgpa_score: values[1],
                      });
                    }}
                    className="py-2"
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem
              value="type"
              className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
            >
              <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
                Type of School
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-3 px-2">
                <div className="space-y-3">
                  {[
                    { value: "public", label: "Public" },
                    { value: "private", label: "Private" },
                    {
                      value: "private-non-profit",
                      label: "Private Non-Profit",
                    },
                    { value: "for-profit", label: "For-Profit" },
                    { value: "proprietary", label: "Proprietary" },
                  ].map((type) => (
                    <div
                      key={type.value}
                      className="flex items-center space-x-3 py-2 px-3 rounded-lg bg-muted/20 hover:bg-muted/40 transition-all duration-200"
                    >
                      <Checkbox
                        id={`type-${type.value}`}
                        checked={filters.ownership_type === type.value}
                        onCheckedChange={(checked) =>
                          handleSchoolTypeChange(type.value, checked as boolean)
                        }
                        className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                      />
                      <Label
                        htmlFor={`type-${type.value}`}
                        className="text-sm font-medium cursor-pointer"
                      >
                        {type.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem
              value="state"
              className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200"
            >
              <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
                📍 State
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-3 px-2">
                <div className="space-y-3">
                  {/* Selected state display */}
                  {selectedState && (
                    <div className="flex items-center justify-between p-2 bg-primary/10 rounded-lg border">
                      <span className="text-sm font-medium">
                        {selectedState.label}
                      </span>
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
                            <span className="text-muted-foreground ml-2">
                              ({state.value})
                            </span>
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
