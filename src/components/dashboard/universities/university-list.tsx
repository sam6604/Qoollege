"use client";

import { useState } from "react";
import { MoveUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UniversityCard } from "./university-card";
import { UniversityFilters } from "./university-filters";
import { useUniversities } from "@/hooks/use-universities";
import { Skeleton } from "@/components/ui/skeleton";
import { University } from "@/types/university";

export default function UniversityList({
  initialUniversities,
}: {
  initialUniversities?: University[];
}) {
  const [filters, setFilters] = useState({
    search: "",
    degreeTypes: [] as string[],
    gradRate: { min: 0, max: 200 },
    testScores: {
      act: { min: 0, max: 100 },
      sat: { min: 0, max: 100 },
    },
  });

  const { data: universities, isLoading } = useUniversities(filters);

  const handleToggleLike = async (id: string) => {
    // In a real app, this would be an API call
    console.log("Toggle like for university:", id);
  };

  const handleToggleCompare = async (id: string) => {
    // In a real app, this would be an API call
    console.log("Toggle compare for university:", id);
  };

  return (
    <div className="flex gap-8 p-6">
      <UniversityFilters
        filters={filters}
        onChange={(newFilters) => setFilters(newFilters)}
      />

      <div className="flex-1">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-medium">
            Universities that Match your Profile
          </h2>

          <Button className="gap-2">
            Compare Selected
            <MoveUpRight className="h-4 w-4" />
          </Button>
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
            : initialUniversities?.map((university) => (
                <UniversityCard
                  key={university.uuid}
                  university={university}
                  onToggleLike={handleToggleLike}
                  onToggleCompare={handleToggleCompare}
                />
              ))}
        </div>
      </div>
    </div>
  );
}
