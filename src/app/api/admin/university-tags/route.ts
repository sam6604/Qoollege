import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  updateTagsForIvyUniversities,
  updateUniversityTags,
} from "@/lib/actions/university/university-tags";

const querySchema = z.object({
  key: z.string(),
  universityId: z.string().uuid().optional(),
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
    const result = await updateUniversityTags(parsed.data.universityId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error ?? "Failed to update tags" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data: result.data });
  }

  // Otherwise, automatically process up to 5 Ivy League universities
  const batchResult = await updateTagsForIvyUniversities(5);

  if (!batchResult.success) {
    return NextResponse.json(
      {
        success: false,
        error: batchResult.error ?? "Failed to update Ivy League universities",
        processed: batchResult.processed,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    processed: batchResult.processed,
  });
}


