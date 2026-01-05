"use server";

import { db } from "@/db/db";
import { universities } from "@/db/schema";
import { eq, sql, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getUniversitiesWithSlugs } from "@/lib/actions/university/university-slug";
import getUserServer, {
  getAdminUserServer,
} from "@/utils/get-user-server";
import { headers } from "next/headers";
import { generateObject } from "ai";
import { z } from "zod";
import {
  GeminiCircuitBreakerError,
  GeminiRateLimitError,
  getGoogleGenerativeAIClient,
  noteGeminiFailure,
  noteGeminiSuccess,
} from "@/lib/ai/google";
import { refetchUniversityDetails } from "./university-details";
import { refetchUniversityPrograms } from "./programs";
import { refetchUniversityAthletics } from "./athletics";
import { refetchUniversityExtracurriculars } from "./extracurriculars";
import { refetchCostPerCreditPricing, refetchFlatFeePricing } from "./pricing";
import {
  generateSlugForUniversity,
  generateSlugWithRetry,
} from "@/lib/actions/university/university-slug";
import { tryCatch } from "@/lib/try-catch";

const US_STATE_CODES = [
  "AL",
  "AK",
  "AZ",
  "AR",
  "CA",
  "CO",
  "CT",
  "DE",
  "FL",
  "GA",
  "HI",
  "ID",
  "IL",
  "IN",
  "IA",
  "KS",
  "KY",
  "LA",
  "ME",
  "MD",
  "MA",
  "MI",
  "MN",
  "MS",
  "MO",
  "MT",
  "NE",
  "NV",
  "NH",
  "NJ",
  "NM",
  "NY",
  "NC",
  "ND",
  "OH",
  "OK",
  "OR",
  "PA",
  "RI",
  "SC",
  "SD",
  "TN",
  "TX",
  "UT",
  "VT",
  "VA",
  "WA",
  "WV",
  "WI",
  "WY",
] as const;

// Schema for AI duplicate detection response
const DuplicateCheckSchema = z.object({
  isDuplicate: z.boolean(),
  matchedUniversityId: z.string().nullable().catch(null),
  matchedUniversityName: z.string().nullable().catch(null),
  confidence: z.enum(["high", "medium", "low"]).catch("low"),
  reasoning: z.string().nullable().catch(null),
});

export interface CreateUniversityRequest {
  collegeName: string;
  state: string; // State abbreviation (e.g., "CA", "NY")
  overwrite?: boolean; // If true, create even if duplicate detected
}

const CreateUniversityInputSchema = z.object({
  collegeName: z
    .string()
    .min(3, "College name must be at least 3 characters")
    .max(200, "College name must be at most 200 characters")
    .trim(),
  state: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine(
      (value) => US_STATE_CODES.includes(value as (typeof US_STATE_CODES)[number]),
      "State must be a valid US state abbreviation"
    ),
  overwrite: z.boolean().optional().default(false),
});

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  matchedUniversityId: string | null;
  matchedUniversityName: string | null;
  confidence: "high" | "medium" | "low";
  reasoning: string | null;
}

export interface CreateUniversityResponse {
  success: boolean;
  exists?: boolean;
  universityId?: string;
  universityName?: string;
  duplicateInfo?: DuplicateCheckResult;
  summary?: {
    details: { updatedFields: number };
    programs: { totalInserted: number };
    athletics: { totalInserted: number };
    extracurriculars: { totalInserted: number };
    cpc: { updated: boolean };
    flatFee: { updated: boolean };
  };
  error?: string;
}

