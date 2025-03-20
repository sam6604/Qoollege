// uni-list

"use client";

import { useState, useEffect } from "react";
import { MoveUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UniversityCard } from "./university-card";
import { UniversityFilters } from "./university-filters";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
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
  const router = useRouter();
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
      // If already in the list, remove it
      if (prev.includes(id)) {
        return prev.filter((uniId) => uniId !== id);
      }
      // If not in the list and we have less than 2, add it
      else if (prev.length < 2) {
        return [...prev, id];
      }
      // Otherwise, don't change the list (limit reached)
      return prev;
    });
  };

  // Navigate to compare page when 2 universities are selected
  useEffect(() => {
    if (comparedUniversities.length === 2) {
      const [uuid1, uuid2] = comparedUniversities;
      router.prefetch(`/compare?uuid1=${uuid1}&uuid2=${uuid2}`);
    }
  }, [comparedUniversities, router]);

  // Apply the comparison state to the university objects
  const universitiesWithCompareState = universities.map((university) => ({
    ...university,
    isCompared: comparedUniversities.includes(university.uuid),
  }));

  const handleCompareButtonClick = () => {
    if (comparedUniversities.length === 2) {
      const [uuid1, uuid2] = comparedUniversities;
      router.push(`/compare?uuid1=${uuid1}&uuid2=${uuid2}`);
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-8 p-6">
      <div className="flex-1">
        {/* Sticky header section */}
        <div className="sticky top-16 z-10 bg-background pt-2 pb-2 mb-4 border-b-2 border-gray-200/60">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3">
      <h2 className="text-lg sm:text-xl font-medium flex flex-wrap sm:flex-nowrap items-center">
        <span className="whitespace-nowrap">Universities that Match your Profile</span>
        <span className="ml-1 sm:ml-2 text-xs sm:text-sm text-muted-foreground whitespace-nowrap">
          {universities.length} results
        </span>
      </h2>

      <Button
        size="sm"
        className="gap-1 sm:gap-2 w-full sm:w-auto mt-1 sm:mt-0 text-xs sm:text-sm py-1 sm:py-2"
        disabled={comparedUniversities.length !== 2}
        onClick={handleCompareButtonClick}
      >
        Compare Selected ({comparedUniversities.length}/2)
        <MoveUpRight className="h-3 w-3 sm:h-4 sm:w-4" />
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
                  compareCount={comparedUniversities.length}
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
      <div className="hidden md:block">
        <div className="w-80 shrink-0 space-y-5 border-l pl-6">
          <UniversityFilters filters={filters} onChange={setFilters} />
        </div>
      </div>

      {/* Mobile Filters - Using Sheet component */}
      <div className="md:hidden">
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
