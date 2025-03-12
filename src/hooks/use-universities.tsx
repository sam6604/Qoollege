"use client";

import { useState, useEffect } from "react";
import type { University, UniversityFilters } from "@/types/university";

export function useUniversities(
  initialUniversities: University[],
  filters: UniversityFilters
) {
  const [filteredUniversities, setFilteredUniversities] =
    useState<University[]>(initialUniversities);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);

    // Simulate a small delay for loading state
    const timeoutId = setTimeout(() => {
      const filtered = initialUniversities.filter((university) => {
        // Name search filter
        if (
          filters.search &&
          !university.universityName
            .toLowerCase()
            .includes(filters.search.toLowerCase())
        ) {
          return false;
        }

        // ACT score range filter
        if (filters.actRange.min > 0 || filters.actRange.max < 36) {
          const [minAct, maxAct] = university.admissions.actRange
            .split("-")
            .map(Number);
          if (minAct < filters.actRange.min || maxAct > filters.actRange.max) {
            return false;
          }
        }

        // Admission rate filter
        if (filters.admissionRate.min > 0 || filters.admissionRate.max < 1) {
          const rate = university.admissions.acceptanceRate;
          if (
            rate < filters.admissionRate.min ||
            rate > filters.admissionRate.max
          ) {
            return false;
          }
        }

        // SAT score range filter
        if (filters.satRange.min > 0 || filters.satRange.max < 1600) {
          const [minSat, maxSat] = university.admissions.satRange
            .split("-")
            .map(Number);
          if (minSat < filters.satRange.min || maxSat > filters.satRange.max) {
            return false;
          }
        }

        // Student population filter
        if (
          filters.studentPopulation.min > 0 ||
          filters.studentPopulation.max < 100000
        ) {
          const population = university.location.studentPopulation;
          if (
            population < filters.studentPopulation.min ||
            population > filters.studentPopulation.max
          ) {
            return false;
          }
        }

        // Graduation rate filter
        if (filters.graduationRate.min > 0 || filters.graduationRate.max < 1) {
          const rate = university.academicData.graduationRate;
          if (
            rate < filters.graduationRate.min ||
            rate > filters.graduationRate.max
          ) {
            return false;
          }
        }

        // Annual cost filter
        if (filters.annualCost.min > 0 || filters.annualCost.max < 100000) {
          const inStateCost = university.financialData.inStateTuition;
          const outOfStateCost = university.financialData.outOfStateTuition;
          // Use the average of in-state and out-of-state tuition
          const avgCost = (inStateCost + outOfStateCost) / 2;
          if (
            avgCost < filters.annualCost.min ||
            avgCost > filters.annualCost.max
          ) {
            return false;
          }
        }

        // School type filter
        if (filters.schoolTypes.length > 0) {
          if (
            !filters.schoolTypes.includes(university.academicData.typeOfSchool)
          ) {
            return false;
          }
        }

        return true;
      });

      setFilteredUniversities(filtered);
      setIsLoading(false);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [initialUniversities, filters]);

  return {
    data: filteredUniversities,
    isLoading,
  };
}
