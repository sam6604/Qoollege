"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, sql, desc } from "drizzle-orm";
import { withErrorHandling } from "./server-utils";

export interface RecommendedUniversity {
  id: string;
  name: string;
  state?: string;
  city?: string;
  logoUrl?: string;
  admissionRate?: number;
  satPerc50?: number;
  actPerc50?: number;
  cgpaAvg?: number;
  commonAppUrl?: string;
  institutionUrl?: string;
  // Recommendation-specific fields
  userScore: number;
  minScore?: number;
  maxScore?: number;
  acceptanceRate?: number;
  classification?: string;
  zone?: string;
  extraData?: any;
}

export interface UserRecommendation {
  id: string;
  userId: string;
  createdAt: string;
  status: string;
  universities: RecommendedUniversity[];
}

export interface GetRecommendationsResponse {
  recommendation: UserRecommendation | null;
  hasRecommendations: boolean;
}

export async function getRecommendationsAction() {
  return await withErrorHandling(async (): Promise<GetRecommendationsResponse> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Get user's latest recommendation
    const userRecommendations = await db
      .select({
        id: schema.recommendation.id,
        userId: schema.recommendation.userId,
        createdAt: schema.recommendation.createdAt,
        status: schema.recommendation.status,
      })
      .from(schema.recommendation)
      .where(eq(schema.recommendation.userId, currentUser.id))
      .orderBy(desc(schema.recommendation.createdAt))
      .limit(1);

    if (!userRecommendations.length) {
      return {
        recommendation: null,
        hasRecommendations: false,
      };
    }

    const recommendation = userRecommendations[0];

    // 3. Get recommended universities with full university data
    const recommendedUniversitiesQuery = await db
      .select({
        // University fields
        universityId: schema.universities.id,
        universityName: schema.universities.name,
        universityState: schema.universities.state,
        universityCity: schema.universities.city,
        universityLogoUrl: schema.universities.logoUrl,
        universityAdmissionRate: schema.universities.admissionRate,
        universitySatPerc50: schema.universities.satPerc50,
        universityActPerc50: schema.universities.actPerc50,
        universityCgpaAvg: schema.universities.cgpaAvg,
        universityCommonAppUrl: schema.universities.commonAppUrl,
        universityInstitutionUrl: schema.universities.institutionUrl,
        // Recommendation fields
        userScore: schema.recommendeduniversity.userScore,
        minScore: schema.recommendeduniversity.minScore,
        maxScore: schema.recommendeduniversity.maxScore,
        acceptanceRate: schema.recommendeduniversity.acceptanceRate,
        classification: schema.recommendeduniversity.classification,
        zone: schema.recommendeduniversity.zone,
        extraData: schema.recommendeduniversity.extraData,
      })
      .from(schema.recommendeduniversity)
      .innerJoin(
        schema.universities,
        eq(schema.recommendeduniversity.universityId, schema.universities.id)
      )
      .where(eq(schema.recommendeduniversity.recommendationId, recommendation.id))
      .orderBy(desc(schema.recommendeduniversity.userScore));

    // 4. Format the recommended universities
    const universities: RecommendedUniversity[] = recommendedUniversitiesQuery.map(row => ({
      id: row.universityId,
      name: row.universityName,
      state: row.universityState,
      city: row.universityCity,
      logoUrl: row.universityLogoUrl,
      admissionRate: row.universityAdmissionRate,
      satPerc50: row.universitySatPerc50,
      actPerc50: row.universityActPerc50,
      cgpaAvg: row.universityCgpaAvg,
      commonAppUrl: row.universityCommonAppUrl,
      institutionUrl: row.universityInstitutionUrl,
      userScore: row.userScore,
      minScore: row.minScore,
      maxScore: row.maxScore,
      acceptanceRate: row.acceptanceRate,
      classification: row.classification,
      zone: row.zone,
      extraData: row.extraData,
    }));

    // 5. Build final recommendation object
    const finalRecommendation: UserRecommendation = {
      id: recommendation.id,
      userId: recommendation.userId,
      createdAt: recommendation.createdAt,
      status: recommendation.status,
      universities,
    };

    return {
      recommendation: finalRecommendation,
      hasRecommendations: universities.length > 0,
    };
  });
}

export async function getRecommendedUniversityIdsAction() {
  return await withErrorHandling(async (): Promise<string[]> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Get user's latest recommendation
    const userRecommendations = await db
      .select({ id: schema.recommendation.id })
      .from(schema.recommendation)
      .where(eq(schema.recommendation.userId, currentUser.id))
      .orderBy(desc(schema.recommendation.createdAt))
      .limit(1);

    if (!userRecommendations.length) {
      return [];
    }

    const recommendationId = userRecommendations[0].id;

    // 3. Get just the university IDs for quick lookups
    const recommendedUniversities = await db
      .select({ universityId: schema.recommendeduniversity.universityId })
      .from(schema.recommendeduniversity)
      .where(eq(schema.recommendeduniversity.recommendationId, recommendationId));

    return recommendedUniversities.map(ru => ru.universityId);
  });
}

