/**
 * Main Recommendation Engine
 * Orchestrates the entire recommendation generation process
 *
 * UPDATED: Now includes validation and sanitization from Python port
 */

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { UniversityRepository } from "@/lib/repositories/university-repository";
import { RecommendationScorer } from "./recommendation-scorer";
import { RecommendationEnricher } from "./recommendation-enricher";
import { academicProfileValidator } from "@/lib/validators/academic-profile-validator";
import {
  sanitizeForJson,
  sanitizeUniversityRecommendations,
} from "@/lib/utils/data-sanitization";
import { themes } from "@/lib/actions/preferences/themes-data";
import type {
  RecommendationRequest,
  UniversitySearchCriteria,
  EnrichedUniversity,
  RecommendationEngineResponse,
  RECOMMENDATION_STATUS,
} from "@/types/recommendation-engine";
import type { PreferencesData } from "@/types/preferences";

export class RecommendationEngine {
  private universityRepository: UniversityRepository;
  private scorer: RecommendationScorer;
  private enricher: RecommendationEnricher;

  constructor() {
    this.universityRepository = new UniversityRepository();
    this.scorer = new RecommendationScorer();
    this.enricher = new RecommendationEnricher(); // Uses Python config defaults
  }

  /**
   * Generate recommendations for a user
   */
  async generateRecommendations(
    userId: string,
    preferences: PreferencesData,
    academicData: {
      gpa: number;
      sat?: number;
      act?: number;
    },
    extracurriculars?: string[],
    recommendationId?: string
  ): Promise<RecommendationEngineResponse> {
    const startTime = Date.now();
    const performanceMetrics = {
      total_time: 0,
      university_search_time: 0,
      scoring_time: 0,
      batch_enrichment_time: 0,
      ai_enrichment_time: 0,
      persistence_time: 0,
      universities_processed: 0,
    };

    try {
      console.log("Starting recommendation generation for user:", userId);

      // Step 0: Validate and normalize academic profile
      const validationResult = academicProfileValidator.validate({
        gpa: academicData.gpa,
        sat_score: academicData.sat ?? null,
        act_score: academicData.act ?? null,
        gpa_scale: 4.0, // Default to 4.0, can be passed in if needed
      });

      if (!validationResult.isValid) {
        console.error(
          "Academic profile validation failed:",
          validationResult.errors
        );
        return {
          status: "error",
          recommendations: [],
          error: `Invalid academic profile: ${validationResult.errors.join(", ")}`,
          performance_metrics: {
            ...performanceMetrics,
            total_time: Date.now() - startTime,
          },
        };
      }

      // Log validation warnings
      if (validationResult.warnings.length > 0) {
        console.warn(
          "Academic profile validation warnings:",
          validationResult.warnings
        );
      }

      // Build request with normalized academic profile
      const request = this.buildRequest(
        userId,
        preferences,
        validationResult.normalizedProfile,
        extracurriculars || []
      );

      // Step 1: Find matching universities
      const searchStart = Date.now();
      const criteria = this.buildSearchCriteria(request);
      const matchingUniversities =
        await this.universityRepository.findMatchingUniversities(criteria);
      performanceMetrics.university_search_time = Date.now() - searchStart;

      console.log(`Found ${matchingUniversities.length} matching universities`);

      if (matchingUniversities.length === 0) {
        return {
          status: "no_matches",
          recommendations: [],
          error: "No matching universities found for your criteria",
          performance_metrics: {
            ...performanceMetrics,
            total_time: Date.now() - startTime,
          },
        };
      }

      // Step 2: Calculate scores for all universities
      const scoringStart = Date.now();
      const scoredUniversities = matchingUniversities.map((uni) =>
        this.scorer.calculateScores(uni, request.academic_profile)
      );
      performanceMetrics.scoring_time = Date.now() - scoringStart;

      console.log(`Scored ${scoredUniversities.length} universities`);

      // Step 3: Select top recommendations (2 per classification)
      const topRecommendations =
        this.scorer.selectTopRecommendations(scoredUniversities);

      console.log(`Selected ${topRecommendations.length} top recommendations`);

      // Update status to COMPLETED after core recommendations are done
      if (recommendationId) {
        await this.updateRecommendationStatus(
          recommendationId,
          "COMPLETED"
        );
        console.log(`Updated recommendation ${recommendationId} to COMPLETED status`);
      }

      // Step 4: Batch enrich with programs, athletics, and extracurriculars
      const enrichmentStart = Date.now();
      const universityIds = topRecommendations.map((uni) => uni.id);
      const cipPattern = criteria.cip_pattern;

      const [programsMap, athleticsMap, extracurricularsMap] =
        await Promise.all([
          this.universityRepository.getProgramsForUniversities(
            universityIds,
            cipPattern
          ),
          this.universityRepository.getAthleticsForUniversities(universityIds),
          this.universityRepository.getExtracurricularsForUniversities(
            universityIds
          ),
        ]);

      // Apply batch enrichment
      const batchEnrichedUniversities = topRecommendations.map((uni) => ({
        ...uni,
        programs: programsMap.get(uni.id) || [],
        athletics: athleticsMap.get(uni.id) || [],
        extracurriculars: extracurricularsMap.get(uni.id) || [],
      }));

      performanceMetrics.batch_enrichment_time = Date.now() - enrichmentStart;

      console.log("Batch enrichment completed");

      // Step 5: AI enrichment (optional - don't fail on errors)
      const aiStart = Date.now();
      let finalRecommendations: EnrichedUniversity[];
      let aiEnrichmentSucceeded = false;

      try {
        finalRecommendations = await this.enricher.enrichMultiple(
          batchEnrichedUniversities
        );
        aiEnrichmentSucceeded = true;
        console.log("AI enrichment completed successfully");
      } catch (error) {
        console.warn("AI enrichment failed, continuing without it:", error);
        // Add empty AI fields
        finalRecommendations = batchEnrichedUniversities.map((uni) => ({
          ...uni,
          reason: [],
          suggest: [],
        }));
      }

      performanceMetrics.ai_enrichment_time = Date.now() - aiStart;
      performanceMetrics.universities_processed = finalRecommendations.length;

      // Step 6: Persist to database
      const persistStart = Date.now();
      await this.persistRecommendations(
        userId,
        finalRecommendations,
        aiEnrichmentSucceeded,
        recommendationId
      );
      performanceMetrics.persistence_time = Date.now() - persistStart;

      performanceMetrics.total_time = Date.now() - startTime;

      console.log(
        `Recommendation generation completed in ${performanceMetrics.total_time}ms`
      );

      return {
        status: aiEnrichmentSucceeded ? "success_enriched" : "success",
        recommendations: finalRecommendations,
        performance_metrics: performanceMetrics,
      };
    } catch (error) {
      console.error("Error in recommendation engine:", error);
      performanceMetrics.total_time = Date.now() - startTime;

      return {
        status: "error",
        recommendations: [],
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred",
        performance_metrics: performanceMetrics,
      };
    }
  }

