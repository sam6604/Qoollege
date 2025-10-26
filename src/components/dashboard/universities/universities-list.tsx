"use client";

import { useState, useEffect } from "react";
import { RecomUniversityCard } from "./recom-university-card";
import type { RecommendedUniversityResponse } from "@/types/recommendation";
import { Button } from "@/components/ui/button";
import { MoveUpRight } from "lucide-react";
import { RecommendationComparisonModal } from "./recommendation-comparison-modal";

type UniversityRecommendation = RecommendedUniversityResponse & {
  isCompared?: boolean;
  id?: string;
};

const sortUniversitiesByClassification = (
  universities: UniversityRecommendation[]
) => {
  return universities.sort((a, b) => {
    const classificationOrder = { match: 0, safety: 1, target: 2, reach: 3 };
    const aClassification = a.classification?.toLowerCase() || "";
    const bClassification = b.classification?.toLowerCase() || "";
    const aOrder =
      classificationOrder[
        aClassification as keyof typeof classificationOrder
      ] || 4;
    const bOrder =
      classificationOrder[
        bClassification as keyof typeof classificationOrder
      ] || 4;

    return aOrder - bOrder;
  });
};

// Helper function to get unique ID from university recommendation
const getUniqueId = (uni: UniversityRecommendation): string => {
  return uni.university_id || uni.recommendation_id || uni.id || "";
};

export function UniversityList({
  initialUniversities,
  status,
}: {
  initialUniversities: UniversityRecommendation[];
  status?: string | null;
}) {
  const [universities, setUniversities] = useState<UniversityRecommendation[]>(
    sortUniversitiesByClassification(
      initialUniversities.map((uni) => ({
        ...uni,
        isCompared: false,
        // Ensure legacy id field is available for backward compatibility
        id: getUniqueId(uni),
      }))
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
        initialUniversities.map((uni) => ({
          ...uni,
          isCompared: false,
          // Ensure legacy id field is available for backward compatibility
          id: getUniqueId(uni),
        }))
      )
    );
  }, [initialUniversities]);

  // Update comparedUniversities whenever universities state changes
  useEffect(() => {
    const compared = universities
      .filter((uni) => uni.isCompared)
      .map((uni) => getUniqueId(uni));
    setComparedUniversities(compared);
  }, [universities]);

  // Determine if enrichment is pending
  const isEnrichmentPending = status === "COMPLETED";

  if (universities.length === 0) {
    return (
      <p className="text-center text-muted-foreground py-8">
        Sorry, but we couldn't find any colleges matching your profile at this
        moment. Please try again later, or contact one of our executives at
        help@qoollege.com for personalized recommendations.
      </p>
    );
  }

  const toggleCompare = (id: string) => {
    const updatedUniversities = universities.map((uni) =>
      getUniqueId(uni) === id ? { ...uni, isCompared: !uni.isCompared } : uni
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
      <div className="sticky top-16 md:top-16 bg-background z-40 border-b border">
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
            ) : (
              <p className="text-muted-foreground text-xs py-1">
                Select colleges to compare
              </p>
            )}
          </div>
        </div>

        {/* Desktop view (side-by-side) */}
        <div className="hidden sm:flex items-center justify-between p-3">
          <h2 className="text-base font-medium leading-tight">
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
            ) : (
              <p className="text-muted-foreground text-xs py-1">
                Select colleges to compare
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Universities grid */}
      <div className="pt-3 grid gap-6 lg:grid-cols-2">
        {universities.map((university) => (
          <RecomUniversityCard
            key={getUniqueId(university)}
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
