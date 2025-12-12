import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  updateTagsForIvyUniversities,
  updateTagsForAllUniversities,
  updateUniversityTags,
} from "@/lib/actions/university/university-tags";

const querySchema = z.object({
  key: z.string(),
  universityId: z.string().uuid().optional(),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine((val) => val === undefined || (val > 0 && Number.isInteger(val)), {
      message: "Limit must be a positive integer",
    }),
});

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams.entries());

  const parsed = querySchema.safeParse(params);

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Missing or invalid query parameters" },
      { status: 400 }
    );
  }

  const apiKey = process.env.UNIVERSITY_TAGS_API_KEY;

  if (!apiKey || parsed.data.key !== apiKey) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  // If a specific universityId is provided, update only that university
  if (parsed.data.universityId) {
    console.log(
      `[university-tags][api] Fetching details for university: ${parsed.data.universityId}`
    );
    const result = await updateUniversityTags(parsed.data.universityId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error ?? "Failed to update tags" },
        { status: 500 }
      );
    }

    console.log(
      `[university-tags][api] Successfully updated university: ${parsed.data.universityId}`
    );
    return NextResponse.json({ success: true, data: result.data });
  }

  // Process all universities that need tags or acceptance rate
  console.log(
    `[university-tags][api] Starting batch processing${parsed.data.limit ? ` (limit: ${parsed.data.limit})` : " for all universities"}...`
  );
  const batchResult = await updateTagsForAllUniversities(parsed.data.limit);

  if (!batchResult.success) {
    return NextResponse.json(
      {
        success: false,
        error: batchResult.error ?? "Failed to update universities",
        processed: batchResult.processed,
      },
      { status: 500 }
    );
  }

  console.log(
    `[university-tags][api] Batch processing completed: ${batchResult.summary?.succeeded || 0} succeeded, ${batchResult.summary?.failed || 0} failed`
  );

  return NextResponse.json({
    success: true,
    processed: batchResult.processed,
    summary: batchResult.summary,
  });

  // Commented out: Ivy League specific processing
  // const batchResult = await updateTagsForIvyUniversities(5);
  // if (!batchResult.success) {
  //   return NextResponse.json(
  //     {
  //       success: false,
  //       error: batchResult.error ?? "Failed to update Ivy League universities",
  //       processed: batchResult.processed,
  //     },
  //     { status: 500 }
  //   );
  // }
  // return NextResponse.json({
  //   success: true,
  //   processed: batchResult.processed,
  // });
}


