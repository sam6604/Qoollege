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
  min_annual_cost: 0,
  max_annual_cost: 99999,
  min_cgpa_score: 0,
  max_cgpa_score: 4.0,
  type_of_school: "",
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
      filters.min_annual_cost !== defaultFilters.min_annual_cost ||
      filters.max_annual_cost !== defaultFilters.max_annual_cost ||
      filters.min_cgpa_score !== defaultFilters.min_cgpa_score ||
      filters.max_cgpa_score !== defaultFilters.max_cgpa_score ||
      filters.type_of_school !== defaultFilters.type_of_school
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
      type_of_school: checked ? type : "",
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
          defaultValue={["act", "sat", "cgpa", "admission"]}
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

          <AccordionItem value="cost" className="border border-border/50 rounded-xl px-3 py-1 bg-card/30 backdrop-blur-sm hover:bg-card/50 transition-all duration-200">
            <AccordionTrigger className="py-2 hover:no-underline text-sm font-semibold text-foreground">
              💰 Annual Cost
            </AccordionTrigger>
            <AccordionContent className="pt-3 pb-2 px-1">
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">
                    Min: ${(filters.min_annual_cost || 0).toLocaleString()}
                  </span>
                  <span className="text-sm font-medium">
                    Max: ${(filters.max_annual_cost || 99999).toLocaleString()}
                  </span>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Minimum Cost
                    </Label>
                    <Slider
                      min={0}
                      max={99999}
                      step={1000}
                      value={[filters.min_annual_cost || 0]}
                      onValueChange={(value) =>
                        handleRangeChange("min_annual_cost", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Maximum Cost
                    </Label>
                    <Slider
                      min={0}
                      max={99999}
                      step={1000}
                      value={[filters.max_annual_cost || 99999]}
                      onValueChange={(value) =>
                        handleRangeChange("max_annual_cost", value[0])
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
                {["Public", "Private"].map((type) => (
                  <div key={type} className="flex items-center space-x-3 py-2 px-3 rounded-lg bg-muted/20 hover:bg-muted/40 transition-all duration-200">
                    <Checkbox
                      id={`type-${type}`}
                      checked={filters.type_of_school === type}
                      onCheckedChange={(checked) =>
                        handleSchoolTypeChange(type, checked as boolean)
                      }
                      className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                    <Label htmlFor={`type-${type}`} className="text-sm font-medium cursor-pointer">
                      {type}
                    </Label>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        </div>
      </div>
    </div>
  );
}
