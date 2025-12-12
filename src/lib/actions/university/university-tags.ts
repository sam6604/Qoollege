"use server";

import { z } from "zod";
import { db } from "@/db/db";
import { universities } from "@/db/schema";
import { eq, or, isNull, sql, and, ilike } from "drizzle-orm";
import { generateUniversityTags } from "@/lib/ai/generate-university-tags";
import { GeminiRateLimitError } from "@/lib/ai/google";

const universityIdSchema = z.string().uuid("Invalid university id");

const MAX_TAG_LENGTH = 80;
const MAX_TAGS = 20;

function sanitizeTag(tag: string): string | null {
  // Remove HTML tags and normalize whitespace
  const withoutTags = tag.replace(/<[^>]*>/g, "");
  const trimmed = withoutTags.replace(/\s+/g, " ").trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.length > MAX_TAG_LENGTH) {
    return trimmed.slice(0, MAX_TAG_LENGTH);
  }

  return trimmed;
}

function mapGenderToEnum(
  gender: "male_only" | "female_only" | "coed" | "unknown"
): "MALE" | "FEMALE" | "UNISEX" {
  if (gender === "male_only") return "MALE";
  if (gender === "female_only") return "FEMALE";
  return "UNISEX";
}

export async function updateUniversityTags(universityId: string) {
  const parsed = universityIdSchema.safeParse(universityId);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid university id",
    };
  }

  const [uni] = await db
    .select({
      id: universities.id,
      name: universities.name,
      city: universities.city,
      state: universities.state,
      website: universities.website,
      existingPublicTags: universities.publicTags,
      existingAdmissionRate: universities.admissionRate,
    })
    .from(universities)
    .where(eq(universities.id, parsed.data))
    .limit(1);

  if (!uni) {
    return {
      success: false,
      error: "University not found",
    };
  }

  const aiResult = await generateUniversityTags({
    name: uni.name,
    city: uni.city,
    state: uni.state,
    website: uni.website,
  });

  if (!aiResult.success || !aiResult.data) {
    return {
      success: false,
      error: aiResult.error ?? "Failed to generate tags",
    };
  }

  const rawTags = [...aiResult.data.abbreviations, ...aiResult.data.nicknames];

  const sanitizedTags = Array.from(
    new Set(
      rawTags
        .map((tag) => sanitizeTag(tag))
        .filter((tag): tag is string => Boolean(tag))
    )
  ).slice(0, MAX_TAGS);

  const mergedPublicTags = Array.from(
    new Set([...(uni.existingPublicTags ?? []), ...sanitizedTags])
  ).slice(0, MAX_TAGS);

  const genderEnum = mapGenderToEnum(aiResult.data.gender);

  // Use AI-generated acceptance rate if available, otherwise keep existing value
  const admissionRate =
    aiResult.data.acceptanceRate !== null &&
    aiResult.data.acceptanceRate !== undefined
      ? aiResult.data.acceptanceRate
      : uni.existingAdmissionRate;

  // Update university - single statement is atomic
  await db
    .update(universities)
    .set({
      publicTags: mergedPublicTags,
      genderAllowed: genderEnum,
      admissionRate: admissionRate,
    })
    .where(eq(universities.id, uni.id));

  console.log(
    `[university-tags] ✓ Updated ${uni.name}:`,
    JSON.stringify({
      tags: mergedPublicTags,
      genderAllowed: genderEnum,
      admissionRate: admissionRate,
      tagsAdded: sanitizedTags.length,
      totalTags: mergedPublicTags.length,
    }, null, 2)
  );

  return {
    success: true,
    data: {
      tags: mergedPublicTags,
      genderAllowed: genderEnum,
      acceptanceRate: admissionRate,
    },
  };
}

