// components/dashboard/universities/university-list.tsx
"use client";

import { useState } from "react";
import { MoveUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
// import { UniversityCard } from "@/components/dashboard/universities/university-card";
import { RecommendedUniversity, University } from "@/types/university";
import Link from "next/link";
import { RecomUniversityCard } from "./recom-university-card";

export function UniversityList({
  initialUniversities,
}: {
  initialUniversities: RecommendedUniversity[];
}) {
  if (initialUniversities.length === 0) {
    return (
      <p>
        Sorry, but we couldn't find any universities matching your profile at
        this moment. Please try again later, or contact one of our executives at
        help@qoollege.com for personalized recommendations.
      </p>
    );
  }
  const [universities, setUniversities] =
    useState<RecommendedUniversity[]>(initialUniversities);

  const toggleLike = (id: string) => {
    setUniversities(
      universities.map((uni) =>
        uni.uuid === id ? { ...uni, isLiked: !uni.isLiked } : uni
      )
    );
  };

  const toggleCompare = (id: string) => {
    setUniversities(
      universities.map((uni) =>
        uni.uuid === id ? { ...uni, isCompared: !uni.isCompared } : uni
      )
    );
  };

  const compareCount = universities.filter((uni) => uni.isCompared).length;

  return (
    <>
      <div className="mb-6 flex items-center justify-between mt-6">
        <h2 className="text-xl font-medium">
          Here are some universities matching your profile:
        </h2>
        {compareCount > 0 && (
          <Button
            className="gap-2 h-8 text-xs rounded-md px-2 sm:h-10 sm:px-4 sm:py-2 sm:text-sm"
            size={"sm"}
          >
            Compare Selected
            <MoveUpRight className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2 mt-4">
        {universities.map((university) => (
          // <Link
          //   href={`/universities/${university.uuid}/demo`}
          //   key={university.uuid}
          // >
          <RecomUniversityCard
            university={university}
            onToggleLike={toggleLike}
            onToggleCompare={toggleCompare}
          />
          // </Link>
        ))}
      </div>
    </>
  );
}
