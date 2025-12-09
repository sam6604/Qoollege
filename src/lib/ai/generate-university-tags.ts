"use server";

import { z } from "zod";
import { generateObject } from "ai";
import {
  GeminiCircuitBreakerError,
  GeminiRateLimitError,
  getGoogleGenerativeAIClient,
  noteGeminiFailure,
  noteGeminiSuccess,
} from "@/lib/ai/google";

const UniversityTagsSchema = z.object({
  abbreviations: z.array(z.string()).default([]),
  nicknames: z.array(z.string()).default([]),
  gender: z.enum(["male_only", "female_only", "coed", "unknown"]).default("unknown"),
  acceptanceRate: z.number().min(0).max(100).nullable().optional(),
});

export type UniversityTags = z.infer<typeof UniversityTagsSchema>;

export interface UniversityContext {
  name: string;
  city?: string | null;
  state?: string | null;
  website?: string | null;
}

export interface GenerateUniversityTagsResult {
  success: boolean;
  data?: UniversityTags;
  error?: string;
}

export async function generateUniversityTags(
  uni: UniversityContext
): Promise<GenerateUniversityTagsResult> {
  try {
    const google = getGoogleGenerativeAIClient();

    const prompt = `
You are an assistant helping a college admissions platform tag universities for search.

UNIVERSITY:
- Name: ${uni.name}
- Location: ${uni.city ?? "Unknown city"}, ${uni.state ?? "Unknown state"}
- Website: ${uni.website ?? "Unknown"}

TASK:
1. Find official or widely used abbreviations/acronyms for this university, if any.
   - Only use abbreviations or acronyms you see on official or reputable sites.
   - If none exist, at most create one reasonable abbreviation from the name.
2. Find any widely used nicknames or mascots associated with the university (e.g., "Sun Devils").
3. Determine the gender profile of the university:
   - "female_only" if it is a women's college.
   - "male_only" if it is a men's college.
   - "coed" if it enrolls all genders.
   - "unknown" if unclear.
4. Find the most recent acceptance rate (admission rate) as a percentage (0-100).
   - Use the most recent data available from official sources or reputable college data sites.
   - Return null if the acceptance rate cannot be reliably determined.

IMPORTANT:
- Use the official website and Wikipedia or similar as primary sources.
- Do NOT guess beyond what reputable sources indicate.

Return ONLY valid JSON in this format:
{
  "abbreviations": ["ASU"],
  "nicknames": ["Sun Devils"],
  "gender": "coed",
  "acceptanceRate": 88.5
}
    `.trim();

    const result = await generateObject({
      model: google("gemini-2.0-flash", {
        structuredOutputs: false,
      }),
      schema: UniversityTagsSchema,
      prompt,
      temperature: 0.2,
      mode: "json",
      providerOptions: {
        google: {
          tools: [
            {
              googleSearchRetrieval: {
                dynamicRetrievalConfig: {
                  mode: "MODE_DYNAMIC",
                },
              },
            },
          ],
        },
      },
    });

    if (!result.object) {
      noteGeminiFailure();
      return {
        success: false,
        error: "AI did not return a valid tags object",
      };
    }

    noteGeminiSuccess();

    return {
      success: true,
      data: result.object,
    };
  } catch (error) {
    noteGeminiFailure();

    if (error instanceof GeminiCircuitBreakerError) {
      return {
        success: false,
        error:
          "AI service is temporarily disabled due to repeated failures. Please try again later.",
      };
    }

    if (error instanceof GeminiRateLimitError) {
      return {
        success: false,
        error:
          "AI is currently handling too many requests. Please try again in a minute.",
      };
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to generate tags",
    };
  }
}



