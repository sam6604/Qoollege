"use client";

import { useState } from "react";
import { MoveUpRight, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UniversityCard } from "./university-card";
import { UniversityFilters } from "./university-filters";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type {
  University,
  UniversityFilters as FiltersType,
} from "@/types/university";
import { useUniversities } from "@/hooks/use-universities";

export default function UniversityList({
  initialUniversities,
}: {
  initialUniversities: University[];
}) {
  const [filters, setFilters] = useState<FiltersType>({
    search: "",
    actRange: { min: 0, max: 36 },
    admissionRate: { min: 0, max: 1 },
    satRange: { min: 0, max: 1600 },
    studentPopulation: { min: 0, max: 100000 },
    graduationRate: { min: 0, max: 1 },
    annualCost: { min: 0, max: 100000 },
    schoolTypes: [],
  });

  // Track compared universities
  const [comparedUniversities, setComparedUniversities] = useState<string[]>(
    []
  );
  const { data: universities, isLoading } = useUniversities(
    initialUniversities,
    filters
  );

  const handleToggleCompare = (id: string) => {
    setComparedUniversities((prev) => {
      if (prev.includes(id)) {
        return prev.filter((uniId) => uniId !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  // Apply the comparison state to the university objects
  const universitiesWithCompareState = universities.map((university) => ({
    ...university,
    isCompared: comparedUniversities.includes(university.uuid),
  }));

  return (
    <div className="flex flex-col md:flex-row gap-4 p-4">
      <div className="flex-1">
        {/* Sticky header section */}
        <div className="sticky top-16 z-10 bg-background pt-2 pb-4 mb-4 border-b-2 border-gray-200/60">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-medium">
              Universities that Match your Profile
              <span className="ml-2 text-sm text-muted-foreground">
                {universities.length} results
              </span>
            </h2>

            <Button
              className="gap-2"
              disabled={comparedUniversities.length === 0}
            >
              Compare Selected ({comparedUniversities.length})
              <MoveUpRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="grid gap-4">
          {isLoading
            ? // Loading skeletons
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-lg border bg-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-10 w-10 rounded-lg" />
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </div>
                  </div>
                </div>
              ))
            : universitiesWithCompareState.map((university) => (
                <UniversityCard
                  key={university.uuid}
                  university={university}
                  onToggleCompare={handleToggleCompare}
                />
              ))}

          {!isLoading && universities.length === 0 && (
            <div className="rounded-lg border bg-card p-6 text-center">
              <p className="text-muted-foreground">
                No universities match your filters.
              </p>
              <Button
                variant="link"
                onClick={() =>
                  setFilters({
                    search: "",
                    actRange: { min: 0, max: 36 },
                    admissionRate: { min: 0, max: 1 },
                    satRange: { min: 0, max: 1600 },
                    studentPopulation: { min: 0, max: 100000 },
                    graduationRate: { min: 0, max: 1 },
                    annualCost: { min: 0, max: 100000 },
                    schoolTypes: [],
                  })
                }
              >
                Reset filters
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Desktop Filters - Using the original layout */}
      <div className="hidden lg:block w-4/12">
        <div className="w-full shrink-0 space-y-5 ">
          <UniversityFilters filters={filters} onChange={setFilters} />
        </div>
      </div>

      {/* Mobile Filters - Using Sheet component */}
      <div className="lg:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="fixed bottom-4 right-4 h-12 w-12 rounded-full shadow-lg z-50"
            >
              <SlidersHorizontal className="h-5 w-5" />
              <span className="sr-only">Filters</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full sm:w-[400px] p-0">
            <UniversityFilters filters={filters} onChange={setFilters} />
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
