"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { MoveUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecomUniversityCard } from "./recom-university-card";
import type { UniversityRecommendation } from "@/types/recommendation";

export function UniversityList({
  initialUniversities,
}: {
  initialUniversities: UniversityRecommendation[];
}) {
  const router = useRouter();
  const [universities, setUniversities] =
    useState<UniversityRecommendation[]>(initialUniversities);

  // Track compared universities by UUID
  const [comparedUniversities, setComparedUniversities] = useState<string[]>(
    []
  );

  // Update comparedUniversities whenever universities state changes
  useEffect(() => {
    const compared = universities
      .filter((uni) => uni.isCompared)
      .map((uni) => uni.uuid);
    setComparedUniversities(compared);
  }, [universities]);

  // Navigate to compare page when 2 universities are selected
  useEffect(() => {
    if (comparedUniversities.length === 2) {
      const [uuid1, uuid2] = comparedUniversities;
      router.prefetch(`/compare?uuid1=${uuid1}&uuid2=${uuid2}`);
    }
  }, [comparedUniversities, router]);

  if (universities.length === 0) {
    return (
      <p>
        Sorry, but we couldn't find any universities matching your profile at
        this moment. Please try again later, or contact one of our executives at
        help@qoollege.com for personalized recommendations.
      </p>
    );
  }

  const toggleCompare = (id: string) => {
    setUniversities(
      universities.map((uni) =>
        uni.uuid === id ? { ...uni, isCompared: !uni.isCompared } : uni
      )
    );
  };

  const compareCount = universities.filter((uni) => uni.isCompared).length;

  const handleCompareButtonClick = () => {
    if (comparedUniversities.length === 2) {
      const [uuid1, uuid2] = comparedUniversities;
      router.push(`/compare?uuid1=${uuid1}&uuid2=${uuid2}`);
    }
  };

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
            onClick={handleCompareButtonClick}
            disabled={compareCount !== 2}
          >
            Compare Selected ({compareCount}/2)
            <MoveUpRight className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2 mt-4">
        {universities.map((university) => (
          <RecomUniversityCard
            key={university.uuid}
            university={university}
            onToggleCompare={toggleCompare}
            compareCount={compareCount}
          />
        ))}
      </div>
    </>
  );
}
