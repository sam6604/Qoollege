/**
 * Recommendation AI Enricher Service - V2 Lite
 * Uses Vercel AI SDK with Google Gemini to enrich recommendations
 * with personalized insights, improvement suggestions, competitive context, and fit highlights
 *
 * V2 Enhancements:
 * - Detailed student profile context
 * - University profile with acceptance rate and programs
 * - Classification-specific advice (SAFE/TARGET/REACH)
 * - Structured output with 4 enrichment fields
 */

import { google } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { env } from "@/env";
import { APIConfig } from "@/constants/scoring";
import type {
  EnrichedUniversity,
  AIEnrichmentOutput,
  AcademicProfile,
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

// V2 Schema for AI response
const enrichmentSchema = z.object({
  personalized_reasons: z
    .array(z.string())
    .min(3)
    .max(5)
    .describe("3-5 specific reasons why this university matches the student's profile"),
  improvement_suggestions: z
    .string()
    .describe("A paragraph with actionable advice on how to strengthen the application for this university"),
  competitive_context: z
    .string()
    .describe("2-3 sentences explaining the acceptance rate, typical admitted student profile, and competitiveness"),
  fit_highlights: z
    .array(z.string())
    .min(2)
    .max(3)
    .describe("2-3 bullet points highlighting specific preference matches and why the fit score is high"),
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
   * Enrich a single university recommendation with AI insights (V2)
   */
  async enrichSingle(
    university: Partial<EnrichedUniversity>,
    studentProfile?: {
      gpa: number;
      sat?: number;
      act?: number;
      majors: string[];
      extracurriculars: string[];
    }
  ): Promise<AIEnrichmentOutput> {
    try {
      const { object } = await generateObject({
        model: google("gemini-2.0-flash-exp"),
        schema: enrichmentSchema,
        prompt: this.buildV2SingleEnrichmentPrompt(university, studentProfile),
        temperature: 0.7,
        maxTokens: 2000,
      });

      return {
        personalized_reasons: object.personalized_reasons,
        improvement_suggestions: object.improvement_suggestions,
        competitive_context: object.competitive_context,
        fit_highlights: object.fit_highlights,
      };
    } catch (error) {
      console.error("Error enriching single university:", error);
      return {
        personalized_reasons: [],
        improvement_suggestions: "",
        competitive_context: "",
        fit_highlights: [],
      };
    }
  }

  /**
   * Enrich a batch of university recommendations with AI insights (V2)
   * More efficient than individual calls
   */
  async enrichBatch(
    universities: Partial<EnrichedUniversity>[],
    studentProfile?: {
      gpa: number;
      sat?: number;
      act?: number;
      majors: string[];
      extracurriculars: string[];
    }
  ): Promise<AIEnrichmentOutput[]> {
    if (universities.length === 0) {
      return [];
    }

    try {
      const { object } = await generateObject({
        model: google("gemini-2.0-flash-exp"),
        schema: batchEnrichmentSchema,
        prompt: this.buildV2BatchEnrichmentPrompt(universities, studentProfile),
        temperature: 0.7,
        maxTokens: 8000, // Higher limit for batch processing
      });

      // Ensure we have results for all universities
      const results: AIEnrichmentOutput[] = [];
      for (let i = 0; i < universities.length; i++) {
        if (i < object.length) {
          results.push({
            personalized_reasons: object[i].personalized_reasons,
            improvement_suggestions: object[i].improvement_suggestions,
            competitive_context: object[i].competitive_context,
            fit_highlights: object[i].fit_highlights,
          });
        } else {
          // Fallback if AI didn't return enough results
          results.push({
            personalized_reasons: [],
            improvement_suggestions: "",
            competitive_context: "",
            fit_highlights: [],
          });
        }
      }

      return results;
    } catch (error) {
      console.error("Error enriching batch of universities:", error);
      // Return empty enrichment for all universities
      return universities.map(() => ({
        personalized_reasons: [],
        improvement_suggestions: "",
        competitive_context: "",
        fit_highlights: [],
      }));
    }
  }

  /**
   * Enrich multiple universities in parallel using Promise.all (V2)
   * No rate limiting - processes all universities concurrently
   */
  async enrichMultiple(
    universities: Partial<EnrichedUniversity>[],
    studentProfile?: {
      gpa: number;
      sat?: number;
      act?: number;
      majors: string[];
      extracurriculars: string[];
    }
  ): Promise<EnrichedUniversity[]> {
    if (universities.length === 0) {
      return [];
    }

    console.log(
      `Starting V2 AI enrichment for ${universities.length} universities in parallel`
    );

    try {
      // Enrich all universities in parallel using Promise.all
      const enrichmentPromises = universities.map(async (uni) => {
        try {
          const enrichment = await this.enrichSingle(uni, studentProfile);
          return {
            ...uni,
            personalized_reasons: enrichment.personalized_reasons || [],
            improvement_suggestions: enrichment.improvement_suggestions || "",
            competitive_context: enrichment.competitive_context || "",
            fit_highlights: enrichment.fit_highlights || [],
            // Keep legacy fields for backward compatibility
            reason: enrichment.personalized_reasons || [],
            suggest: enrichment.improvement_suggestions 
              ? [enrichment.improvement_suggestions]
              : [],
          } as EnrichedUniversity;
        } catch (error) {
          console.error(`Error enriching university ${uni.name}:`, error);
          // Return university without enrichment on error
          return {
            ...uni,
            personalized_reasons: [],
            improvement_suggestions: "",
            competitive_context: "",
            fit_highlights: [],
            reason: [],
            suggest: [],
          } as EnrichedUniversity;
        }
      });

      const enriched = await Promise.all(enrichmentPromises);

      console.log(`V2 AI enrichment completed for ${enriched.length} universities`);

      return enriched;
    } catch (error) {
      console.error("Error in parallel enrichment:", error);
      // Return all universities without enrichment on catastrophic error
      return universities.map((uni) => ({
        ...uni,
        personalized_reasons: [],
        improvement_suggestions: "",
        competitive_context: "",
        fit_highlights: [],
        reason: [],
        suggest: [],
      } as EnrichedUniversity));
    }
  }

  /**
   * Normalize acceptance rate to percentage (0-100)
   * Handles both decimal (0.098 = 9.8%) and percentage (9.8) formats
   */
  private normalizeAcceptanceRateToPercent(acceptanceRate: number): number {
    if (acceptanceRate <= 1.0) {
      // It's a decimal (0.0-1.0), convert to percentage
      return acceptanceRate * 100;
    }
    // It's already a percentage (0-100), return as-is
    // But cap at 100 to handle any data anomalies
    return Math.min(acceptanceRate, 100);
  }

  /**
   * Build V2 prompt for single university enrichment
   */
  private buildV2SingleEnrichmentPrompt(
    university: Partial<EnrichedUniversity>,
    studentProfile?: {
      gpa: number;
      sat?: number;
      act?: number;
      majors: string[];
      extracurriculars: string[];
    }
  ): string {
    const acceptanceRate = university.acceptance_rate || 0;
    const acceptanceRatePercent = this.normalizeAcceptanceRateToPercent(acceptanceRate).toFixed(1);
    const classification = university.classification || "Unknown";
    const fitScore = university.university_score || 0;

    return `You are a college admissions counselor helping a student understand their fit with a university.

STUDENT PROFILE:
- GPA: ${studentProfile?.gpa || "Not provided"} / 4.0
- SAT: ${studentProfile?.sat || "Not provided"}
- ACT: ${studentProfile?.act || "Not provided"}
- Intended Major(s): ${studentProfile?.majors?.join(", ") || "Not specified"}
- Extracurricular Interests: ${studentProfile?.extracurriculars?.join(", ") || "Not specified"}

UNIVERSITY PROFILE:
- Name: ${university.name}
- Acceptance Rate: ${acceptanceRatePercent}%
- Classification: ${classification}
- Fit Score: ${fitScore.toFixed(1)}% match
- State: ${university.state}
- Campus Setting: ${university.campus_setting || "Not specified"}
- Programs: ${university.programs?.map((p) => p.title).slice(0, 5).join(", ") || "Not listed"}

FIT ANALYSIS:
- Academic Match: ${university.academic_score || 0}/100
- Institutional Match: ${university.preferences_score || 0}/100
- Activities Match: ${university.activities_score || 0}/100

YOUR TASK:
Generate personalized insights for this student-university pairing.

1. PERSONALIZED REASONS (3-5 bullet points)
   - Why this school is a good fit based on student's profile
   - Specific programs, activities, or characteristics that match
   - What makes this school unique for this student

2. IMPROVEMENT SUGGESTIONS (1 paragraph)
   - For SAFE schools: How to be a competitive applicant
   - For TARGET schools: What to strengthen to increase chances
   - For REACH schools: What it takes to be considered (realistic)
   - Focus on actionable steps (GPA improvement, test scores, essays, activities)

3. COMPETITIVE CONTEXT (2-3 sentences)
   - What the ${acceptanceRatePercent}% acceptance rate means
   - Typical admitted student profile (be general, not specific)
   - How student compares (without making guarantees)

4. FIT HIGHLIGHTS (2-3 bullet points)
   - Why the ${fitScore.toFixed(1)}% fit score is high/moderate/excellent
   - Specific preference matches (location, size, programs)
   - Activities and extracurricular alignment`;
  }

  /**
   * Build V2 prompt for batch enrichment
   */
  private buildV2BatchEnrichmentPrompt(
    universities: Partial<EnrichedUniversity>[],
    studentProfile?: {
      gpa: number;
      sat?: number;
      act?: number;
      majors: string[];
      extracurriculars: string[];
    }
  ): string {
    const universityDataArray = universities.map((uni) => ({
      name: uni.name,
      state: uni.state,
      acceptance_rate: this.normalizeAcceptanceRateToPercent(uni.acceptance_rate || 0).toFixed(1) + "%",
      classification: uni.classification || "Unknown",
      fit_score: (uni.university_score || 0).toFixed(1) + "%",
      campus_setting: uni.campus_setting || "Not specified",
      programs: uni.programs?.map((p) => p.title).slice(0, 3).join(", ") || "Not listed",
      academic_score: uni.academic_score || 0,
      institutional_score: uni.preferences_score || 0,
      activities_score: uni.activities_score || 0,
    }));

    return `You are a college admissions counselor helping a student understand their fit with multiple universities.

STUDENT PROFILE:
- GPA: ${studentProfile?.gpa || "Not provided"} / 4.0
- SAT: ${studentProfile?.sat || "Not provided"}
- ACT: ${studentProfile?.act || "Not provided"}
- Intended Major(s): ${studentProfile?.majors?.join(", ") || "Not specified"}
- Extracurricular Interests: ${studentProfile?.extracurriculars?.join(", ") || "Not specified"}

UNIVERSITIES TO ANALYZE:
${JSON.stringify(universityDataArray, null, 2)}

YOUR TASK:
For EACH university, generate personalized insights. Return an array with one object per university in the same order.

For each university, provide:

1. PERSONALIZED REASONS (3-5 bullet points)
   - Why this school is a good fit based on student's profile
   - Specific programs, activities, or characteristics that match
   - What makes this school unique for this student

2. IMPROVEMENT SUGGESTIONS (1 paragraph)
   - For SAFE schools: How to be a competitive applicant
   - For TARGET schools: What to strengthen to increase chances
   - For REACH schools: What it takes to be considered (realistic)
   - Focus on actionable steps (GPA improvement, test scores, essays, activities)

3. COMPETITIVE CONTEXT (2-3 sentences)
   - What the acceptance rate means
   - Typical admitted student profile (be general, not specific)
   - How student compares (without making guarantees)

4. FIT HIGHLIGHTS (2-3 bullet points)
   - Why the fit score is high/moderate/excellent
   - Specific preference matches (location, size, programs)
   - Activities and extracurricular alignment

Important: Return exactly ${universities.length} objects in the array, one for each university.`;
  }

}
