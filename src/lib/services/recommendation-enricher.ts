/**
 * Recommendation AI Enricher Service
 * Uses Vercel AI SDK with Google Gemini to enrich recommendations
 *
 * ENHANCED: Matches Python's AIRecommendationEnricher batching strategy
 */

import { google } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { env } from "@/env";
import { APIConfig } from "@/constants/scoring";
import type {
  EnrichedUniversity,
  AIEnrichmentOutput,
} from "@/types/recommendation-engine";

// Ensure API key is available
if (!env.GEMINI_API_KEY) {
  throw new Error(
    "GEMINI_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY environment variable is not set"
  );
}

// Set the environment variable that @ai-sdk/google expects by default
if (
  typeof process !== "undefined" &&
  !process.env.GOOGLE_GENERATIVE_AI_API_KEY
) {
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = env.GEMINI_API_KEY;
}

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
  private batchSize: number;

  constructor(
    rateLimitDelay = APIConfig.GEMINI_RATE_LIMIT_DELAY * 1000, // Convert to ms
    batchSize = APIConfig.BATCH_SIZE
  ) {
    this.rateLimitDelay = rateLimitDelay;
    this.batchSize = batchSize;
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
        prompt: this.buildSingleEnrichmentPrompt(university),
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
   * Python: _generate_batch_ai_content()
   */
  async enrichBatch(
    universities: Partial<EnrichedUniversity>[]
  ): Promise<AIEnrichmentOutput[]> {
    if (universities.length === 0) {
      return [];
    }

    try {
      // Prepare batch data - only include relevant fields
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
        school_type_match: uni.school_type_match,
        academic_score: uni.academic_score,
        preferences_score: uni.preferences_score,
        university_score: uni.university_score,
      }));

      const { object } = await generateObject({
        model: google("gemini-2.0-flash-exp"),
        schema: batchEnrichmentSchema,
        prompt: this.buildBatchEnrichmentPrompt(batchData),
        temperature: 0.7,
        maxTokens: 8000, // Higher limit for batch processing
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
          // Fallback if AI didn't return enough results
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
   * Python: enrich_batch() with smart grouping
   *
   * Groups by (classification, major_match, location_match) for better context
   */
  async enrichMultiple(
    universities: Partial<EnrichedUniversity>[]
  ): Promise<EnrichedUniversity[]> {
    if (universities.length === 0) {
      return [];
    }

    console.log(
      `Starting AI enrichment for ${universities.length} universities`
    );

    const enriched: EnrichedUniversity[] = [];

    // Group universities by classification and match patterns for better batching
    const batches = this.groupUniversitiesForBatching(universities);

    console.log(`Created ${batches.length} batches for AI enrichment`);

    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];

      try {
        console.log(
          `Processing batch ${batchIndex + 1}/${batches.length} (${batch.length} universities)`
        );

        const batchEnrichments = await this.enrichBatch(batch);

        // Apply enrichments
        for (let i = 0; i < batch.length; i++) {
          enriched.push({
            ...batch[i],
            reason: batchEnrichments[i]?.reason || [],
            suggest: batchEnrichments[i]?.suggest || [],
          } as EnrichedUniversity);
        }

        // Intelligent rate limiting between batches
        // Python: max(MIN_DELAY_BETWEEN_CALLS, batch_size * DELAY_PER_UNIVERSITY)
        if (batchIndex < batches.length - 1) {
          const delay = this.calculateIntelligentDelay(batch.length);
          console.log(
            `Waiting ${delay}ms before next batch (rate limiting)...`
          );
          await this.delay(delay);
        }
      } catch (error) {
        console.error(`Error processing batch ${batchIndex + 1}:`, error);
        // Add universities without enrichment on error
        for (const uni of batch) {
          enriched.push({
            ...uni,
            reason: [],
            suggest: [],
          } as EnrichedUniversity);
        }
      }
    }

    console.log(`AI enrichment completed for ${enriched.length} universities`);

    return enriched;
  }

  /**
   * Group universities for efficient batch processing
   * Python-inspired: Groups by classification, major_match, and location_match
   *
   * This creates batches with similar universities for better AI context
   */
  private groupUniversitiesForBatching(
    universities: Partial<EnrichedUniversity>[]
  ): Partial<EnrichedUniversity>[][] {
    // Create grouping key based on classification and key match criteria
    const groups: Map<string, Partial<EnrichedUniversity>[]> = new Map();

    for (const uni of universities) {
      // Create a composite key for intelligent grouping
      const key = this.createBatchingKey(uni);

      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(uni);
    }

    // Convert groups to batches of max batchSize (default: 3) universities each
    const batches: Partial<EnrichedUniversity>[][] = [];

    for (const group of groups.values()) {
      for (let i = 0; i < group.length; i += this.batchSize) {
        batches.push(group.slice(i, i + this.batchSize));
      }
    }

    return batches;
  }

  /**
   * Create a batching key for intelligent grouping
   * Groups universities with similar characteristics together
   */
  private createBatchingKey(uni: Partial<EnrichedUniversity>): string {
    const classification = uni.classification || "Unknown";
    const majorMatch = uni.major_match ? "major" : "no-major";
    const locationMatch = uni.location_match ? "location" : "no-location";

    return `${classification}_${majorMatch}_${locationMatch}`;
  }

  /**
   * Calculate intelligent delay based on batch size
   * Python: max(MIN_DELAY_BETWEEN_CALLS, batch_size * DELAY_PER_UNIVERSITY)
   */
  private calculateIntelligentDelay(batchSize: number): number {
    const minDelay = APIConfig.MIN_DELAY_BETWEEN_CALLS * 1000; // Convert to ms
    const calculatedDelay = batchSize * APIConfig.DELAY_PER_UNIVERSITY * 1000; // Convert to ms

    return Math.max(minDelay, calculatedDelay);
  }

  /**
   * Build prompt for single university enrichment
   */
  private buildSingleEnrichmentPrompt(
    university: Partial<EnrichedUniversity>
  ): string {
    return `You are a helpful university recommendation assistant. You have been provided with a university recommendation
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
    school_type_match: university.school_type_match,
    academic_score: university.academic_score,
    preferences_score: university.preferences_score,
    university_score: university.university_score,
  },
  null,
  2
)}`;
  }

  /**
   * Build prompt for batch enrichment
   */
  private buildBatchEnrichmentPrompt(batchData: any[]): string {
    return `You are a helpful university recommendation assistant. You have been provided with multiple university recommendations
that our system found to be good matches for the student based on various matching criteria.

Your task is to provide for EACH university:
1. Clear, specific reasons why this university is recommended for the student (2-3 reasons)
2. Helpful suggestions for the student regarding this university (2-3 suggestions)

Focus on the match criteria that are true (marked as true in the data) and provide actionable insights.
Keep reasons and suggestions concise but informative.

Return an array with one object per university in the same order as provided.

Universities Batch Data:
${JSON.stringify(batchData, null, 2)}`;
  }

  /**
   * Delay helper for rate limiting
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