// Helper function to repair malformed JSON from AI (same pattern as other refetch actions)
function repairJSON(jsonString: string): string {
  let repaired = jsonString;
  
  // Remove trailing commas before closing braces/brackets
  repaired = repaired.replace(/,(\s*[}\]])/g, '$1');
  
  // Remove control characters
  let cleaned = '';
  let inString = false;
  let escapeNext = false;
  
  for (let i = 0; i < repaired.length; i++) {
    const char = repaired[i];
    const charCode = char.charCodeAt(0);
    
    if (escapeNext) {
      cleaned += char;
      escapeNext = false;
      continue;
    }
    
    if (char === '\\') {
      escapeNext = true;
      cleaned += char;
      continue;
    }
    
    if (char === '"') {
      inString = !inString;
      cleaned += char;
      continue;
    }
    
    if (inString && charCode < 32 && charCode !== 9 && charCode !== 10 && charCode !== 13) {
      continue;
    }
    
    cleaned += char;
  }
  
  return cleaned;
}

function sanitizeCollegeName(name: string): string {
  // Remove any HTML tags and collapse whitespace
  const withoutTags = name.replace(/<[^>]*>/g, "");
  return withoutTags.replace(/\s+/g, " ").trim();
}

/**
 * Check for duplicate universities using AI with Google Search grounding
 */