  /**
   * Build recommendation request from user data
   * Now accepts a normalized AcademicProfile from validator
   */
  private buildRequest(
    userId: string,
    preferences: PreferencesData,
    academicProfile: {
      gpa: number;
      sat_score?: number | null;
      act_score?: number | null;
      gpa_scale?: number;
    },
    extracurriculars: string[]
  ): RecommendationRequest {
    return {
      user_id: userId,
      academic_profile: academicProfile,
      preferences: {
        majors: preferences.academics?.major || [],
        preferred_states: Array.isArray(preferences.geography?.state) 
          ? preferences.geography.state 
          : preferences.geography?.state 
            ? [preferences.geography.state] 
            : [],
        campus_size: preferences.geography?.campusSize || null,
        campus_setting: preferences.geography?.campusSetting || null,
        course_rigor: preferences.is_rigor ? "true" : null,
        athletics: preferences.athletics?.collegiate || [],
        extracurriculars: extracurriculars,
        school_type: preferences.geography?.schoolType || null,
      },
    };
  }

  /**
   * Build search criteria from request
   */
  private buildSearchCriteria(
    request: RecommendationRequest
  ): UniversitySearchCriteria {
    // Build CIP pattern from majors
    const cipPattern = this.buildCipPattern(request.preferences.majors);

    // Process athletics
    const athleticsList = (request.preferences.athletics || []).map(
      (item) => item.sport
    );

    // Validate and sanitize inputs
    const studentSat = Math.max(
      0,
      Math.min(1600, request.academic_profile.sat_score || 0)
    );
    const studentAct = Math.max(
      0,
      Math.min(36, request.academic_profile.act_score || 0)
    );
    const studentGpa = Math.max(
      0.0,
      Math.min(4.0, request.academic_profile.gpa || 0.0)
    );

    const courseRigor =
      request.preferences.course_rigor?.toLowerCase() === "true";
    const courseRigorEnabled = !!request.preferences.course_rigor;

    return {
      cip_pattern: cipPattern,
      campus_size_param: request.preferences.campus_size || "",
      campus_size_numeric:
        parseInt(request.preferences.campus_size || "0") || 0,
      campus_setting_param: request.preferences.campus_setting || "",
      course_rigor_param: courseRigor,
      course_rigor_enabled: courseRigorEnabled,
      preferred_states: request.preferences.preferred_states || [],
      student_sat: studentSat,
      student_act: studentAct,
      student_gpa: studentGpa,
      athletics_list: athleticsList,
      extracurriculars_list: request.preferences.extracurriculars || [],
      school_type_param: request.preferences.school_type || "",
    };
  }

