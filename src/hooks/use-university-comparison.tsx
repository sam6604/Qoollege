"use client";

import { useState, useCallback } from "react";

export function useUniversityComparison() {
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [universityIds, setUniversityIds] = useState<string[]>([]);

  const openComparison = useCallback((ids: string[]) => {
    if (ids.length < 2) {
      console.error("At least 2 university IDs are required for comparison");
      return;
    }

    if (ids.length > 2) {
      console.warn(
        "Maximum 2 universities can be compared at once, truncating list"
      );
      ids = ids.slice(0, 2);
    }

    setUniversityIds(ids);
    setIsComparisonOpen(true);
  }, []);

  const closeComparison = useCallback(() => {
    setIsComparisonOpen(false);
  }, []);

  return {
    isComparisonOpen,
    universityIds,
    openComparison,
    closeComparison,
  };
}
