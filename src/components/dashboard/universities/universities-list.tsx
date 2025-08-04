"use client";

import { useState, useEffect } from "react";
import { MoveUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecomUniversityCard } from "./recom-university-card";
import type { UniversityRecommendation } from "@/types/recommendation";
import { RecommendationComparisonModal } from "./recommendation-comparison-modal";

// Function to sort universities by classification priority
const sortUniversitiesByClassification = (
  universities: UniversityRecommendation[]
) => {
  const classificationOrder = { target: 1, reach: 2, safe: 3, safety: 3 };

  return [...universities].sort((a, b) => {
    const aClassification = a.classification?.toLowerCase() || "";
    const bClassification = b.classification?.toLowerCase() || "";

    const aOrder =
      classificationOrder[
        aClassification as keyof typeof classificationOrder
      ] || 999;
    const bOrder =
      classificationOrder[
        bClassification as keyof typeof classificationOrder
      ] || 999;

    return aOrder - bOrder;
  });
};

export function UniversityList({
  initialUniversities,
  status,
}: {
  initialUniversities: UniversityRecommendation[];
  status?: string;
}) {
  const [universities, setUniversities] = useState<UniversityRecommendation[]>(
    sortUniversitiesByClassification(
      initialUniversities.map((uni) => ({ ...uni, isCompared: false }))
    )
  );
  const [isComparisonModalOpen, setIsComparisonModalOpen] = useState(false);

  // Track compared universities by ID
  const [comparedUniversities, setComparedUniversities] = useState<string[]>(
    []
  );

  // Update universities when initialUniversities prop changes
  useEffect(() => {
    setUniversities(
      sortUniversitiesByClassification(
        initialUniversities.map((uni) => ({ ...uni, isCompared: false }))
      )
    );
  }, [initialUniversities]);

  // Update comparedUniversities whenever universities state changes
  useEffect(() => {
    const compared = universities
      .filter((uni) => uni.isCompared)
      .map((uni) => uni.id);
    setComparedUniversities(compared);
  }, [universities]);

  // Determine if enrichment is pending
  const isEnrichmentPending = status === "COMPLETED";

  if (universities.length === 0) {
    return (
      <p className="text-center text-gray-600 py-8">
        Sorry, but we couldn't find any colleges matching your profile at this
        moment. Please try again later, or contact one of our executives at
        help@qoollege.com for personalized recommendations.
      </p>
    );
  }

  const toggleCompare = (id: string) => {
    const updatedUniversities = universities.map((uni) =>
      uni.id === id ? { ...uni, isCompared: !uni.isCompared } : uni
    );
    setUniversities(sortUniversitiesByClassification(updatedUniversities));
  };

  const compareCount = universities.filter((uni) => uni.isCompared).length;

  const handleCompareButtonClick = () => {
    if (comparedUniversities.length <= 3) {
      setIsComparisonModalOpen(true);
    }
  };

  // Get the recommendations for comparison
  const recommendationsForComparison = universities.filter(
    (uni) => uni.isCompared
  );

  return (
    <>
      <div className="sticky top-16 md:top-16 bg-white z-40 border-b border-gray-200">
        {/* Mobile view (single column) */}
        <div className="flex flex-col p-3 sm:hidden">
          <h2 className="text-base font-medium leading-tight pt-2 pb-2">
            Here are some colleges matching your profile:
          </h2>
          <div className="">
            {compareCount > 0 ? (
              <Button
                className="gap-1 h-9 text-xs px-2.5 py-1 whitespace-nowrap rounded-full"
                size="sm"
                onClick={handleCompareButtonClick}
                disabled={compareCount > 3 || compareCount === 1}
              >
                Compare Selected ({compareCount}/3)
                <MoveUpRight className="h-3 w-3" />
              </Button>
            ) : null}
          </div>
        </div>

        {/* Tablet and desktop view (row) */}
        <div className="hidden sm:flex items-center justify-between gap-4 px-0 py-3">
          <h2 className="text-lg md:text-xl font-medium">
            Here are some colleges matching your profile:
          </h2>
          <div className="flex-shrink-0">
            {compareCount > 0 ? (
              <Button
                className="gap-2 h-9 md:h-10 text-sm px-3 md:px-4 py-1 md:py-2 whitespace-nowrap rounded-full"
                onClick={handleCompareButtonClick}
                disabled={compareCount > 3 || compareCount === 1}
              >
                Compare Selected ({compareCount}/3)
                <MoveUpRight className="h-4 w-4" />
              </Button>
            ) : (
              <div className="h-9 md:h-10 w-[140px] invisible"></div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 mt-4">
        {universities.map((university) => (
          <RecomUniversityCard
            key={university.id}
            university={university}
            onToggleCompare={toggleCompare}
            compareCount={compareCount}
            isEnrichmentPending={isEnrichmentPending}
          />
        ))}
      </div>

      {/* Comparison Modal */}
      <RecommendationComparisonModal
        recommendations={recommendationsForComparison}
        isOpen={isComparisonModalOpen}
        onClose={() => setIsComparisonModalOpen(false)}
      />
    </>
  );
}
