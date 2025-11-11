"use server";

/**
 * Admin server actions for recommendation management
 * Migrated from old-backend/api/routes/recommendations.py
 */

import { db } from "@/db/db";
import {
  recommendation,
  recommendeduniversity,
  universities,
  user,
  userRoles,
  education,
  highschool,
} from "@/db/schema";
import { eq, desc, and, ne, sql, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { tryCatch } from "@/lib/try-catch";
import { RecommendationStatus } from "@/constants/recommendation-status";
import { getUserMessage } from "@/lib/recommendation-status-messages";
import { isErrorStatus } from "@/constants/recommendation-status";
import { Client } from "@upstash/qstash";
import { env } from "@/env";
import { safeJsonParse, sanitizeForJson } from "@/lib/utils/data-sanitization";

/**
 * Type definitions
 */
interface RecommendationEntry {
  recommendation_id: string;
  status: string;
  status_details: {
    title: string;
    message: string;
    action?: string;
    is_success: boolean;
    is_error: boolean;
  };
  created_at: string;
  university_count: number;
  universities: Array<{
    university_id: string;
    user_score: number;
    classification: string;
    extra_data: any;
    university: {
      id: string;
      name: string;
      state?: string;
      academics: any;
      admissions: any;
      website: string;
    };
  }>;
}

interface AllRecommendationsResponse {
  status: string;
  user_id: string;
  total_recommendations: number;
  recommendations: RecommendationEntry[];
}

interface HighSchool {
  id: string;
  name: string | null;
  city?: string | null;
  state?: string | null;
}

interface EducationData {
  id: string;
  graduation_year?: number | null;
  cgpa?: number | null;
  sat?: number | null;
  act?: number | null;
  currently_studying: boolean;
  highschool?: HighSchool;
  owner_id: string;
}

interface EducationsResponse {
  data: EducationData[];
  count: number;
}

interface UserPreferences {
  majors?: string[];
  preferred_states?: string[];
  campus_size?: string;
  campus_setting?: string;
  school_type?: string;
  athletics?: string[];
  extracurriculars?: string[];
  max_tuition?: number;
  [key: string]: any;
}

interface UniversityRec {
  universityId: string;
  userScore: number;
  classification: string;
  extraData: any;
  recommendationId: string;
  minScore: number;
  maxScore: number;
  acceptanceRate: number;
}
/**
 * Check if user has admin permissions
 */
async function checkAdminPermissions(userId: string) {
  const roles = await db
    .select()
    .from(userRoles)
    .where(eq(userRoles.userId, userId));

  const hasPermission = roles.some(
    (role) => role.role === "SUPERUSER" || role.role === "STAFF"
  );

  if (!hasPermission) {
    throw new Error("Not authorized to access admin features");
  }

  return true;
}

/**
 * Transform university data helper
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
 * Get all recommendations for a user (admin only)
 * Replicates: get_all_recommendations_per_user from old-backend
 */
export async function getAllRecommendationsForUser(userId: string) {
  return tryCatch((async () => {
    // 1. Authenticate and check permissions
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      throw new Error("Unauthorized - No active session");
    }

    await checkAdminPermissions(session.user.id);

    // 2. Get all recommendations for the user (excluding cancelled)
    const allRecommendations = await db
      .select()
      .from(recommendation)
      .where(
        and(
          eq(recommendation.userId, userId),
          ne(recommendation.status, RecommendationStatus.CANCELLED)
        )
      )
      .orderBy(desc(recommendation.createdAt))
      .limit(50);

    if (allRecommendations.length === 0) {
      return {
        status: "success",
        user_id: userId,
        total_recommendations: 0,
        recommendations: [],
      };
    }

    // 3. Fetch all recommended universities and universities in bulk
    const recommendationIds = allRecommendations.map((r) => r.id);
    
    // Fetch all recommended universities in one query
    const recommendedUniversitiesResult = await tryCatch((async () => {
      return await db
        .select()
        .from(recommendeduniversity)
        .where(inArray(recommendeduniversity.recommendationId, recommendationIds));
    })());

    if (recommendedUniversitiesResult.error) {
      throw new Error(`Failed to fetch recommended universities: ${recommendedUniversitiesResult.error.message}`);
    }

    const allRecommendedUniversities = recommendedUniversitiesResult.data!;

    // Group recommended universities by recommendation ID
    const recToUnisMap = new Map<string, Array<typeof allRecommendedUniversities[0]>>();
    for (const recUni of allRecommendedUniversities) {
      if (!recToUnisMap.has(recUni.recommendationId)) {
        recToUnisMap.set(recUni.recommendationId, []);
      }
      recToUnisMap.get(recUni.recommendationId)!.push(recUni);
    }

    // Fetch all unique university IDs
    const uniqueUniversityIds = Array.from(
      new Set(allRecommendedUniversities.map((ru) => ru.universityId))
    );

    // Fetch all universities in bulk
    const universitiesResult = uniqueUniversityIds.length > 0
      ? await tryCatch((async () => {
          return await db
            .select()
            .from(universities)
            .where(inArray(universities.id, uniqueUniversityIds));
        })())
      : { data: [], error: null };

    if (universitiesResult.error) {
      throw new Error(`Failed to fetch universities: ${universitiesResult.error.message}`);
    }

    const allUniversities = universitiesResult.data!;

    // Create university lookup map
    const universityMap = new Map(allUniversities.map((u) => [u.id, u]));

    // 4. Data validation: Filter only recommendations that exist in recToUnisMap
    const validRecommendations = allRecommendations.filter((rec) =>
      recToUnisMap.has(rec.id)
    );

    // 5. Process each recommendation using pre-fetched data
    const processedRecommendations: RecommendationEntry[] = [];

    for (const rec of validRecommendations) {
      const statusMessage = getUserMessage(rec.status);
      const isError = isErrorStatus(rec.status);
      const isSuccess = [
        RecommendationStatus.COMPLETED,
        RecommendationStatus.COMPLETED_WITH_ENRICHMENT,
      ].includes(rec.status as any);

      // Get universities for this recommendation from pre-fetched map
      const universityRecs = recToUnisMap.get(rec.id) || [];

      // Map universities using pre-fetched data
      const universitiesData = universityRecs
        .map((ur: typeof universityRecs[0]) => {
          const uni = universityMap.get(ur.universityId);
          if (!uni) return null;

          const transformedUni = transformUniversityData(uni);
          return {
            university_id: ur.universityId,
            user_score: ur.userScore,
            classification: ur.classification || "Unknown",
            extra_data: ur.extraData || {},
            university: {
              id: transformedUni.id,
              name: transformedUni.name,
              state: transformedUni.location?.state || null,
              academics: transformedUni.academics || {},
              admissions: transformedUni.admissions || {},
              website: transformedUni.website || "",
            },
          };
        })
        .filter(Boolean);

      processedRecommendations.push({
        recommendation_id: rec.id,
        status: rec.status,
        status_details: {
          title: statusMessage.title,
          message: statusMessage.message,
          action: statusMessage.action ?? undefined,
          is_success: isSuccess,
          is_error: isError,
        },
        created_at: typeof rec.createdAt === 'string' ? rec.createdAt : new Date(rec.createdAt).toISOString(),
        university_count: universitiesData.length,
        universities: universitiesData as any,
      });
    }

    // Sanitize the entire response to ensure JSON serializability
    const sanitizedResponse = {
      status: "success",
      user_id: userId,
      total_recommendations: validRecommendations.length,
      recommendations: sanitizeForJson(processedRecommendations),
    };

    return sanitizedResponse;
  })());
}

