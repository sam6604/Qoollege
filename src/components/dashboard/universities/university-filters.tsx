"use client";

import type React from "react";

import { useState, useEffect } from "react";
import { Search } from "lucide-react";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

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

  // Update local filters when currentFilters change
  useEffect(() => {
    setFilters({ ...defaultFilters, ...currentFilters });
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
    // Keep the pagination limit but reset all other filters
    const resetFilters = {
      ...defaultFilters,
      limit: filters.limit,
    };
    setFilters(resetFilters);
    onApplyFilters(resetFilters);
  };

  const applyFilters = () => {
    // Preserve the limit from current filters
    onApplyFilters({
      ...filters,
      skip: 0, // Reset to first page when applying new filters
    });
  };

  return (
    <div className="p-6">
      <div className="flex flex-col gap-3">
        <h3 className="text-lg font-medium">Filters</h3>

        {/* Apply and Reset Filters buttons at the top */}
        <div className="flex gap-2">
          <Button className="flex-1 rounded-full" onClick={applyFilters}>
            Apply Filters
          </Button>

          {isFiltersModified() && (
            <Button
              variant="outline"
              size="default"
              onClick={resetFilters}
              className="flex-1 rounded-full"
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      <Separator className="my-4" />

      <ScrollArea className="h-[75vh] md:h-[60vh]">
        <div className="relative pb-4">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search universities..."
            className="pl-8"
            value={filters.name_search || ""}
            onChange={handleSearchChange}
          />
        </div>
        <Accordion
          type="multiple"
          defaultValue={["act", "sat", "admission"]}
          className="space-y-3"
        >
          <AccordionItem value="act" className="border rounded-md px-3 py-1">
            <AccordionTrigger className="py-2 hover:no-underline">
              ACT Score Range
            </AccordionTrigger>
            <AccordionContent className="pt-3 pb-2 px-1">
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">
                    Min: {filters.min_act_score}
                  </span>
                  <span className="text-sm font-medium">
                    Max: {filters.max_act_score}
                  </span>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Minimum ACT
                    </Label>
                    <Slider
                      min={0}
                      max={36}
                      step={1}
                      value={[filters.min_act_score || 0]}
                      onValueChange={(value) =>
                        handleRangeChange("min_act_score", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Maximum ACT
                    </Label>
                    <Slider
                      min={0}
                      max={36}
                      step={1}
                      value={[filters.max_act_score || 36]}
                      onValueChange={(value) =>
                        handleRangeChange("max_act_score", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="sat" className="border rounded-md px-3 py-1">
            <AccordionTrigger className="py-2 hover:no-underline">
              SAT Score Range
            </AccordionTrigger>
            <AccordionContent className="pt-3 pb-2 px-1">
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">
                    Min: {filters.min_sat_score}
                  </span>
                  <span className="text-sm font-medium">
                    Max: {filters.max_sat_score}
                  </span>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Minimum SAT
                    </Label>
                    <Slider
                      min={400}
                      max={1600}
                      step={10}
                      value={[filters.min_sat_score || 400]}
                      onValueChange={(value) =>
                        handleRangeChange("min_sat_score", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Maximum SAT
                    </Label>
                    <Slider
                      min={400}
                      max={1600}
                      step={10}
                      value={[filters.max_sat_score || 1600]}
                      onValueChange={(value) =>
                        handleRangeChange("max_sat_score", value[0])
                      }
                      className="py-1"
                    />
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="admission"
            className="border rounded-md px-3 py-1"
          >
            <AccordionTrigger className="py-2 hover:no-underline">
              Admission Rate
            </AccordionTrigger>
            <AccordionContent className="pt-3 pb-2 px-1">
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">
                    Min: {((filters.min_admission_rate || 0) * 100).toFixed(0)}%
                  </span>
                  <span className="text-sm font-medium">
                    Max: {((filters.max_admission_rate || 1) * 100).toFixed(0)}%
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
                      value={[filters.min_admission_rate || 0]}
                      onValueChange={(value) =>
                        handleRangeChange("min_admission_rate", value[0])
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
                      value={[filters.max_admission_rate || 1]}
                      onValueChange={(value) =>
                        handleRangeChange("max_admission_rate", value[0])
                      }
                      className="py-1"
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
            className="border rounded-md px-3 py-1"
          >
            <AccordionTrigger className="py-2 hover:no-underline">
              Graduation Rate
            </AccordionTrigger>
            <AccordionContent className="pt-3 pb-2 px-1">
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">
                    Min: {((filters.min_graduation_rate || 0) * 100).toFixed(0)}
                    %
                  </span>
                  <span className="text-sm font-medium">
                    Max: {((filters.max_graduation_rate || 1) * 100).toFixed(0)}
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

          <AccordionItem value="cost" className="border rounded-md px-3 py-1">
            <AccordionTrigger className="py-2 hover:no-underline">
              Annual Cost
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

          <AccordionItem value="type" className="border rounded-md px-3 py-1">
            <AccordionTrigger className="py-2 hover:no-underline">
              Type of School
            </AccordionTrigger>
            <AccordionContent className="pt-3 pb-2 px-1">
              <div className="space-y-2">
                {["Public", "Private"].map((type) => (
                  <div key={type} className="flex items-center space-x-2 py-1">
                    <Checkbox
                      id={`type-${type}`}
                      checked={filters.type_of_school === type}
                      onCheckedChange={(checked) =>
                        handleSchoolTypeChange(type, checked as boolean)
                      }
                    />
                    <Label htmlFor={`type-${type}`} className="text-sm">
                      {type}
                    </Label>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </ScrollArea>
    </div>
  );
}
