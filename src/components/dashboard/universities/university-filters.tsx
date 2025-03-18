"use client";

import type React from "react";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { UniversityFilters as FiltersType } from "@/types/university";
import { defaultFilters, buildFilterQueryString } from "@/lib/utils";

interface UniversityFiltersProps {
  initialFilters: FiltersType;
}

export function UniversityFilters({ initialFilters }: UniversityFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Local state for filters
  const [filters, setFilters] = useState<FiltersType>(initialFilters);

  // Debounce filter changes to avoid too many URL updates
  const [debouncedFilters, setDebouncedFilters] =
    useState<FiltersType>(initialFilters);

  useEffect(() => {
    setDebouncedFilters(filters);
  }, [filters]);

  // Update URL when filters change
  useEffect(() => {
    startTransition(() => {
      const queryString = buildFilterQueryString(debouncedFilters);
      router.push(`${pathname}?${queryString}`);
    });
  }, [debouncedFilters, pathname, router]);

  // Check if filters have been modified from default
  const isFiltersModified = () => {
    return (
      filters.search !== defaultFilters.search ||
      filters.actRange.min !== defaultFilters.actRange.min ||
      filters.actRange.max !== defaultFilters.actRange.max ||
      filters.admissionRate.min !== defaultFilters.admissionRate.min ||
      filters.admissionRate.max !== defaultFilters.admissionRate.max ||
      filters.satRange.min !== defaultFilters.satRange.min ||
      filters.satRange.max !== defaultFilters.satRange.max ||
      filters.studentPopulation.min !== defaultFilters.studentPopulation.min ||
      filters.studentPopulation.max !== defaultFilters.studentPopulation.max ||
      filters.graduationRate.min !== defaultFilters.graduationRate.min ||
      filters.graduationRate.max !== defaultFilters.graduationRate.max ||
      filters.annualCost.min !== defaultFilters.annualCost.min ||
      filters.annualCost.max !== defaultFilters.annualCost.max ||
      filters.schoolTypes.length > 0
    );
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters({ ...filters, search: e.target.value });
  };

  const handleRangeChange = (
    key: keyof FiltersType,
    subKey: "min" | "max",
    value: number
  ) => {
    setFilters({
      ...filters,
      [key]: {
        // @ts-ignore
        ...filters[key as keyof FiltersType],
        [subKey]: value,
      },
    });
  };

  const handleSchoolTypeChange = (type: string, checked: boolean) => {
    const updatedTypes = checked
      ? [...filters.schoolTypes, type]
      : filters.schoolTypes.filter((t) => t !== type);

    setFilters({
      ...filters,
      schoolTypes: updatedTypes,
    });
  };

  const resetFilters = () => {
    setFilters({ ...defaultFilters });
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="space-y-5 p-6">
        <div>
          <h3 className="mb-3 text-lg font-medium">Filters</h3>
          {isFiltersModified() && (
            <Button
              variant="outline"
              size="sm"
              onClick={resetFilters}
              className="mb-3"
              disabled={isPending}
            >
              Reset All
            </Button>
          )}
        </div>

        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search universities..."
              className="pl-8"
              value={filters.search}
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
                      Min: {filters.actRange.min}
                    </span>
                    <span className="text-sm font-medium">
                      Max: {filters.actRange.max}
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
                        value={[filters.actRange.min]}
                        onValueChange={(value) =>
                          handleRangeChange("actRange", "min", value[0])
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
                        value={[filters.actRange.max]}
                        onValueChange={(value) =>
                          handleRangeChange("actRange", "max", value[0])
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
                      Min: {filters.satRange.min}
                    </span>
                    <span className="text-sm font-medium">
                      Max: {filters.satRange.max}
                    </span>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">
                        Minimum SAT
                      </Label>
                      <Slider
                        min={0}
                        max={1600}
                        step={10}
                        value={[filters.satRange.min]}
                        onValueChange={(value) =>
                          handleRangeChange("satRange", "min", value[0])
                        }
                        className="py-1"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">
                        Maximum SAT
                      </Label>
                      <Slider
                        min={0}
                        max={1600}
                        step={10}
                        value={[filters.satRange.max]}
                        onValueChange={(value) =>
                          handleRangeChange("satRange", "max", value[0])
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
                      Min: {(filters.admissionRate.min * 100).toFixed(0)}%
                    </span>
                    <span className="text-sm font-medium">
                      Max: {(filters.admissionRate.max * 100).toFixed(0)}%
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
                        value={[filters.admissionRate.min]}
                        onValueChange={(value) =>
                          handleRangeChange("admissionRate", "min", value[0])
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
                        value={[filters.admissionRate.max]}
                        onValueChange={(value) =>
                          handleRangeChange("admissionRate", "max", value[0])
                        }
                        className="py-1"
                      />
                    </div>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem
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
                      Min: {filters.studentPopulation.min.toLocaleString()}
                    </span>
                    <span className="text-sm font-medium">
                      Max: {filters.studentPopulation.max.toLocaleString()}
                    </span>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">
                        Minimum Population
                      </Label>
                      <Slider
                        min={0}
                        max={100000}
                        step={1000}
                        value={[filters.studentPopulation.min]}
                        onValueChange={(value) =>
                          handleRangeChange(
                            "studentPopulation",
                            "min",
                            value[0]
                          )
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
                        max={100000}
                        step={1000}
                        value={[filters.studentPopulation.max]}
                        onValueChange={(value) =>
                          handleRangeChange(
                            "studentPopulation",
                            "max",
                            value[0]
                          )
                        }
                        className="py-1"
                      />
                    </div>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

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
                      Min: {(filters.graduationRate.min * 100).toFixed(0)}%
                    </span>
                    <span className="text-sm font-medium">
                      Max: {(filters.graduationRate.max * 100).toFixed(0)}%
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
                        value={[filters.graduationRate.min]}
                        onValueChange={(value) =>
                          handleRangeChange("graduationRate", "min", value[0])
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
                        value={[filters.graduationRate.max]}
                        onValueChange={(value) =>
                          handleRangeChange("graduationRate", "max", value[0])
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
                      Min: ${filters.annualCost.min.toLocaleString()}
                    </span>
                    <span className="text-sm font-medium">
                      Max: ${filters.annualCost.max.toLocaleString()}
                    </span>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">
                        Minimum Cost
                      </Label>
                      <Slider
                        min={0}
                        max={100000}
                        step={1000}
                        value={[filters.annualCost.min]}
                        onValueChange={(value) =>
                          handleRangeChange("annualCost", "min", value[0])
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
                        max={100000}
                        step={1000}
                        value={[filters.annualCost.max]}
                        onValueChange={(value) =>
                          handleRangeChange("annualCost", "max", value[0])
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
                  {[
                    "Public",
                    "Private",
                    "Community College",
                    "Liberal Arts",
                  ].map((type) => (
                    <div
                      key={type}
                      className="flex items-center space-x-2 py-1"
                    >
                      <Checkbox
                        id={`type-${type}`}
                        checked={filters.schoolTypes.includes(type)}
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
        </div>
      </div>
    </div>
  );
}