/**
 * Get user education data (admin only)
 */
export async function getUserEducation(userId: string) {
  return tryCatch((async () => {
    // 1. Authenticate and check permissions
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      throw new Error("Unauthorized - No active session");
    }

    await checkAdminPermissions(session.user.id);

    // 2. Get education data with highschool
    const educationData = await db
      .select({
        education: education,
        highschool: highschool,
      })
      .from(education)
      .leftJoin(highschool, eq(education.highschoolId, highschool.id))
      .where(eq(education.ownerId, userId));

    if (educationData.length === 0) {
      return { data: [], count: 0 };
    }

    const formattedData: EducationData[] = educationData.map((item) => ({
      id: item.education.id,
      graduation_year: item.education.graduationYear,
      cgpa: item.education.cgpa,
      sat: item.education.sat,
      act: item.education.act,
      currently_studying: item.education.currentlyStudying,
      highschool: item.highschool
        ? {
            id: item.highschool.id,
            name: item.highschool.name,
            city: item.highschool.city,
            state: item.highschool.state,
          }
        : undefined,
      owner_id: item.education.ownerId,
    }));

    return {
      data: formattedData,
      count: formattedData.length,
    };
  })());
}

/**
 * Get user preferences (admin only)
 */
export async function getUserPreferences(userId: string) {
  return tryCatch((async () => {
    // 1. Authenticate and check permissions
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      throw new Error("Unauthorized - No active session");
    }

    await checkAdminPermissions(session.user.id);

    // 2. Get user preferences
    const userData = await db
      .select()
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!userData || userData.length === 0) {
      throw new Error("User not found");
    }

    const userPreference = userData[0].preference;

    if (!userPreference) {
      return {};
    }

    try {
      const parsedPreferences =
        typeof userPreference === "string"
          ? safeJsonParse(userPreference) || {}
          : userPreference;
      // Sanitize to ensure plain objects (no null prototypes) for serialization
      return sanitizeForJson(parsedPreferences);
    } catch (error) {
      console.error("Error parsing user preferences:", error);
      return {};
    }
  })());
}

