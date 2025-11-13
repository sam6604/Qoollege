/**
 * Recommendation Scoring Service
 * Calculates match scores for universities based on student profile
 *
 * Implements a weighted scoring algorithm with three main components:
 * - Academic (40%): GPA, test scores, major match, course rigor
 * - Institutional Preferences (20%): Location, campus size/setting, school type
 * - Activities (40%): Athletics and extracurricular activities
 */

import {
  AcademicScoreWeights,
  PreferenceScoreWeights,
  ActivityScoreWeights,
  FinalScoringWeights,
} from "@/constants/scoring";
import type {
  UniversityMatch,
  ScoredUniversity,
  AcademicProfile,
} from "@/types/recommendation-engine";
import { classifyUniversity, type Classification } from "./recommendation-classifier";

export class RecommendationScorer {
  /**
   * Calculate all scores for a university
   * Returns a comprehensive score including component breakdowns
   */
  calculateScores(
    university: UniversityMatch,
    academicProfile: AcademicProfile
  ): ScoredUniversity {
    // Calculate component scores
    const academic_score = this.calculateAcademicScore(
      university,
      academicProfile
    );
    const preferences_score = this.calculatePreferencesScore(university);
    const activities_score = this.calculateActivitiesScore(university);

    // Overall university score (weighted average)
    // Formula: academic * 0.40 + preferences * 0.20 + activities * 0.40
    const university_score =
      academic_score * FinalScoringWeights.ACADEMIC +
      preferences_score * FinalScoringWeights.PREFERENCES +
      activities_score * FinalScoringWeights.ACTIVITIES;

    // V2 Lite: Classify university based on acceptance rate and fit score
    const acceptanceRate = university.admission_rate || 0;
    const classificationResult = classifyUniversity(acceptanceRate, university_score);
    const classification = classificationResult.classification;
    const zone = undefined;

    return {
      ...university,
      academic_score,
      preferences_score,
      activities_score,
      university_score,
      classification,
      zone,
      user_score: academicProfile.sat_score || academicProfile.act_score || 0,
      min_score: university.sat_perc25 || university.act_perc25 || 0,
      max_score: university.sat_perc75 || university.act_perc75 || 0,
      acceptance_rate: university.admission_rate || 0,
    };
  }

  /**
   * Calculate academic score (0-100 scale)
   *
   * Formula:
   * gpa_requirement_met * 50 +
   * (sat_requirement_met | act_requirement_met) * 20 +
   * major_match * 20 +
   * course_rigor_match * 10
   */
  private calculateAcademicScore(
    university: UniversityMatch,
    academicProfile: AcademicProfile
  ): number {
    const score =
      (university.gpa_requirement_met ? 1 : 0) *
        AcademicScoreWeights.GPA_REQUIREMENT +
      (university.sat_requirement_met || university.act_requirement_met
        ? 1
        : 0) *
        AcademicScoreWeights.TEST_SCORES +
      (university.major_match ? 1 : 0) * AcademicScoreWeights.MAJOR_MATCH +
      (university.course_rigor_match ? 1 : 0) *
        AcademicScoreWeights.COURSE_RIGOR;

    return score;
  }

  /**
   * Calculate institutional preferences score (0-100 scale)
   *
   * Formula:
   * location_match * 50 +
   * campus_size_match * 30 +
   * campus_setting_match * 10 +
   * school_type_match * 10
   */
  private calculatePreferencesScore(university: UniversityMatch): number {
    const score =
      (university.location_match ? 1 : 0) *
        PreferenceScoreWeights.LOCATION_MATCH +
      (university.campus_size_match ? 1 : 0) *
        PreferenceScoreWeights.CAMPUS_SIZE +
      (university.campus_setting_match ? 1 : 0) *
        PreferenceScoreWeights.CAMPUS_SETTING +
      (university.school_type_match ? 1 : 0) *
        PreferenceScoreWeights.SCHOOL_TYPE;

    return score;
  }

  /**
   * Calculate activities score (0-100 scale)
   *
   * Formula:
   * athletics_match * 50 +
   * extracurricular_match * 50
   */
  private calculateActivitiesScore(university: UniversityMatch): number {
    const score =
      (university.athletics_match ? 1 : 0) * ActivityScoreWeights.ATHLETICS +
      (university.extracurricular_match ? 1 : 0) *
        ActivityScoreWeights.EXTRACURRICULARS;

    return score;
  }

  /**
   * DEPRECATED: Classification logic removed from UI
   * This method is no longer used but kept for reference
   * Universities are now selected purely by score ranking
   */

  /**
   * Convert ACT score to SAT equivalent using official concordance tables
   * Based on College Board ACT-SAT concordance data
   */
  convertActToSat(actScore: number): number {
    const actToSatMap: Record<number, number> = {
      36: 1600,
      35: 1560,
      34: 1520,
      33: 1480,
      32: 1440,
      31: 1400,
      30: 1370,
      29: 1330,
      28: 1300,
      27: 1260,
      26: 1220,
      25: 1190,
      24: 1160,
      23: 1130,
      22: 1100,
      21: 1060,
      20: 1030,
      19: 1000,
      18: 970,
      17: 930,
      16: 890,
      15: 850,
      14: 800,
      13: 760,
      12: 710,
      11: 670,
      10: 630,
      9: 590,
      8: 550,
      7: 510,
      6: 470,
      5: 430,
      4: 400,
      3: 400,
      2: 400,
      1: 400,
    };

    return actToSatMap[Math.round(actScore)] || 400;
  }