async function checkDuplicateWithAI(
  collegeName: string,
  state: string,
  existingUniversities: Array<{ id: string; name: string; city: string | null }>
): Promise<DuplicateCheckResult> {
  try {
    // If no existing universities in state, no duplicate
    if (existingUniversities.length === 0) {
      return {
        isDuplicate: false,
        matchedUniversityId: null,
        matchedUniversityName: null,
        confidence: "low",
        reasoning: "No existing universities in this state",
      };
    }

    // Limit to top 20 for comparison (to avoid token limits)
    const universitiesToCompare = existingUniversities.slice(0, 20);
    const universitiesList = universitiesToCompare
      .map((u, index) => `${index + 1}. ID: ${u.id} | Name: ${u.name}${u.city ? ` | City: ${u.city}` : ""}`)
      .join("\n");

    const prompt = `Search online for "${collegeName}" in ${state}. 

Compare it with these existing universities in ${state}:
${universitiesList}

Determine if the input university "${collegeName}" is the same institution as any of the existing universities listed above. Consider:
- Exact name matches (case-insensitive)
- Common abbreviations (e.g., "MIT" vs "Massachusetts Institute of Technology")
- Alternate names or variations
- Location/city matchesF
- Official vs common names

IMPORTANT: If you find a match, you MUST return the exact ID and name from the list above.

Return ONLY valid JSON in this exact format (no extra text, no markdown, no explanations):
{
  "isDuplicate": false,
  "matchedUniversityId": null,
  "matchedUniversityName": null,
  "confidence": "low",
  "reasoning": "Brief explanation of why it is or isn't a duplicate"
}

If it's a duplicate, set isDuplicate to true, provide the EXACT matched university ID and name from the list above, and set confidence to "high" or "medium".`;

    const google = getGoogleGenerativeAIClient();

    const result = await generateObject({
      model: google("gemini-2.5-pro") as any,
      schema: DuplicateCheckSchema,
      prompt,
      temperature: 0.3,
      mode: "json",
      experimental_repairText: async ({ text }) => {
        console.log("Attempting to repair JSON for duplicate check...");
        const repaired = repairJSON(text);
        return repaired;
      },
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

    noteGeminiSuccess();

    if (!result.object) {
      console.error("Invalid AI response structure for duplicate check:", result);
      return {
        isDuplicate: false,
        matchedUniversityId: null,
        matchedUniversityName: null,
        confidence: "low",
        reasoning: "AI check failed, proceeding with creation",
      };
    }

    // Validate that if duplicate is found, we have a valid ID from our list
    let matchedId: string | null = result.object.matchedUniversityId;
    let matchedName: string | null = result.object.matchedUniversityName;

    if (result.object.isDuplicate && matchedId) {
      // Verify the ID exists in our list
      const foundUniversity = existingUniversities.find((u) => u.id === matchedId);
      if (!foundUniversity) {
        console.warn(
          `AI returned ID ${matchedId} but it's not in the existing universities list. Attempting to find by name match.`
        );
        // Try to find by name match instead
        if (matchedName) {
          const searchName = matchedName;
          const nameMatch = existingUniversities.find(
            (u) => u.name.toLowerCase() === searchName.toLowerCase()
          );
          if (nameMatch) {
            matchedId = nameMatch.id;
            matchedName = nameMatch.name;
            console.log(`Found match by name: ${matchedName} (${matchedId})`);
          } else {
            // If we can't find it, treat as no duplicate
            console.warn("Could not find matching university, treating as no duplicate");
            return {
              isDuplicate: false,
              matchedUniversityId: null,
              matchedUniversityName: null,
              confidence: "low",
              reasoning: "AI found duplicate but couldn't match to existing university",
            };
          }
        } else {
          // No name provided, treat as no duplicate
          console.warn("AI found duplicate but no name provided, treating as no duplicate");
          return {
            isDuplicate: false,
            matchedUniversityId: null,
            matchedUniversityName: null,
            confidence: "low",
            reasoning: "AI found duplicate but couldn't match to existing university",
          };
        }
      }
    }

    console.log("Duplicate check result:", {
      isDuplicate: result.object.isDuplicate,
      matchedId,
      matchedName,
      confidence: result.object.confidence,
    });

    return {
      isDuplicate: result.object.isDuplicate,
      matchedUniversityId: matchedId,
      matchedUniversityName: matchedName,
      confidence: result.object.confidence,
      reasoning: result.object.reasoning || null,
    };
  } catch (error) {
    noteGeminiFailure();

    if (error instanceof GeminiCircuitBreakerError) {
      console.warn(
        "Gemini circuit breaker open during duplicate check:",
        error.message
      );
    } else if (error instanceof GeminiRateLimitError) {
      console.warn(
        "Gemini rate limit hit during duplicate check:",
        error.message
      );
    } else {
      console.error("Error checking duplicate with AI:", error);
    }

    // On error, allow creation (safer than blocking)
    return {
      isDuplicate: false,
      matchedUniversityId: null,
      matchedUniversityName: null,
      confidence: "low",
      reasoning: "AI check failed, proceeding with creation",
    };
  }
}

/**
 * Create a new university with AI-powered data population
 */
async function getExistingUniversitiesForState(state: string) {
  return db
    .select({
      id: universities.id,
      name: universities.name,
      city: universities.city,
    })
    .from(universities)
    .where(eq(universities.state, state));
}

function buildExactDuplicateResponse(exactMatch: {
  id: string;
  name: string;
}): CreateUniversityResponse {
  return {
    success: false,
    exists: true,
    universityId: exactMatch.id,
    universityName: exactMatch.name,
    duplicateInfo: {
      isDuplicate: true,
      matchedUniversityId: exactMatch.id,
      matchedUniversityName: exactMatch.name,
      confidence: "high",
      reasoning: "Exact name match found in database",
    },
    error: `A university with this exact name already exists: ${exactMatch.name}`,
  };
}

function buildAIDuplicateResponse(
  duplicateCheck: DuplicateCheckResult
): CreateUniversityResponse {
  return {
    success: false,
    exists: true,
    universityId: duplicateCheck.matchedUniversityId || undefined,
    universityName: duplicateCheck.matchedUniversityName || undefined,
    duplicateInfo: duplicateCheck,
    error: `A university with this name already exists: ${duplicateCheck.matchedUniversityName}`,
  };
}

async function createMinimalUniversityRecord(options: {
  userId: string;
  collegeName: string;
  state: string;
}): Promise<string> {
  const [maxSCardIdResult] = await db
    .select({ maxId: sql<number>`MAX(${universities.sCardId})` })
    .from(universities);

  const nextSCardId = (maxSCardIdResult?.maxId || 0) + 1;
  const universityId = crypto.randomUUID();
  const now = new Date().toISOString();
  
  // Generate slug optimistically with retry on collision
  const slug = await generateSlugWithRetry(
    (suffix) =>
      generateSlugForUniversity(
        options.collegeName.trim(),
        options.state.toUpperCase(),
        null, // city not available at creation time
        suffix
      ),
    async (slug) => {
      await db.insert(universities).values({
        id: universityId,
        slug,
        sCardId: nextSCardId,
        name: options.collegeName.trim(),
        state: options.state.toUpperCase(),
        satOptional: false,
        isRigor: false,
        status: "DRAFT",
        createdBy: options.userId,
        createdAt: now,
      });
      return slug;
    }
  );

  console.log(
    `Created university: ${options.collegeName} (${options.state}) with ID: ${universityId}`
  );

  return universityId;
}

async function fetchAndSummarizeUniversityData(
  universityId: string,
  collegeName: string,
  location: string
): Promise<NonNullable<CreateUniversityResponse["summary"]>> {
  const detailsResult = await refetchUniversityDetails(
    universityId,
    collegeName,
    location
  );

  const [
    programsResult,
    athleticsResult,
    extracurricularsResult,
    cpcResult,
    flatFeeResult,
  ] = await Promise.all([
    refetchUniversityPrograms(universityId, collegeName, location),
    refetchUniversityAthletics(universityId, collegeName, location),
    refetchUniversityExtracurriculars(universityId, collegeName, location),
    refetchCostPerCreditPricing(universityId, collegeName, location),
    refetchFlatFeePricing(universityId, collegeName, location),
  ]);

  return {
    details: {
      updatedFields: detailsResult.updatedFields.length,
    },
    programs: {
      totalInserted: programsResult.totalInserted,
    },
    athletics: {
      totalInserted: athleticsResult.totalInserted,
    },
    extracurriculars: {
      totalInserted: extracurricularsResult.totalInserted,
    },
    cpc: {
      updated: cpcResult.success,
    },
    flatFee: {
      updated: flatFeeResult.success,
    },
  };
}

export async function createUniversity(
  request: CreateUniversityRequest
): Promise<CreateUniversityResponse> {
  const result = await tryCatch(
    (async (): Promise<CreateUniversityResponse> => {
      const headersList = await headers();
      const userData = await getAdminUserServer(headersList);

      if (!userData) {
        throw new Error("Not authorized to create universities");
      }

      const parsedInput = CreateUniversityInputSchema.safeParse(request);

      if (!parsedInput.success) {
        const firstError = parsedInput.error.errors[0];
        throw new Error(firstError?.message ?? "Invalid input");
      }

      const { collegeName, state, overwrite } = parsedInput.data;
      const sanitizedCollegeName = sanitizeCollegeName(collegeName);

      const stateUpper = state;
      const existingUniversities = await getExistingUniversitiesForState(
        stateUpper
      );

      // Exact-match duplicate check
      const normalizedInputName = sanitizedCollegeName.toLowerCase();
      const exactMatch = existingUniversities.find(
        (u) => u.name.toLowerCase() === normalizedInputName
      );

      if (exactMatch && !overwrite) {
        return buildExactDuplicateResponse(exactMatch);
      }

      // AI fuzzy duplicate check
      const duplicateCheck = await checkDuplicateWithAI(
        sanitizedCollegeName,
        stateUpper,
        existingUniversities
      );

      if (
        duplicateCheck.isDuplicate &&
        duplicateCheck.confidence !== "low" &&
        !overwrite
      ) {
        return buildAIDuplicateResponse(duplicateCheck);
      }

      const universityId = await createMinimalUniversityRecord({
        userId: userData.id,
        collegeName: sanitizedCollegeName,
        state: stateUpper,
      });

      const location = stateUpper;
      const summary = await fetchAndSummarizeUniversityData(
        universityId,
        sanitizedCollegeName,
        location
      );

      revalidatePath("/admin/universities");
      const { getUniversitySlugById } = await import("./universities");
      const slug = await getUniversitySlugById(universityId);
      if (slug) {
        revalidatePath(`/admin/universities/${slug}`);
      }

      return {
        success: true,
        universityId,
        universityName: sanitizedCollegeName,
        summary,
      };
    })()
  );

  if (result.error) {
    console.error("Error creating university:", result.error);
    return {
      success: false,
      error: result.error instanceof Error ? result.error.message : "Failed to create university",
    };
  }

  return result.data;
}

