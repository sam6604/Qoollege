/**
 * Recommendation AI Enricher Service
 * Uses Vercel AI SDK with Google Gemini to enrich recommendations
 */

import { google } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import type {
  EnrichedUniversity,
  AIEnrichmentOutput,
} from "@/types/recommendation-engine";

// Schema for AI response
const enrichmentSchema = z.object({
  reason: z
    .array(z.string())
    .describe("Reasons why this university is recommended"),
  suggest: z
    .array(z.string())
    .describe("Suggestions for the student regarding this university"),
});

const batchEnrichmentSchema = z.array(enrichmentSchema);

export class RecommendationEnricher {
  private rateLimitDelay: number;

  constructor(rateLimitDelay = 1000) {
    this.rateLimitDelay = rateLimitDelay;
  }

  /**
   * Enrich a single university recommendation with AI insights
   */
  async enrichSingle(
    university: Partial<EnrichedUniversity>
  ): Promise<AIEnrichmentOutput> {
    try {
      const { object } = await generateObject({
        model: google("gemini-2.0-flash-exp"),
        schema: enrichmentSchema,
        prompt: `You are a helpful university recommendation assistant. You have been provided with a university recommendation 
that our system found to be a good match for the student based on various matching criteria.

Your task is to provide:
1. Clear, specific reasons why this university is recommended for the student (2-3 reasons)
2. Helpful suggestions for the student regarding this university (2-3 suggestions)

Focus on the match criteria that are true and provide actionable insights.
Keep reasons and suggestions concise but informative.

University Recommendation Data:
${JSON.stringify(
  {
    name: university.name,
    state: university.state,
    classification: university.classification,
    major_match: university.major_match,
    location_match: university.location_match,
    campus_setting_match: university.campus_setting_match,
    campus_size_match: university.campus_size_match,
    athletics_match: university.athletics_match,
    extracurricular_match: university.extracurricular_match,
    academic_score: university.academic_score,
    preferences_score: university.preferences_score,
    university_score: university.university_score,
  },
  null,
  2
)}`,
        temperature: 0.7,
        maxTokens: 2000,
      });

      return {
        reason: object.reason,
        suggest: object.suggest,
      };
    } catch (error) {
      console.error("Error enriching single university:", error);
      return {
        reason: [],
        suggest: [],
      };
    }
  }

  /**
   * Enrich a batch of university recommendations with AI insights
   * More efficient than individual calls
   */
  async enrichBatch(
    universities: Partial<EnrichedUniversity>[]
  ): Promise<AIEnrichmentOutput[]> {
    if (universities.length === 0) {
      return [];
    }

    try {
      // Prepare batch data
      const batchData = universities.map((uni) => ({
        name: uni.name,
        state: uni.state,
        classification: uni.classification,
        major_match: uni.major_match,
        location_match: uni.location_match,
        campus_setting_match: uni.campus_setting_match,
        campus_size_match: uni.campus_size_match,
        athletics_match: uni.athletics_match,
        extracurricular_match: uni.extracurricular_match,
        academic_score: uni.academic_score,
        preferences_score: uni.preferences_score,
        university_score: uni.university_score,
      }));

      const { object } = await generateObject({
        model: google("gemini-2.0-flash-exp"),
        schema: batchEnrichmentSchema,
        prompt: `You are a helpful university recommendation assistant. You have been provided with multiple university recommendations 
that our system found to be good matches for the student based on various matching criteria.

Your task is to provide for EACH university:
1. Clear, specific reasons why this university is recommended for the student (2-3 reasons)
2. Helpful suggestions for the student regarding this university (2-3 suggestions)

Focus on the match criteria that are true (marked as true in the data) and provide actionable insights.
Keep reasons and suggestions concise but informative.

Return an array with one object per university in the same order as provided.

Universities Batch Data:
${JSON.stringify(batchData, null, 2)}`,
        temperature: 0.7,
        maxTokens: 8000,
      });

      // Ensure we have results for all universities
      const results: AIEnrichmentOutput[] = [];
      for (let i = 0; i < universities.length; i++) {
        if (i < object.length) {
          results.push({
            reason: object[i].reason,
            suggest: object[i].suggest,
          });
        } else {
          results.push({ reason: [], suggest: [] });
        }
      }

      return results;
    } catch (error) {
      console.error("Error enriching batch of universities:", error);
      // Return empty enrichment for all universities
      return universities.map(() => ({
        reason: [],
        suggest: [],
      }));
    }
  }

  /**
   * Enrich multiple universities with intelligent batching
   * Groups similar universities and processes them together
   */
  async enrichMultiple(
    universities: Partial<EnrichedUniversity>[]
  ): Promise<EnrichedUniversity[]> {
    if (universities.length === 0) {
      return [];
    }

    const enriched: EnrichedUniversity[] = [];

    // Group universities by classification for batch processing
    const batches = this.groupUniversitiesForBatching(universities);

    for (const batch of batches) {
      try {
        const batchEnrichments = await this.enrichBatch(batch);

        // Apply enrichments
        for (let i = 0; i < batch.length; i++) {
          enriched.push({
            ...batch[i],
            reason: batchEnrichments[i]?.reason || [],
            suggest: batchEnrichments[i]?.suggest || [],
          } as EnrichedUniversity);
        }

        // Rate limiting between batches
        if (batches.length > 1) {
          await this.delay(this.rateLimitDelay);
        }
      } catch (error) {
        console.error("Error processing batch:", error);
        // Add universities without enrichment
        for (const uni of batch) {
          enriched.push({
            ...uni,
            reason: [],
            suggest: [],
          } as EnrichedUniversity);
        }
      }
    }

    return enriched;
  }

  /**
   * Group universities for efficient batch processing
   * Groups by classification and similar characteristics
   */
  private groupUniversitiesForBatching(
    universities: Partial<EnrichedUniversity>[]
  ): Partial<EnrichedUniversity>[][] {
    // Group by classification
    const groups: Record<string, Partial<EnrichedUniversity>[]> = {};

    for (const uni of universities) {
      const key = uni.classification || "Unknown";
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(uni);
    }

    // Convert to batches of max 3 universities each
    const batches: Partial<EnrichedUniversity>[][] = [];
    for (const group of Object.values(groups)) {
      for (let i = 0; i < group.length; i += 3) {
        batches.push(group.slice(i, i + 3));
      }
    }

    return batches;
  }

  /**
   * Delay helper for rate limiting
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