  /**
   * Build CIP code pattern from majors
   */
  private buildCipPattern(majors: string[]): string {
    if (!majors || majors.length === 0) {
      return "";
    }

    const cipData: string[] = [];

    for (const major of majors) {
      const theme = themes.find((t) => t.theme === major);
      if (theme) {
        for (const cip of theme.cip_codes) {
          cipData.push(String(cip));
        }
      }
    }

    if (cipData.length === 0) {
      return "";
    }

    // Convert to SQL SIMILAR TO pattern
    return cipData.map((cip) => cip.replace("*", "") + "%").join("|");
  }

  /**
   * Helper to update recommendation status
   */
  private async updateRecommendationStatus(
    recommendationId: string,
    status: string
  ): Promise<void> {
    await db
      .update(schema.recommendation)
      .set({ status })
      .where(eq(schema.recommendation.id, recommendationId));
  }

  /**
   * Persist recommendations to database
   * Includes data sanitization to prevent serialization issues
   */
  private async persistRecommendations(
    userId: string,
    recommendations: EnrichedUniversity[],
    aiEnriched: boolean,
    recommendationId?: string
  ): Promise<void> {
    try {
      // Sanitize recommendations before persisting
      const sanitizedRecommendations =
        sanitizeUniversityRecommendations(recommendations);

      // Use existing recommendationId or create new one
      let recId: string;
      if (recommendationId) {
        // Update existing recommendation with final status
        await this.updateRecommendationStatus(
          recommendationId,
          aiEnriched ? "COMPLETED_WITH_ENRICHMENT" : "COMPLETED"
        );
        recId = recommendationId;
        console.log(`Updated recommendation ${recommendationId} with final status`);
      } else {
        // Fallback: Create new recommendation record (shouldn't happen normally)
        const [recommendation] = await db
          .insert(schema.recommendation)
          .values({
            id: crypto.randomUUID(),
            userId: userId,
            createdAt: new Date().toISOString(),
            status: aiEnriched ? "COMPLETED_WITH_ENRICHMENT" : "COMPLETED",
          })
          .returning();
        recId = recommendation.id;
      }

      // Create recommended university records with sanitized data
      // Note: classification and zone saved for historical records but not displayed in UI
      const recommendedUniversities = sanitizedRecommendations.map((uni) => ({
        id: crypto.randomUUID(),
        recommendationId: recId,
        universityId: uni.id,
        userScore: uni.user_score,
        minScore: uni.min_score || null,
        maxScore: uni.max_score || null,
        acceptanceRate: uni.acceptance_rate || null,
        classification: uni.classification || "", // Saved for historical records
        zone: uni.zone || null, // Saved for historical records
        extraData: sanitizeForJson({
          name: uni.name,
          state: uni.state,
          programs: uni.programs,
          athletics: uni.athletics,
          extracurriculars: uni.extracurriculars,
          reason: uni.reason || [],
          suggest: uni.suggest || [],
          major_match: uni.major_match,
          location_match: uni.location_match,
          campus_setting_match: uni.campus_setting_match,
          campus_size_match: uni.campus_size_match,
          athletics_match: uni.athletics_match,
          extracurricular_match: uni.extracurricular_match,
          school_type_match: uni.school_type_match,
          academic_score: uni.academic_score,
          preferences_score: uni.preferences_score,
          activities_score: uni.activities_score,
          university_score: uni.university_score,
          school_size: uni.school_size,
          campus_setting: uni.campus_setting,
          sat_requirement_met: uni.sat_requirement_met,
          act_requirement_met: uni.act_requirement_met,
          gpa_requirement_met: uni.gpa_requirement_met,
          course_rigor_match: uni.course_rigor_match,
          s_card_id: uni.s_card_id,
        }),
      }));

      // Batch insert recommended universities
      if (recommendedUniversities.length > 0) {
        await db
          .insert(schema.recommendeduniversity)
          .values(recommendedUniversities);
      }

      console.log(
        `Persisted ${recommendedUniversities.length} recommendations to database`
      );
    } catch (error) {
      console.error("Error persisting recommendations:", error);
      throw new Error("Failed to persist recommendations to database");
    }
  }
}
