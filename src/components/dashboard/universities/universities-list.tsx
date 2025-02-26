// components/dashboard/universities/university-list.tsx
"use client";

import { useState } from "react";
import { MoveUpRight } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { UniversityCard } from "@/components/dashboard/universities/university-card";
import { University } from "@/types/university";
import Link from "next/link";

export function UniversityList({ initialUniversities }: { initialUniversities: University[] }) {
  const [universities, setUniversities] = useState<University[]>(initialUniversities);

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
      {compareCount > 0 && (
        <Button className="gap-2 h-8 text-xs rounded-md px-2 sm:h-10 sm:px-4 sm:py-2 sm:text-sm" size={"sm"}>
          Compare Selected
          <MoveUpRight className="h-4 w-4" />
        </Button>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {universities.map((university) => (
          <Link href={`/universities/${university.uuid}/demo`} key={university.uuid}>
            <UniversityCard
              university={university}
              onToggleLike={toggleLike}
              onToggleCompare={toggleCompare}
            />
          </Link>
        ))}
      </div>
    </>
  );
}