  /**
   * V2 Lite: Select top recommendations with 2-2-2 balanced selection
   * 
   * Returns 6 universities balanced across classifications:
   * - 2 SAFE schools
   * - 2 TARGET schools
   * - 2 REACH schools
   * 
   * With fallback logic if bins have insufficient universities.
   */
  selectTopRecommendations(
    scoredUniversities: ScoredUniversity[]
  ): ScoredUniversity[] {
    console.log(`\n=== V2 Lite Selection Debug ===`);
    console.log(
      `Total universities before dedup: ${scoredUniversities.length}`
    );

    // Remove duplicates
    const uniqueUniversities = Array.from(
      new Map(scoredUniversities.map((uni) => [uni.id, uni])).values()
    );
    console.log(
      `Unique universities after dedup: ${uniqueUniversities.length}`
    );

    // Filter out universities with acceptance rate of 0 (missing data or non-traditional admissions)
    const validUniversities = uniqueUniversities.filter(
      (uni) => (uni.acceptance_rate || 0) > 0
    );
    console.log(
      `Valid universities after filtering 0% acceptance: ${validUniversities.length} (filtered out: ${uniqueUniversities.length - validUniversities.length})`
    );

    // Separate universities into classification bins
    const safeBin: ScoredUniversity[] = [];
    const targetBin: ScoredUniversity[] = [];
    const reachBin: ScoredUniversity[] = [];

    for (const uni of validUniversities) {
      switch (uni.classification) {
        case "SAFE":
          safeBin.push(uni);
          break;
        case "TARGET":
          targetBin.push(uni);
          break;
        case "REACH":
          reachBin.push(uni);
          break;
        default:
          // If classification is missing, add to target bin as fallback
          targetBin.push(uni);
      }
    }

    // Sort each bin by university_score (descending) then school_size (descending)
    const sortBin = (bin: ScoredUniversity[]) =>
      bin.sort((a, b) => {
        const scoreDiff = b.university_score - a.university_score;
        if (scoreDiff !== 0) return scoreDiff;
        return (b.school_size || 0) - (a.school_size || 0);
      });

    sortBin(safeBin);
    sortBin(targetBin);
    sortBin(reachBin);

    console.log(`\nClassification Bins:`);
    console.log(`  SAFE: ${safeBin.length} universities`);
    console.log(`  TARGET: ${targetBin.length} universities`);
    console.log(`  REACH: ${reachBin.length} universities`);

    // Select top 2 from each bin (or as many as available)
    const selected: ScoredUniversity[] = [];
    const safeCount = Math.min(safeBin.length, 2);
    const targetCount = Math.min(targetBin.length, 2);
    const reachCount = Math.min(reachBin.length, 2);

    selected.push(...safeBin.slice(0, safeCount));
    selected.push(...targetBin.slice(0, targetCount));
    selected.push(...reachBin.slice(0, reachCount));

    // Fallback logic: Fill deficit from other bins
    // Priority order: Target > Reach > Safe
    let deficit = 6 - selected.length;

    if (deficit > 0 && targetBin.length > targetCount) {
      const extra = targetBin.slice(targetCount, targetCount + deficit);
      selected.push(...extra);
      deficit -= extra.length;
      console.log(`  Added ${extra.length} extra TARGET schools`);
    }

    if (deficit > 0 && reachBin.length > reachCount) {
      const extra = reachBin.slice(reachCount, reachCount + deficit);
      selected.push(...extra);
      deficit -= extra.length;
      console.log(`  Added ${extra.length} extra REACH schools`);
    }

    if (deficit > 0 && safeBin.length > safeCount) {
      const extra = safeBin.slice(safeCount, safeCount + deficit);
      selected.push(...extra);
      deficit -= extra.length;
      console.log(`  Added ${extra.length} extra SAFE schools`);
    }

    console.log(`\n2-2-2 Balanced Selection (${selected.length} total):`);
    
    // Group by classification for display
    const selectedSafe = selected.filter((u) => u.classification === "SAFE");
    const selectedTarget = selected.filter((u) => u.classification === "TARGET");
    const selectedReach = selected.filter((u) => u.classification === "REACH");

    console.log(`\n  SAFE (${selectedSafe.length}):`);
    selectedSafe.forEach((uni, idx) => {
      console.log(
        `    ${idx + 1}. ${uni.name} (score: ${uni.university_score.toFixed(2)}, acceptance: ${((uni.acceptance_rate || 0) * 100).toFixed(1)}%)`
      );
    });

    console.log(`\n  TARGET (${selectedTarget.length}):`);
    selectedTarget.forEach((uni, idx) => {
      console.log(
        `    ${idx + 1}. ${uni.name} (score: ${uni.university_score.toFixed(2)}, acceptance: ${((uni.acceptance_rate || 0) * 100).toFixed(1)}%)`
      );
    });

    console.log(`\n  REACH (${selectedReach.length}):`);
    selectedReach.forEach((uni, idx) => {
      console.log(
        `    ${idx + 1}. ${uni.name} (score: ${uni.university_score.toFixed(2)}, acceptance: ${((uni.acceptance_rate || 0) * 100).toFixed(1)}%)`
      );
    });

    console.log(`\n=== End V2 Lite Selection Debug ===\n`);

    return selected;
  }
}
