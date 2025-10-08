"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, like, and, sql } from "drizzle-orm";
import { withErrorHandling } from "./server-utils";

export interface Program {
  id: string;
  title: string;
  level: number;
  duration: string | null;
  credits: number | null;
  cipCode: number | null;
  pricingType: string;
  flatFeeInState: number | null;
  flatFeeOutOfState: number | null;
  universityId: string;
}

export interface GetProgramsResponse {
  programs: Program[];
  total: number;
}

export interface GetProgramsRequest {
  university_id: string;
  query?: string;
  level?: number; // Filter by program level (1 = Bachelor's, 2 = Master's, etc.)
  limit?: number;
  offset?: number;
  sortBy?: "title" | "level" | "duration" | "credits";
  sortOrder?: "asc" | "desc";
}

export async function getProgramsAction(data: unknown) {
  return await withErrorHandling(async (): Promise<GetProgramsResponse> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    // 2. Parse and validate request
    const request = data as GetProgramsRequest;
    const {
      university_id,
      query = "",
      level,
      limit = 50,
      offset = 0,
      sortBy = "title",
      sortOrder = "asc",
    } = request;

    if (!university_id?.trim()) {
      throw new Error("University ID is required");
    }

    // 3. Verify university exists
    const university = await db
      .select({ id: schema.universities.id })
      .from(schema.universities)
      .where(eq(schema.universities.id, university_id))
      .limit(1);

    if (!university.length) {
      throw new Error("University not found");
    }

    // 4. Build query conditions
    const conditions = [eq(schema.programs.universityId, university_id)];

    // Search by title if query provided
    if (query?.trim()) {
      conditions.push(like(schema.programs.title, `%${query.trim()}%`));
    }

    // Filter by level if provided
    if (level !== undefined && level !== null) {
      conditions.push(eq(schema.programs.level, level));
    }

    // 5. Build sorting
    const orderByField =
      schema.programs[sortBy as keyof typeof schema.programs];
    const orderBy =
      sortOrder === "desc"
        ? sql`${orderByField} DESC NULLS LAST`
        : sql`${orderByField} ASC NULLS LAST`;

    // 6. Get programs
    const programsQuery = db
      .select({
        id: schema.programs.id,
        title: schema.programs.title,
        level: schema.programs.level,
        duration: schema.programs.duration,
        credits: schema.programs.credits,
        cipCode: schema.programs.cipCode,
        pricingType: schema.programs.pricingType,
        flatFeeInState: schema.programs.flatFeeInState,
        flatFeeOutOfState: schema.programs.flatFeeOutOfState,
        universityId: schema.programs.universityId,
      })
      .from(schema.programs)
      .where(and(...conditions))
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset);

    const programs = await programsQuery;

    // 7. Get total count for pagination
    const countQuery = db
      .select({ count: sql<number>`count(*)` })
      .from(schema.programs)
      .where(and(...conditions));

    const totalResult = await countQuery;
    const total = totalResult[0]?.count || 0;

    return {
      programs,
      total,
    };
  });
}

export async function searchProgramsAction(
  universityId: string,
  query: string
) {
  return await withErrorHandling(async (): Promise<Program[]> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    if (!universityId?.trim()) {
      throw new Error("University ID is required");
    }

    // 2. Quick search with fuzzy matching
    const programs = await db
      .select({
        id: schema.programs.id,
        title: schema.programs.title,
        level: schema.programs.level,
        duration: schema.programs.duration,
        credits: schema.programs.credits,
        cipCode: schema.programs.cipCode,
        pricingType: schema.programs.pricingType,
        flatFeeInState: schema.programs.flatFeeInState,
        flatFeeOutOfState: schema.programs.flatFeeOutOfState,
        universityId: schema.programs.universityId,
      })
      .from(schema.programs)
      .where(
        and(
          eq(schema.programs.universityId, universityId),
          like(schema.programs.title, `%${query.trim()}%`)
        )
      )
      .orderBy(schema.programs.title)
      .limit(10);

    return programs;
  });
}
