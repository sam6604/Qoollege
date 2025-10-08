/**
 * Recommendation Scoring Service
 * Calculates match scores for universities based on student profile
 *
 * PORTED FROM: old-backend/support/vectorized_operations.py
 * Uses the exact same scoring algorithm as the Python implementation
 */

import {
  AcademicScoreWeights,
  PreferenceScoreWeights,
  ActivityScoreWeights,
  FinalScoringWeights,
  ScoreThresholds,
  ClassificationType,
  getZoneFromClassification,
} from "@/constants/scoring";
import type {
  UniversityMatch,
  ScoredUniversity,
  AcademicProfile,
} from "@/types/recommendation-engine";

export class RecommendationScorer {
  /**
   * Calculate all scores for a university
   * Matches Python's VectorizedScorer.calculate_all_scores()
   */
  calculateScores(
    university: UniversityMatch,
    academicProfile: AcademicProfile
  ): ScoredUniversity {
    // Calculate component scores using Python's exact algorithm
    const academic_score = this.calculateAcademicScore(
      university,
      academicProfile
    );
    const preferences_score = this.calculatePreferencesScore(university);
    const activities_score = this.calculateActivitiesScore(university);

    // Overall university score (weighted average) - Python formula
    // Python: academic * 0.40 + preferences * 0.30 + activities * 0.30
    const university_score =
      academic_score * FinalScoringWeights.ACADEMIC +
      preferences_score * FinalScoringWeights.PREFERENCES +
      activities_score * FinalScoringWeights.ACTIVITIES;

    // Classify the university using score thresholds (not percentiles)
    const classification = this.classifyUniversity(
      university,
      university_score
    );

    // Determine zone from classification
    const zone = getZoneFromClassification(classification);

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
   * Calculate academic score using Python's component-based algorithm
   * Python: _calculate_academic_scores_vectorized()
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
   * Calculate preferences score using Python's component-based algorithm
   * Python: _calculate_preferences_scores_vectorized()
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
   * Calculate activities score using Python's component-based algorithm
   * Python: _calculate_activities_scores_vectorized()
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
   * Classify university using score thresholds (Python algorithm)
   * Python: _calculate_classifications_vectorized()
   *
   * Logic:
   * 1. Perfect Match: All 7 criteria matched (major, campus_size, campus_setting,
   *    location, athletics, extracurricular, school_type)
   * 2. Safety: score >= 80
   * 3. Target: 50 <= score < 80
   * 4. Reach: score < 50
   */
  private classifyUniversity(
    university: UniversityMatch,
    universityScore: number
  ): ClassificationType {
    // Check for perfect match first (all 7 criteria)
    const isPerfectMatch =
      university.major_match &&
      university.campus_size_match &&
      university.campus_setting_match &&
      university.location_match &&
      university.athletics_match &&
      university.extracurricular_match &&
      university.school_type_match;

    if (isPerfectMatch) {
      return ClassificationType.MATCH;
    }

    // Score-based classification
    if (universityScore >= ScoreThresholds.SAFETY_SCHOOL_MIN) {
      return ClassificationType.SAFETY;
    } else if (universityScore >= ScoreThresholds.TARGET_SCHOOL_MIN) {
      return ClassificationType.TARGET;
    } else {
      return ClassificationType.REACH;
    }
  }

  /**
   * Convert ACT score to SAT equivalent using concordance tables
   * Python: AcademicProfile._convert_act_to_sat()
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
   * Select top recommendations by classification
   * Python: OptimizedRecommendationEngine._vectorized_scoring()
   *
   * Returns top 2 from each classification, sorted by:
   * 1. classification (ascending)
   * 2. university_score (descending - HIGHEST SCORES FIRST) ← PRIMARY SORT
   * 3. school_size (descending - tiebreaker for same scores) ← TIEBREAKER
   *
   * Python uses: ['classification', 'university_score', 'school_size']
   */
  selectTopRecommendations(
    scoredUniversities: ScoredUniversity[]
  ): ScoredUniversity[] {
    console.log(`\n=== Selection Debug ===`);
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

    // Group by classification
    const grouped = uniqueUniversities.reduce(
      (acc, uni) => {
        if (!acc[uni.classification]) {
          acc[uni.classification] = [];
        }
        acc[uni.classification].push(uni);
        return acc;
      },
      {} as Record<string, ScoredUniversity[]>
    );

    // Log classification distribution
    console.log(`\nClassification distribution:`);
    for (const [classification, universities] of Object.entries(grouped)) {
      console.log(`  ${classification}: ${universities.length} universities`);
      // Log top 3 by score in each classification
      const top3 = universities
        .sort((a, b) => b.university_score - a.university_score)
        .slice(0, 3)
        .map(
          (u) =>
            `${u.name} (score: ${u.university_score.toFixed(2)}, size: ${u.school_size})`
        );
      top3.forEach((info, idx) => console.log(`    ${idx + 1}. ${info}`));
    }

    // Sort each group by university_score FIRST, then school_size
    const topRecommendations: ScoredUniversity[] = [];

    // Define classification order for sorting
    const classificationOrder = {
      [ClassificationType.MATCH]: 0,
      [ClassificationType.SAFETY]: 1,
      [ClassificationType.TARGET]: 2,
      [ClassificationType.REACH]: 3,
    };

    for (const [classification, universities] of Object.entries(grouped)) {
      const sorted = universities.sort((a, b) => {
        // PRIMARY: Sort by university_score (descending - higher scores first)
        const scoreDiff = b.university_score - a.university_score;
        if (scoreDiff !== 0) {
          return scoreDiff;
        }
        // TIEBREAKER: Then by school_size (descending - larger schools for same score)
        return (b.school_size || 0) - (a.school_size || 0);
      });

      // Take top 2 from this classification
      const selected = sorted.slice(0, 2);
      console.log(`\nSelected from ${classification}:`);
      selected.forEach((uni, idx) => {
        console.log(
          `  ${idx + 1}. ${uni.name} (score: ${uni.university_score.toFixed(2)}, academic: ${uni.academic_score.toFixed(2)}, pref: ${uni.preferences_score.toFixed(2)}, activities: ${uni.activities_score.toFixed(2)})`
        );
      });
      topRecommendations.push(...selected);
    }

    console.log(`\nTotal selected: ${topRecommendations.length}`);
    console.log(`=== End Selection Debug ===\n`);

    // Final sort by classification order
    topRecommendations.sort((a, b) => {
      const orderA =
        classificationOrder[a.classification as ClassificationType] ?? 999;
      const orderB =
        classificationOrder[b.classification as ClassificationType] ?? 999;
      return orderA - orderB;
    });

    return topRecommendations;
  }
}
