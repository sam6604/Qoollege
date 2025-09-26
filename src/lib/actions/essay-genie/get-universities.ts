"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, like, and, or, sql, isNull } from "drizzle-orm";
import { withErrorHandling } from "./server-utils";

export interface University {
  id: string;
  name: string;
  state?: string | null;
  city?: string | null;
  logoUrl?: string | null;
  admissionRate?: number | null;
  satPerc50?: number | null;
  actPerc50?: number | null;
  cgpaAvg?: number | null;
  commonAppUrl?: string | null;
  institutionUrl?: string | null;
  isRecommended?: boolean; // Will be set by recommendations integration
}

export interface GetUniversitiesResponse {
  universities: University[];
  total: number;
}

export interface GetUniversitiesRequest {
  query?: string;
  state?: string;
  limit?: number;
  offset?: number;
  sortBy?: "name" | "admission_rate" | "sat_perc50" | "cgpa_avg";
  sortOrder?: "asc" | "desc";
  includeRecommendations?: boolean;
}

export async function getUniversitiesAction(data: unknown) {
  return await withErrorHandling(async (): Promise<GetUniversitiesResponse> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Parse and validate request
    const request = data as GetUniversitiesRequest;
    const {
      query = "",
      state,
      limit = 50,
      offset = 0,
      sortBy = "name",
      sortOrder = "asc",
      includeRecommendations = false,
    } = request;

    // 3. Build base query conditions
    const conditions = [];

    // Only include approved universities - try both APPROVED and PUBLISHED
    conditions.push(
      or(
        eq(schema.universities.status, "APPROVED"),
        eq(schema.universities.status, "PUBLISHED")
      )
    );

    // Search by name if query provided
    if (query?.trim()) {
      conditions.push(like(schema.universities.name, `%${query.trim()}%`));
    }

    // Filter by state if provided
    if (state?.trim()) {
      conditions.push(eq(schema.universities.state, state.trim()));
    }

    // 4. Build sorting
    const orderByField =
      schema.universities[sortBy as keyof typeof schema.universities];
    const orderBy =
      sortOrder === "desc"
        ? sql`${orderByField} DESC NULLS LAST`
        : sql`${orderByField} ASC NULLS LAST`;

    // 5. Get universities with program counts
    const universitiesQuery = db
      .select({
        id: schema.universities.id,
        name: schema.universities.name,
        state: schema.universities.state,
        city: schema.universities.city,
        logoUrl: schema.universities.logoUrl,
        admissionRate: schema.universities.admissionRate,
        satPerc50: schema.universities.satPerc50,
        actPerc50: schema.universities.actPerc50,
        cgpaAvg: schema.universities.cgpaAvg,
        commonAppUrl: schema.universities.commonAppUrl,
        institutionUrl: schema.universities.institutionUrl,
      })
      .from(schema.universities)
      .where(and(...conditions))
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset);

    const universities = await universitiesQuery;

    // 6. Get total count for pagination
    const countQuery = db
      .select({ count: sql<number>`count(*)` })
      .from(schema.universities)
      .where(and(...conditions));

    const totalResult = await countQuery;
    const total = totalResult[0]?.count || 0;

    // 7. Get user recommendations if requested
    let recommendedUniversityIds: Set<string> = new Set();

    if (includeRecommendations && universities.length > 0) {
      try {
        // Get user's latest recommendation
        const userRecommendation = await db
          .select({ id: schema.recommendation.id })
          .from(schema.recommendation)
          .where(eq(schema.recommendation.userId, currentUser.id))
          .orderBy(sql`${schema.recommendation.createdAt} DESC`)
          .limit(1);

        if (userRecommendation.length > 0) {
          const recommendationId = userRecommendation[0].id;

          // Get recommended universities
          const recommendedUniversities = await db
            .select({ universityId: schema.recommendeduniversity.universityId })
            .from(schema.recommendeduniversity)
            .where(
              eq(
                schema.recommendeduniversity.recommendationId,
                recommendationId
              )
            );

          recommendedUniversityIds = new Set(
            recommendedUniversities.map((ru) => ru.universityId)
          );
        }
      } catch (error) {
        console.warn("Failed to fetch recommendations:", error);
        // Continue without recommendations rather than failing the entire request
      }
    }

    // 8. Format response with recommendation flags
    const formattedUniversities: University[] = universities.map((uni) => ({
      ...uni,
      isRecommended: recommendedUniversityIds.has(uni.id),
    }));

    return {
      universities: formattedUniversities,
      total,
    };
  });
}

export async function searchUniversitiesAction(query: string) {
  return await withErrorHandling(async (): Promise<University[]> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    console.log(`Searching universities with query: "${query}"`);

    // First, let's see what status values exist and count total universities
    const statusCheck = await db
      .select({
        status: schema.universities.status,
        count: sql<number>`count(*)`,
      })
      .from(schema.universities)
      .groupBy(schema.universities.status);

    console.log("University status counts:", statusCheck);

    // 2. Quick search with fuzzy matching - try without status filter first
    const universitiesNoStatus = await db
      .select({
        id: schema.universities.id,
        name: schema.universities.name,
        state: schema.universities.state,
        status: schema.universities.status,
      })
      .from(schema.universities)
      .where(like(schema.universities.name, `%${query.trim()}%`))
      .orderBy(schema.universities.name)
      .limit(10);

    console.log(
      `Found ${universitiesNoStatus.length} universities without status filter:`,
      universitiesNoStatus.map((u) => ({ name: u.name, status: u.status }))
    );

    // 3. Now with status filter
    const universities = await db
      .select({
        id: schema.universities.id,
        name: schema.universities.name,
        state: schema.universities.state,
        city: schema.universities.city,
        logoUrl: schema.universities.logoUrl,
        admissionRate: schema.universities.admissionRate,
        satPerc50: schema.universities.satPerc50,
        actPerc50: schema.universities.actPerc50,
        cgpaAvg: schema.universities.cgpaAvg,
        commonAppUrl: schema.universities.commonAppUrl,
        institutionUrl: schema.universities.institutionUrl,
      })
      .from(schema.universities)
      .where(
        and(
          or(
            eq(schema.universities.status, "APPROVED"),
            eq(schema.universities.status, "PUBLISHED")
          ),
          like(schema.universities.name, `%${query.trim()}%`)
        )
      )
      .orderBy(schema.universities.name)
      .limit(10);

    console.log(`Found ${universities.length} universities with status filter`);

    return universities.map((uni) => ({ ...uni, isRecommended: false }));
  });
}