export async function updateTagsForIvyUniversities(limit: number = 5) {
  // Query Ivy League universities that don't have publicTags populated yet
  // Filter by universityGroup containing "Ivy" (case-insensitive)
  // and check for null or empty tags
  const universitiesWithoutTags = await db
    .select({
      id: universities.id,
      name: universities.name,
      publicTags: universities.publicTags,
    })
    .from(universities)
    .where(
      and(
        ilike(universities.universityGroup, "%Ivy%"),
        or(
          isNull(universities.publicTags),
          sql`${universities.publicTags} = '[]'::jsonb`,
          sql`jsonb_array_length(${universities.publicTags}) = 0`
        )
      )
    )
    .orderBy(sql`RANDOM()`)
    .limit(limit);

  if (universitiesWithoutTags.length === 0) {
    return {
      success: false,
      error:
        "No Ivy League universities without tags were found to update.",
      processed: [],
    };
  }

  const processed: Array<{
    universityId: string;
    name: string;
    result: Awaited<ReturnType<typeof updateUniversityTags>>;
  }> = [];

  for (const uni of universitiesWithoutTags) {
    console.log(
      "[university-tags][batch] Updating Ivy League university",
      uni.id,
      uni.name
    );

    const result = await updateUniversityTags(uni.id);
    processed.push({
      universityId: uni.id,
      name: uni.name,
      result,
    });
  }

  return {
    success: true,
    processed,
  };
}

