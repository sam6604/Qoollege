"use client";

import { useCallback, useMemo } from "react";
import { calculateUniversityScore } from "@/utils/university-scoring";
import type { UniversityData } from "@/types/playground";

export interface ThemeLite {
  theme: string;
  cip_codes?: (string | number)[];
}

export interface StudentProfileConfig {
  gpa: number;
  sat_composite: number;
  act_composite: number;
}

export interface UseRecommendationScoringInput {
  recommendations: UniversityData[];
  searchTerm: string;
  showOnlyPublished: boolean;
  studentProfile: StudentProfileConfig;
  selectedStates: string[];
  campusSetting: string;
  schoolSize: string;
  schoolType: string;
  selectedInterests: string[];
  selectedSports: string[];
  selectedMajors: string[];
  themes: ThemeLite[];
}

export function useRecommendationScoring({
  recommendations,
  searchTerm,
  showOnlyPublished,
  studentProfile,
  selectedStates,
  campusSetting,
  schoolSize,
  schoolType,
  selectedInterests,
  selectedSports,
  selectedMajors,
  themes,
}: UseRecommendationScoringInput) {
  const profileConfig = useMemo(() => {
    return {
      gpa: studentProfile.gpa,
      sat_composite: studentProfile.sat_composite,
      act_composite: studentProfile.act_composite,
      selectedStates,
      campusSetting,
      schoolSize,
      schoolType,
      selectedInterests,
      selectedSports,
      selectedMajors,
      selectedMajorCipPrefixes: selectedMajors
        .map((major) => {
          const theme = themes.find((t) => t.theme === major);
          const cipCode = theme && theme.cip_codes && theme.cip_codes.length > 0 ? String(theme.cip_codes[0]) : "";
          return cipCode.split(".")[0];
        })
        .filter((prefix) => prefix !== ""),
    };
  }, [
    studentProfile,
    selectedStates,
    campusSetting,
    schoolSize,
    schoolType,
    selectedInterests,
    selectedSports,
    selectedMajors,
    themes,
  ]);

  const filteredRecommendations = useMemo(() => {
    let filtered = recommendations;

    if (showOnlyPublished) {
      filtered = filtered.filter((rec) => rec.status === "active");
    }

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (rec) =>
          rec.name.toLowerCase().includes(lower) ||
          rec.state?.toLowerCase().includes(lower) ||
          rec.city?.toLowerCase().includes(lower)
      );
    }

    const sorted = [...filtered].sort((a, b) => {
      const scoreA = calculateUniversityScore(a, profileConfig).overallMatchPercentage;
      const scoreB = calculateUniversityScore(b, profileConfig).overallMatchPercentage;
      return scoreB - scoreA;
    });

    return sorted;
  }, [recommendations, showOnlyPublished, searchTerm, profileConfig]);

  const getCustomClassification = useCallback(
    (university: UniversityData): "Match" | "Safety" | "Target" | "Reach" => {
      const result = calculateUniversityScore(university, profileConfig);
      return result.classification;
    },
    [profileConfig]
  );

  const matchCriteriaCounts = useMemo(() => {
    const counts = { Match: 0, Safety: 0, Target: 0, Reach: 0 } as Record<
      "Match" | "Safety" | "Target" | "Reach",
      number
    >;

    filteredRecommendations.forEach((university) => {
      const customClassification = getCustomClassification(university);
      counts[customClassification]++;
    });

    return counts;
  }, [filteredRecommendations, getCustomClassification]);

  return { profileConfig, filteredRecommendations, getCustomClassification, matchCriteriaCounts };
}