/**
 * Trigger new recommendation (admin only)
 * Note: This will need to integrate with your recommendation engine
 */
export async function triggerRecommendationForUser(userId: string) {
  return tryCatch((async () => {
    // 1. Authenticate and check permissions
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      throw new Error("Unauthorized - No active session");
    }

    await checkAdminPermissions(session.user.id);

    // 2. Check if there's an ongoing recommendation
    const latestRec = await db
      .select()
      .from(recommendation)
      .where(eq(recommendation.userId, userId))
      .orderBy(desc(recommendation.createdAt))
      .limit(1);

    if (latestRec.length > 0) {
      const processingStatuses = ["NEW", "PROCESSING", "PENDING_RETRY"];
      if (processingStatuses.includes(latestRec[0].status)) {
        throw new Error(
          "A recommendation is already being processed for this user"
        );
      }

      // Check 5-minute cooldown
      const createdAt = new Date(latestRec[0].createdAt);
      const now = new Date();
      const timeDiff = now.getTime() - createdAt.getTime();
      const fiveMinutesInMs = 5 * 60 * 1000;

      if (timeDiff < fiveMinutesInMs) {
        const remainingMs = fiveMinutesInMs - timeDiff;
        const remainingMinutes = Math.ceil(remainingMs / (60 * 1000));
        throw new Error(
          `Please wait ${remainingMinutes} more minutes before triggering a new recommendation`
        );
      }
    }

    // 3. Create new recommendation entry
    const newRecommendation = await db
      .insert(recommendation)
      .values({
        id: sql`gen_random_uuid()`,
        userId: userId,
        status: "NEW",
        createdAt: new Date().toISOString(),
      })
      .returning();

    // 4. Queue recommendation generation using QStash
    // QStash handles retries and async processing
    try {
      const qstashClient = new Client({
        token: env.QSTASH_TOKEN,
      });

      // Publish message to QStash - it will call our API endpoint
      const res = await qstashClient.publishJSON({
        // url: `https://khaki-breads-greet.loca.lt/api/recommendations/generate`,
        url: `${env.NEXT_PUBLIC_PORTAL_URL}/api/recommendations/generate`,
        body: {
          userId: userId,
        },
        // Optional: Configure retries
        retries: 3,
        // Optional: Add delay if needed
        // delay: 5, // seconds
      });
      console.log(res);

      console.log(
        "Admin-triggered recommendation generation queued successfully for user:",
        userId
      );
    } catch (error) {
      console.error("Failed to queue admin-triggered recommendation generation:", error);
      
      // Update the recommendation status to error since QStash call failed
      try {
        await db
          .update(recommendation)
          .set({ 
            status: RecommendationStatus.ERROR_RECOMMENDATION_ENGINE
          })
          .where(eq(recommendation.id, newRecommendation[0].id));
        
        console.log(`Updated recommendation ${newRecommendation[0].id} to error status due to QStash failure`);
      } catch (updateError) {
        console.error("Failed to update recommendation status after QStash failure:", updateError);
      }
      
      // Don't throw - recommendation record was created successfully
      // Admin can manually trigger again later
    }

    revalidatePath("/admin/user-management");

    return {
      status: "success",
      message: "Recommendation generation queued successfully",
      recommendation_id: newRecommendation[0].id,
      userId: userId,
    };
  })());
}