export async function updateTagsForAllUniversities(limit?: number) {
  console.log("[university-tags][batch] Starting to fetch universities...");
  
  // Query all universities that need tags or acceptance rate
  // Prioritize those missing both, then those missing one
  const baseQuery = db
    .select({
      id: universities.id,
      name: universities.name,
      publicTags: universities.publicTags,
      admissionRate: universities.admissionRate,
    })
    .from(universities)
    .where(
      or(
        // Missing tags
        isNull(universities.publicTags),
        sql`${universities.publicTags} = '[]'::jsonb`,
        sql`jsonb_array_length(${universities.publicTags}) = 0`,
        // Missing acceptance rate
        isNull(universities.admissionRate)
      )
    )
    .orderBy(sql`RANDOM()`);

  // Apply limit only if provided, otherwise process all
  const universitiesToUpdate = limit
    ? await baseQuery.limit(limit)
    : await baseQuery;

  console.log(
    `[university-tags][batch] Found ${universitiesToUpdate.length} universities to process`
  );

  if (universitiesToUpdate.length === 0) {
    return {
      success: false,
      error: "No universities found that need tags or acceptance rate updates.",
      processed: [],
    };
  }

  const processed: Array<{
    universityId: string;
    name: string;
    result: Awaited<ReturnType<typeof updateUniversityTags>>;
  }> = [];

  // Batch processing configuration
  const BATCH_SIZE = 30; // Process 5 universities concurrently per batch
  const DELAY_BETWEEN_BATCHES_MS = 25000; // 2 seconds between batches to respect rate limits
  const MAX_RETRIES = 3;
  const INITIAL_RETRY_DELAY_MS = 2000;

  // Helper function to check if error is rate limit related
  const isRateLimitError = (error: unknown): boolean => {
    if (error instanceof GeminiRateLimitError) {
      return true;
    }
    if (error instanceof Error) {
      const errorMessage = error.message.toLowerCase();
      return (
        errorMessage.includes("rate limit") ||
        errorMessage.includes("too many requests") ||
        errorMessage.includes("429") ||
        errorMessage.includes("quota")
      );
    }
    return false;
  };

  // Helper function to check if result error is rate limit related
  const isRateLimitResultError = (error?: string): boolean => {
    if (!error) return false;
    const errorLower = error.toLowerCase();
    return (
      errorLower.includes("rate limit") ||
      errorLower.includes("too many requests") ||
      errorLower.includes("handling too many requests")
    );
  };

  // Helper function to process a single university with retry logic
  const processUniversity = async (
    uni: { id: string; name: string },
    index: number,
    total: number
  ): Promise<{
    universityId: string;
    name: string;
    result: Awaited<ReturnType<typeof updateUniversityTags>>;
  }> => {
    const progress = `[${index + 1}/${total}]`;
    let retryDelay = INITIAL_RETRY_DELAY_MS;
    let success = false;
    let result: Awaited<ReturnType<typeof updateUniversityTags>> | null = null;

    // Retry logic with exponential backoff
    for (let attempt = 0; attempt < MAX_RETRIES && !success; attempt++) {
      try {
        if (attempt === 0) {
          console.log(
            `[university-tags][batch] ${progress} Fetching details for: ${uni.name} (${uni.id})`
          );
        } else {
          console.log(
            `[university-tags][batch] ${progress} Retry attempt ${attempt + 1}/${MAX_RETRIES} for: ${uni.name}`
          );
        }

        result = await updateUniversityTags(uni.id);

        if (result.success) {
          // console.log(
          //   `[university-tags][batch] ${progress} ✓ Successfully updated: ${uni.name}`
          // );
          success = true;
        } else if (isRateLimitResultError(result.error)) {
          // Rate limit error - retry with backoff
          if (attempt < MAX_RETRIES - 1) {
            console.log(
              `[university-tags][batch] ${progress} ⚠ Rate limited, waiting ${retryDelay}ms before retry...`
            );
            await new Promise((resolve) => setTimeout(resolve, retryDelay));
            retryDelay *= 2; // Exponential backoff: 1s, 2s, 4s
          } else {
            // Max retries reached
            console.log(
              `[university-tags][batch] ${progress} ✗ Failed after ${MAX_RETRIES} attempts: ${uni.name} - ${result.error}`
            );
            success = true; // Don't retry anymore, but mark as processed
          }
        } else {
          // Non-retryable error
          console.log(
            `[university-tags][batch] ${progress} ✗ Failed: ${uni.name} - ${result.error}`
          );
          success = true; // Don't retry, but mark as processed
        }
      } catch (error) {
        if (isRateLimitError(error) && attempt < MAX_RETRIES - 1) {
          console.log(
            `[university-tags][batch] ${progress} ⚠ Rate limit error caught, waiting ${retryDelay}ms before retry...`
          );
          await new Promise((resolve) => setTimeout(resolve, retryDelay));
          retryDelay *= 2;
        } else {
          // Non-retryable error or max retries reached
          console.log(
            `[university-tags][batch] ${progress} ✗ Error: ${uni.name} - ${
              error instanceof Error ? error.message : "Unknown error"
            }`
          );
          result = {
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
          };
          success = true; // Stop retrying
        }
      }
    }

    // Ensure we have a result
    if (!result) {
      result = {
        success: false,
        error: "Failed to process after retries",
      };
    }

    return {
      universityId: uni.id,
      name: uni.name,
      result,
    };
  };

  // Process universities in batches
  const totalBatches = Math.ceil(universitiesToUpdate.length / BATCH_SIZE);
  
  for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
    const batchStart = batchIndex * BATCH_SIZE;
    const batchEnd = Math.min(batchStart + BATCH_SIZE, universitiesToUpdate.length);
    const batch = universitiesToUpdate.slice(batchStart, batchEnd);
    
    console.log(
      `[university-tags][batch] Processing batch ${batchIndex + 1}/${totalBatches} (${batch.length} universities)...`
    );

    // Process batch concurrently
    const batchResults = await Promise.all(
      batch.map((uni, batchPosition) =>
        processUniversity(uni, batchStart + batchPosition, universitiesToUpdate.length)
      )
    );

    // Add results to processed array
    processed.push(...batchResults);

    // Delay between batches (except for the last batch)
    if (batchIndex < totalBatches - 1) {
      await new Promise((resolve) =>
        setTimeout(resolve, DELAY_BETWEEN_BATCHES_MS)
      );
    }
  }

  const successCount = processed.filter((p) => p.result.success).length;
  const failureCount = processed.length - successCount;

  console.log(
    `[university-tags][batch] Completed processing: ${successCount} succeeded, ${failureCount} failed`
  );

  return {
    success: true,
    processed,
    summary: {
      total: processed.length,
      succeeded: successCount,
      failed: failureCount,
    },
  };
}



