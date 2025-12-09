"use server";

import { z } from "zod";
import { db } from "@/db/db";
import { universities } from "@/db/schema";
import { eq, or, isNull, sql, and, ilike } from "drizzle-orm";
import { generateUniversityTags } from "@/lib/ai/generate-university-tags";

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

  await db
    .update(universities)
    .set({
      publicTags: mergedPublicTags,
      genderAllowed: genderEnum,
      admissionRate: admissionRate,
    })
    .where(eq(universities.id, uni.id));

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

  for (let i = 0; i < universitiesToUpdate.length; i++) {
    const uni = universitiesToUpdate[i];
    const progress = `[${i + 1}/${universitiesToUpdate.length}]`;
    
    console.log(
      `[university-tags][batch] ${progress} Fetching details for: ${uni.name} (${uni.id})`
    );

    const result = await updateUniversityTags(uni.id);
    
    if (result.success) {
      console.log(
        `[university-tags][batch] ${progress} ✓ Successfully updated: ${uni.name}`
      );
    } else {
      console.log(
        `[university-tags][batch] ${progress} ✗ Failed to update: ${uni.name} - ${result.error}`
      );
    }

    processed.push({
      universityId: uni.id,
      name: uni.name,
      result,
    });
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