/**
 * Delete a recommendation (admin only)
 */
export async function deleteRecommendation(recommendationId: string) {
  return tryCatch((async () => {
    // 1. Authenticate and check permissions
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      throw new Error("Unauthorized - No active session");
    }

    await checkAdminPermissions(session.user.id);

    // 2. Check if recommendation exists and can be deleted
    const rec = await db
      .select()
      .from(recommendation)
      .where(eq(recommendation.id, recommendationId))
      .limit(1);

    if (!rec || rec.length === 0) {
      throw new Error("Recommendation not found");
    }

    // Don't allow deletion of completed or processing recommendations
    const protectedStatuses = [
      "COMPLETED",
      "COMPLETED_WITH_ENRICHMENT",
      "NEW",
      "PROCESSING",
      "PENDING_RETRY",
    ];

    if (protectedStatuses.includes(rec[0].status)) {
      throw new Error(
        `Cannot delete recommendation with status: ${rec[0].status}`
      );
    }

    // 3. Delete recommended universities first (due to foreign key)
    const deleteRecommendedUniversitiesResult = await tryCatch((async () => {
      return await db
        .delete(recommendeduniversity)
        .where(eq(recommendeduniversity.recommendationId, recommendationId));
    })());

    if (deleteRecommendedUniversitiesResult.error) {
      throw new Error(`Failed to delete recommended universities: ${deleteRecommendedUniversitiesResult.error.message}`);
    }

    // 4. Delete recommendation
    const deleteRecommendationResult = await tryCatch((async () => {
      return await db
        .delete(recommendation)
        .where(eq(recommendation.id, recommendationId));
    })());

    if (deleteRecommendationResult.error) {
      throw new Error(`Failed to delete recommendation: ${deleteRecommendationResult.error.message}`);
    }

    revalidatePath("/admin/user-management");

    return {
      status: "success",
      message: "Recommendation deleted successfully",
    };
  })());
}

/**
 * Delete user (admin only - SUPERUSER only)
 */
export async function deleteUser(userId: string) {
  return tryCatch((async () => {
    // 1. Authenticate and check permissions
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      throw new Error("Unauthorized - No active session");
    }

    // Check for SUPERUSER role specifically
    const roles = await db
      .select()
      .from(userRoles)
      .where(eq(userRoles.userId, session.user.id));

    const isSuperuser = roles.some((role) => role.role === "SUPERUSER");

    if (!isSuperuser) {
      throw new Error("Only superusers can delete users");
    }

    // 2. Verify user exists
    const userToDelete = await db
      .select()
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!userToDelete || userToDelete.length === 0) {
      throw new Error("User not found");
    }

    // 3. Delete user (cascade will handle related records)
    await db.delete(user).where(eq(user.id, userId));

    revalidatePath("/admin/user-management");

    return {
      status: "success",
      message: "User deleted successfully",
    };
  })());
}

