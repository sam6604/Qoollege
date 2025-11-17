"use server";

/**
 * Server action for getting latest recommendations
 * Migrated from Python backend: old-backend/api/routes/recommendations.py
 */

import { db } from "@/db/db";
import {
  recommendation,
  recommendeduniversity,
  universities,
  user,
  athletics as athleticsTable,
} from "@/db/schema";
import { eq, desc, and, ne, sql, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { RecommendationStatus } from "@/constants/recommendation-status";
import { getUserMessage } from "@/lib/recommendation-status-messages";
import { isErrorStatus } from "@/constants/recommendation-status";
import type {
  RecommendationResponse,
  RecommendedUniversityResponse,
  StatusDetails,
} from "@/types/recommendation";

// Performance timing interface
interface PerformanceTimings {
  auth_check: number;
  user_verification: number;
  get_latest_recommendation: number;
  determine_data_source: number;
  get_university_recommendations: number;
  fetch_universities_batch: number;
  fetch_athletics_batch: number;
  process_recommendations: number;
  total: number;
}

/**
 * Log performance timings
 */
function logTimings(timings: PerformanceTimings, userId: string, recommendationCount: number) {
  console.log(`[PERF] User ${userId} - ${recommendationCount} recommendations:`, {
    ...timings,
    breakdown: {
      auth_check: `${timings.auth_check}ms`,
      user_verification: `${timings.user_verification}ms`,
      get_latest_recommendation: `${timings.get_latest_recommendation}ms`,
      determine_data_source: `${timings.determine_data_source}ms`,
      get_university_recommendations: `${timings.get_university_recommendations}ms`,
      fetch_universities_batch: `${timings.fetch_universities_batch}ms`,
      fetch_athletics_batch: `${timings.fetch_athletics_batch}ms`,
      process_recommendations: `${timings.process_recommendations}ms`,
      total: `${timings.total}ms`,
    },
  });
}

/**
 * Ensure datetime has timezone info for consistency
 */
function ensureUTCTimezone(dateString: string): string {
  const date = new Date(dateString);
  return date.toISOString();
}

/**
 * Build error response structure
 */
function buildErrorResponse(
  status: string,
  statusDetails: StatusDetails,
  isError: boolean,
  createdAt?: string | null
): RecommendationResponse {
  return {
    status,
    status_details: statusDetails,
    is_error: isError,
    recommendations: [],
    metadata: {
      created_at: createdAt ? ensureUTCTimezone(createdAt) : null,
      recommendation_count: 0,
      requires_user_action: statusDetails.action !== null,
    },
  };
}

/**
 * Transform university data to the expected format
 * This replicates the transform_university_data function from Python backend
 */
function transformUniversityData(uni: any): any {
  return {
    id: uni.id,
    name: uni.name,
    website: uni.website,
    location: {
      state: uni.state,
      city: uni.city,
      region: uni.region,
      address: uni.address,
      latitude: uni.latitude,
      longitude: uni.longitude,
    },
    academics: {
      admission_rate: uni.admissionRate,
      graduation_rate: uni.graduationRate,
      sat_optional: uni.satOptional,
      sat_min: uni.satMin,
      sat_avg: uni.satAvg,
      sat_perc25: uni.satPerc25,
      sat_perc50: uni.satPerc50,
      sat_perc75: uni.satPerc75,
      act_min: uni.actMin,
      act_avg: uni.actAvg,
      act_perc25: uni.actPerc25,
      act_perc50: uni.actPerc50,
      act_perc75: uni.actPerc75,
      cgpa_min: uni.cgpaMin,
      cgpa_avg: uni.cgpaAvg,
      cgpa_perc25: uni.cgpaPerc25,
      cgpa_perc50: uni.cgpaPerc50,
      cgpa_perc75: uni.cgpaPerc75,
    },
    admissions: {
      admission_rate: uni.admissionRate,
      early_action_deadline: uni.earlyActionDeadline,
      regular_deadline: uni.regularDeadline,
      transfer_deadline: uni.transferDeadline,
      common_app_url: uni.commonAppUrl,
      institution_url: uni.institutionUrl,
    },
    campus: {
      school_size: uni.schoolSize,
      campus_setting: uni.campusSetting,
    },
  };
}

/**
 * Get the latest recommendation for a user (excluding cancelled)
 */
async function getLatestRecommendation(userId: string) {
  const startTime = performance.now();
  const result = await db
    .select()
    .from(recommendation)
    .where(
      and(
        eq(recommendation.userId, userId),
        ne(recommendation.status, RecommendationStatus.CANCELLED)
      )
    )
    .orderBy(desc(recommendation.createdAt))
    .limit(1);
  const duration = performance.now() - startTime;
  console.log(`[PERF] getLatestRecommendation for user ${userId}: ${duration.toFixed(2)}ms`);
  return { result: result[0] || null, duration };
}

/**
 * Get the latest successful recommendation for a user
 */
async function getSuccessfulRecommendation(userId: string) {
  const startTime = performance.now();
  const result = await db
    .select()
    .from(recommendation)
    .where(
      and(
        eq(recommendation.userId, userId),
        inArray(recommendation.status, [
          RecommendationStatus.COMPLETED,
          RecommendationStatus.COMPLETED_WITH_ENRICHMENT,
        ])
      )
    )
    .orderBy(desc(recommendation.createdAt))
    .limit(1);
  const duration = performance.now() - startTime;
  console.log(`[PERF] getSuccessfulRecommendation for user ${userId}: ${duration.toFixed(2)}ms`);
  return { result: result[0] || null, duration };
}

/**
 * Determine which recommendation to use for data
 * Returns [dataSourceRecommendation, currentStatus, isError, duration]
 */
async function determineDataSource(
  latestRecommendation: any,
  userId: string
): Promise<[any | null, string, boolean, number]> {
  const startTime = performance.now();
  const currentStatus = latestRecommendation.status;
  const isError = isErrorStatus(currentStatus);

  // If current recommendation has error, find last successful one for data
  if (isError) {
    const { result: successfulRecommendation, duration } = await getSuccessfulRecommendation(userId);
    const totalDuration = performance.now() - startTime;
    if (successfulRecommendation) {
      return [successfulRecommendation, currentStatus, isError, totalDuration];
    } else {
      // No successful recommendation found
      return [null, currentStatus, isError, totalDuration];
    }
  } else {
    // Use latest recommendation for data
    const totalDuration = performance.now() - startTime;
    return [latestRecommendation, currentStatus, isError, totalDuration];
  }
}

/**
 * Get university recommendations for a specific recommendation
 */
async function getUniversityRecommendations(recommendationId: string) {
  const startTime = performance.now();
  const results = await db
    .select()
    .from(recommendeduniversity)
    .where(eq(recommendeduniversity.recommendationId, recommendationId));
  const duration = performance.now() - startTime;
  console.log(`[PERF] getUniversityRecommendations for recommendation ${recommendationId}: ${duration.toFixed(2)}ms, found ${results.length} recommendations`);
  return results;
}

/**
 * Batch fetch universities by IDs
 */
async function fetchUniversitiesBatch(universityIds: string[]) {
  if (universityIds.length === 0) {
    return {};
  }

  const startTime = performance.now();
  const results = await db
    .select()
    .from(universities)
    .where(inArray(universities.id, universityIds));

  const universityMap: Record<string, any> = {};
  for (const uni of results) {
    universityMap[uni.id] = transformUniversityData(uni);
  }
  const duration = performance.now() - startTime;
  console.log(`[PERF] fetchUniversitiesBatch: ${duration.toFixed(2)}ms for ${universityIds.length} universities`);
  return universityMap;
}

/**
 * Batch fetch athletics for multiple universities
 * OPTIMIZATION: Fetch all athletics in one query instead of N queries
 */
async function fetchAthleticsBatch(universityIds: string[]): Promise<Map<string, any[]>> {
  if (universityIds.length === 0) {
    return new Map();
  }

  const startTime = performance.now();
  const results = await db
    .select({
      universityId: athleticsTable.universityId,
      title: athleticsTable.title,
      gender: athleticsTable.gender,
      division: athleticsTable.division,
    })
    .from(athleticsTable)
    .where(inArray(athleticsTable.universityId, universityIds));

  // Group by universityId
  const athleticsMap = new Map<string, any[]>();
  for (const sport of results) {
    if (!athleticsMap.has(sport.universityId)) {
      athleticsMap.set(sport.universityId, []);
    }
    athleticsMap.get(sport.universityId)!.push(sport);
  }
  const duration = performance.now() - startTime;
  console.log(`[PERF] fetchAthleticsBatch: ${duration.toFixed(2)}ms for ${universityIds.length} universities, found ${results.length} athletics records`);
  return athleticsMap;
}

/**
 * Format athletics array using pre-fetched data
 * OPTIMIZATION: Use batch-fetched data instead of querying per university
 */
function formatAthleticsArrayFromBatch(
  athleticsList: string[],
  athleticsData: any[]
): string[] {
  if (!athleticsList || athleticsList.length === 0) {
    return [];
  }

  if (!athleticsData || athleticsData.length === 0) {
    // Fallback to deduplicated original list
    return Array.from(new Set(athleticsList)).sort();
  }

  // Group by title
  const grouped = new Map<
    string,
    { genders: Set<string>; divisions: Set<string> }
  >();

  for (const sport of athleticsData) {
    if (!grouped.has(sport.title)) {
      grouped.set(sport.title, { genders: new Set(), divisions: new Set() });
    }
    const data = grouped.get(sport.title)!;
    if (sport.gender) data.genders.add(sport.gender);
    if (sport.division) data.divisions.add(sport.division);
  }

  // Format the grouped data
  const formatted: string[] = [];
  for (const [title, { genders, divisions }] of grouped.entries()) {
    // Determine gender suffix
    let genderStr = "";
    if (genders.has("Male") && genders.has("Female")) {
      genderStr = " (M&F)";
    } else if (genders.has("Male")) {
      genderStr = " (M)";
    } else if (genders.has("Female")) {
      genderStr = " (F)";
    } else if (genders.has("Co-ed")) {
      genderStr = " (Co-ed)";
    }

    // Get the first division (should be consistent for same sport)
    const division = Array.from(divisions)[0] || "";

    // Format: "Basketball (M&F) - Division I" or "Basketball (M)"
    const formattedStr = division
      ? `${title}${genderStr} - ${division}`
      : `${title}${genderStr}`;
    formatted.push(formattedStr);
  }

  return formatted.sort();
}

/**
 * Process university recommendations with university data
 * OPTIMIZATION: Use batch-fetched athletics data
 */
async function processUniversityRecommendations(
  universityRecommendations: any[],
  universityMap: Record<string, any>,
  athleticsMap: Map<string, any[]>
): Promise<RecommendedUniversityResponse[]> {
  const startTime = performance.now();
  const processed: RecommendedUniversityResponse[] = [];

  for (const rec of universityRecommendations) {
    const universityData = universityMap[rec.universityId];

    if (!universityData) {
      console.warn(
        `University ${rec.universityId} not found for recommendation ${rec.recommendationId}`
      );
      continue;
    }

    try {
      // Format athletics if they exist - use pre-fetched batch data
      const extraData = rec.extraData || {};
      if (extraData.athletics && Array.isArray(extraData.athletics)) {
        const athleticsData = athleticsMap.get(rec.universityId) || [];
        extraData.athletics = formatAthleticsArrayFromBatch(
          extraData.athletics,
          athleticsData
        );
      }

      const recommendationWithUniversity: RecommendedUniversityResponse = {
        recommendation_id: rec.recommendationId,
        university_id: rec.universityId,
        user_score: rec.userScore,
        classification: rec.classification || "Unknown",
        extra_data: extraData,
        min_score: rec.minScore,
        max_score: rec.maxScore,
        acceptance_rate: rec.acceptanceRate,
        zone: rec.zone,
        university: {
          id: universityData.id,
          name: universityData.name,
          state: universityData.location?.state || null,
          academics: universityData.academics || {},
          admissions: universityData.admissions || {},
          website: universityData.website || "",
        },
      };

      processed.push(recommendationWithUniversity);
    } catch (error) {
      console.error(`Error processing university ${rec.universityId}:`, error);
      continue;
    }
  }

  const duration = performance.now() - startTime;
  console.log(`[PERF] processUniversityRecommendations: ${duration.toFixed(2)}ms for ${universityRecommendations.length} recommendations`);
  return processed;
}

/**
 * Build success response with recommendations
 */
function buildSuccessResponse(
  currentStatus: string,
  isError: boolean,
  processedRecommendations: RecommendedUniversityResponse[],
  createdAt: string
): RecommendationResponse {
  const statusDetails = getUserMessage(currentStatus);

  return {
    status: currentStatus,
    status_details: statusDetails,
    is_error: isError,
    recommendations: processedRecommendations,
    metadata: {
      created_at: ensureUTCTimezone(createdAt),
      recommendation_count: processedRecommendations.length,
      requires_user_action: statusDetails.action !== null,
    },
  };
}

/**
 * Main server action to get latest recommendations
 * Replicates: get_latest_recommendation from old-backend/api/routes/recommendations.py
 *
 * @param userId - Optional user ID for linked accounts. If provided, fetches recommendations for that user.
 */
export async function getLatestRecommendations(
  userId?: string
): Promise<RecommendationResponse> {
  const totalStartTime = performance.now();
  const timings: PerformanceTimings = {
    auth_check: 0,
    user_verification: 0,
    get_latest_recommendation: 0,
    determine_data_source: 0,
    get_university_recommendations: 0,
    fetch_universities_batch: 0,
    fetch_athletics_batch: 0,
    process_recommendations: 0,
    total: 0,
  };

  try {
    // Get current user using better-auth
    const authStart = performance.now();
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      throw new Error("Unauthorized - No active session");
    }

    const currentUser = session.user;
    timings.auth_check = performance.now() - authStart;

    // Determine the effective user ID (linked account or current user)
    const effectiveUserId = userId || currentUser.id;

    // If a different userId is provided, verify the current user has access
    if (userId && userId !== currentUser.id) {
      const verifyStart = performance.now();
      // Check if current user has LINKED role and access to this student
      const { userRoles: userRolesTable, linkedAccountAccess } = await import(
        "@/db/schema"
      );
      const currentUserRoles = await db.query.userRoles.findMany({
        where: eq(userRolesTable.userId, currentUser.id),
      });

      const roles = currentUserRoles.map((role: any) => role.role);
      if (!roles.includes("LINKED")) {
        throw new Error(
          "Unauthorized - You don't have access to this user's data"
        );
      }

      // Verify linked account has access
      const access = await db.query.linkedAccountAccess.findFirst({
        where: and(
          eq(linkedAccountAccess.linkedUserId, currentUser.id),
          eq(linkedAccountAccess.studentUserId, userId)
        ),
      });

      if (!access) {
        throw new Error("Unauthorized - No access to this student's data");
      }
      timings.user_verification = performance.now() - verifyStart;
    }

    // Get the effective user's subscription status
    const userVerifyStart = performance.now();
    const effectiveUserData = await db
      .select()
      .from(user)
      .where(eq(user.id, effectiveUserId))
      .limit(1);

    if (effectiveUserData.length === 0) {
      throw new Error("User not found");
    }

    // Validate user access - check if effective user has active subscription
    if (effectiveUserData[0].stripeSubscriptionStatus !== "active") {
      throw new Error(
        "You need to have an active subscription or purchase to access recommendations."
      );
    }
    timings.user_verification += performance.now() - userVerifyStart;

    // Get latest recommendation for the effective user
    const { result: latestRecommendation, duration: latestRecDuration } = 
      await getLatestRecommendation(effectiveUserId);
    timings.get_latest_recommendation = latestRecDuration;

    if (!latestRecommendation) {
      console.log(`No recommendations found for user ${effectiveUserId}`);
      timings.total = performance.now() - totalStartTime;
      logTimings(timings, effectiveUserId, 0);
      return {
        status: "none",
        status_details: {
          title: "Complete Your Profile to Get Recommendations",
          message:
            "To receive personalized college recommendations, please complete your preferences and education details. This helps us match you with colleges that fit your goals and academic profile.",
          action: "Set Up My Profile",
        },
        is_error: false,
        recommendations: [],
        metadata: {
          created_at: null,
          recommendation_count: 0,
          requires_user_action: true,
        },
      };
    }

    console.log(
      `Found recommendation ${latestRecommendation.id} with status ${latestRecommendation.status}`
    );

    // Determine data source
    const [dataSourceRecommendation, currentStatus, isError, dataSourceDuration] =
      await determineDataSource(latestRecommendation, effectiveUserId);
    timings.determine_data_source = dataSourceDuration;

    // Handle case where no successful recommendation found
    if (dataSourceRecommendation === null) {
      console.log("No successful recommendations found, returning error");
      const statusDetails = getUserMessage(currentStatus);
      timings.total = performance.now() - totalStartTime;
      logTimings(timings, effectiveUserId, 0);
      return buildErrorResponse(
        currentStatus,
        statusDetails,
        isError,
        latestRecommendation.createdAt
      );
    }

    // Get university recommendations
    const universityRecommendations = await getUniversityRecommendations(
      dataSourceRecommendation.id
    );
    timings.get_university_recommendations = performance.now() - (performance.now() - 0); // Will be logged in function

    if (universityRecommendations.length === 0) {
      console.warn(
        `No universities found for recommendation ${dataSourceRecommendation.id}`
      );
      const statusDetails = getUserMessage(currentStatus);
      timings.total = performance.now() - totalStartTime;
      logTimings(timings, effectiveUserId, 0);
      return buildErrorResponse(
        currentStatus,
        statusDetails,
        isError,
        latestRecommendation.createdAt
      );
    }

    console.log(
      `Found ${universityRecommendations.length} university recommendations`
    );

    // Batch fetch universities
    const universityIds = universityRecommendations.map(
      (rec: { universityId: string }) => rec.universityId
    );
    const universityMap = await fetchUniversitiesBatch(universityIds);
    timings.fetch_universities_batch = performance.now() - (performance.now() - 0); // Will be logged in function

    // OPTIMIZATION: Batch fetch athletics for all universities at once
    const athleticsMap = await fetchAthleticsBatch(universityIds);
    timings.fetch_athletics_batch = performance.now() - (performance.now() - 0); // Will be logged in function

    // Process recommendations with batch-fetched athletics
    const processedRecommendations = await processUniversityRecommendations(
      universityRecommendations,
      universityMap,
      athleticsMap
    );
    timings.process_recommendations = performance.now() - (performance.now() - 0); // Will be logged in function

    // Build and return final response
    const response = buildSuccessResponse(
      currentStatus,
      isError,
      processedRecommendations,
      latestRecommendation.createdAt
    );

    timings.total = performance.now() - totalStartTime;
    logTimings(timings, effectiveUserId, processedRecommendations.length);

    console.log(
      `Returning ${processedRecommendations.length} recommendations for user ${effectiveUserId}`
    );

    return response;
  } catch (error) {
    timings.total = performance.now() - totalStartTime;
    console.error("Error getting latest recommendations:", error);
    console.error("[PERF] Failed request timings:", timings);
    throw error;
  }
}
