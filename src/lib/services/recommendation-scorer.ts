/**
 * Recommendation Scoring Service
 * Calculates match scores for universities based on student profile
 */

import type {
  UniversityMatch,
  ScoredUniversity,
  AcademicProfile,
} from "@/types/recommendation-engine";

export class RecommendationScorer {
  /**
   * Calculate all scores for a university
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
    const university_score =
      academic_score * 0.5 + preferences_score * 0.3 + activities_score * 0.2;

    // Classify the university
    const classification = this.classifyUniversity(university, academicProfile);

    // Determine zone
    const zone = this.determineZone(classification);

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
   * Calculate academic score based on test scores and GPA
   */
  private calculateAcademicScore(
    university: UniversityMatch,
    academicProfile: AcademicProfile
  ): number {
    let score = 0;
    let components = 0;

    // SAT score component
    if (academicProfile.sat_score && university.sat_avg) {
      const satDiff = Math.abs(academicProfile.sat_score - university.sat_avg);
      const satScore = Math.max(0, 100 - satDiff / 4); // Normalize to 0-100
      score += satScore;
      components++;
    }

    // ACT score component
    if (academicProfile.act_score && university.act_avg) {
      const actDiff = Math.abs(academicProfile.act_score - university.act_avg);
      const actScore = Math.max(0, 100 - actDiff * 2.78); // Normalize to 0-100
      score += actScore;
      components++;
    }

    // GPA component
    if (academicProfile.gpa && university.cgpa_avg) {
      const gpaDiff = Math.abs(academicProfile.gpa - university.cgpa_avg);
      const gpaScore = Math.max(0, 100 - gpaDiff * 25); // Normalize to 0-100
      score += gpaScore;
      components++;
    }

    // Requirement met bonuses
    if (university.sat_requirement_met) {
      score += 20;
      components++;
    }
    if (university.act_requirement_met) {
      score += 20;
      components++;
    }
    if (university.gpa_requirement_met) {
      score += 20;
      components++;
    }

    return components > 0 ? score / components : 50; // Default to 50 if no components
  }

  /**
   * Calculate preferences score based on location, campus, etc.
   */
  private calculatePreferencesScore(university: UniversityMatch): number {
    let score = 0;
    let maxScore = 0;

    // Major match (most important)
    maxScore += 40;
    if (university.major_match) {
      score += 40;
    }

    // Location match
    maxScore += 20;
    if (university.location_match) {
      score += 20;
    }

    // Campus setting match
    maxScore += 15;
    if (university.campus_setting_match) {
      score += 15;
    }

    // Campus size match
    maxScore += 15;
    if (university.campus_size_match) {
      score += 15;
    }

    // Course rigor match
    maxScore += 10;
    if (university.course_rigor_match) {
      score += 10;
    }

    return maxScore > 0 ? (score / maxScore) * 100 : 50;
  }

  /**
   * Calculate activities score based on athletics and extracurriculars
   */
  private calculateActivitiesScore(university: UniversityMatch): number {
    let score = 0;
    let maxScore = 0;

    // Athletics match
    maxScore += 50;
    if (university.athletics_match) {
      score += 50;
    }

    // Extracurricular match
    maxScore += 50;
    if (university.extracurricular_match) {
      score += 50;
    }

    return maxScore > 0 ? (score / maxScore) * 100 : 50;
  }

  /**
   * Classify university into Safety, Target, or Reach
   */
  private classifyUniversity(
    university: UniversityMatch,
    academicProfile: AcademicProfile
  ): string {
    // Use SAT scores for classification
    const studentSat = academicProfile.sat_score || 0;
    const uniSat25 = university.sat_perc25 || 0;
    const uniSat75 = university.sat_perc75 || 0;

    // If SAT not available, use ACT
    let studentScore = studentSat;
    let uni25 = uniSat25;
    let uni75 = uniSat75;

    if (!studentSat && academicProfile.act_score) {
      // Convert ACT to SAT equivalent
      studentScore = this.convertActToSat(academicProfile.act_score);
      if (university.act_perc25) {
        uni25 = this.convertActToSat(university.act_perc25);
      }
      if (university.act_perc75) {
        uni75 = this.convertActToSat(university.act_perc75);
      }
    }

    // Classify based on score ranges
    if (studentScore >= uni75) {
      return "Safety";
    } else if (studentScore >= uni25) {
      return "Target";
    } else {
      return "Reach";
    }
  }

  /**
   * Determine zone based on classification
   */
  private determineZone(classification: string): string {
    switch (classification) {
      case "Safety":
        return "Safe";
      case "Target":
        return "Likely";
      case "Reach":
        return "Reach";
      default:
        return "Unknown";
    }
  }

  /**
   * Convert ACT score to SAT equivalent
   */
  private convertActToSat(actScore: number): number {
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
   * Returns top 2 from each classification (Safety, Target, Reach)
   */
  selectTopRecommendations(
    scoredUniversities: ScoredUniversity[]
  ): ScoredUniversity[] {
    // Group by classification
    const grouped = scoredUniversities.reduce(
      (acc, uni) => {
        if (!acc[uni.classification]) {
          acc[uni.classification] = [];
        }
        acc[uni.classification].push(uni);
        return acc;
      },
      {} as Record<string, ScoredUniversity[]>
    );

    // Sort each group and take top 2
    const topRecommendations: ScoredUniversity[] = [];

    for (const classification of Object.keys(grouped)) {
      const sorted = grouped[classification].sort((a, b) => {
        // First sort by university_score
        if (b.university_score !== a.university_score) {
          return b.university_score - a.university_score;
        }
        // Then by school_size (prefer larger schools)
        return (b.school_size || 0) - (a.school_size || 0);
      });

      // Take top 2 from this classification
      topRecommendations.push(...sorted.slice(0, 2));
    }

    return topRecommendations;
  }
}
