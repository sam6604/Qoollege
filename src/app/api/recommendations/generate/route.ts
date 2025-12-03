/**
 * API Route Handler for Generating Recommendations
 * POST /api/recommendations/generate
 */

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, inArray, sql } from "drizzle-orm";
import { RecommendationEngine } from "@/lib/services/recommendation-engine";
import type { PreferencesData } from "@/types/preferences";
import { env } from "@/env";
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import {
  RecommendationStatus,
  IN_PROGRESS_STATUSES,
} from "@/constants/recommendation-status";
import { Resend } from "resend";
import { safeJsonParse } from "@/lib/utils/data-sanitization";

// Set max duration to 300 seconds for this route
export const maxDuration = 300;

// Initialize Resend for error notifications
const resend = new Resend(env.RESEND_API_KEY);

interface RequestBody {
  userId?: string; // Required - user ID to generate recommendations for
}

/**
 * Send internal notification email for recommendation engine failures
 */
async function sendFailureNotification(
  userId: string,
  errorStatus: string,
  errorMessage: string,
  additionalContext?: Record<string, any>
): Promise<void> {
  // Only send if internal notification email is configured

  try {
    // COMMENTED OUT: Email sending code
    // await resend.emails.send({
    //   from: "Qoollege Alerts <alerts@qoollege.com>",
    //   to: ["meet.vyas@vedteq.com", "roshan.soni@vedteq.com"],
    //   subject: `[Qoollege] Recommendation Engine Failure - ${errorStatus}`,
    //   html: `
    //     <h2>Recommendation Engine Failure</h2>
    //     <p><strong>User ID:</strong> ${userId}</p>
    //     <p><strong>Error Status:</strong> ${errorStatus}</p>
    //     <p><strong>Error Message:</strong> ${errorMessage}</p>
    //     <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
    //     ${additionalContext ? `<h3>Additional Context:</h3><pre>${JSON.stringify(additionalContext, null, 2)}</pre>` : ""}
    //   `,
    // });
    console.log(`Sent failure notification email for user ${userId}`);
  } catch (emailError) {
    console.error("Failed to send failure notification email:", emailError);
    // Don't throw - we don't want email failures to break the error handling flow
  }
}

/**
 * Helper function to update an existing recommendation with error status
 */
async function updateRecommendationStatus(
  recommendationId: string,
  status: string,
  errorMessage?: string
): Promise<void> {
  try {
    await db
      .update(schema.recommendation)
      .set({ status })
      .where(eq(schema.recommendation.id, recommendationId));

    console.log(
      `Updated recommendation ${recommendationId} with status ${status}${errorMessage ? `: ${errorMessage}` : ""}`
    );
  } catch (error) {
    console.error(
      `Failed to update recommendation ${recommendationId}:`,
      error
    );
  }
}

/**
 * Helper function to save an error recommendation to the database (fallback)
 */
async function saveErrorRecommendation(
  userId: string,
  errorStatus: string,
  errorMessage?: string
): Promise<void> {
  try {
    const errorRec = await db
      .insert(schema.recommendation)
      .values({
        id: crypto.randomUUID(),
        userId,
        status: errorStatus,
        createdAt: new Date().toISOString(),
      })
      .returning();

    console.log(
      `Saved error recommendation with status ${errorStatus} for user ${userId}${errorMessage ? `: ${errorMessage}` : ""}`
    );
  } catch (error) {
    console.error(
      `Failed to save error recommendation for user ${userId}:`,
      error
    );
  }
}

async function handler(request: NextRequest) {
  try {
    console.log("Received recommendation generation request from QStash");

    // Get userId from request body (sent by QStash)
    const body: RequestBody = await request.json().catch(() => ({}));
    const userId = body.userId;

    if (!userId) {
      console.error("userId is missing in request body");
      // Still return 200 - this is logged in QStash
      return NextResponse.json(
        {
          status: "error",
          message: "userId is required in request body",
        },
        { status: 200 }
      );
    }

    // Step 1: Cancel any existing incomplete recommendations
    try {
      const cancelledRecs = await db
        .update(schema.recommendation)
        .set({ status: RecommendationStatus.CANCELLED })
        .where(
          and(
            eq(schema.recommendation.userId, userId),
            inArray(schema.recommendation.status, IN_PROGRESS_STATUSES)
          )
        )
        .returning({ id: schema.recommendation.id });

      if (cancelledRecs.length > 0) {
        console.log(
          `Cancelled ${cancelledRecs.length} existing incomplete recommendations for user ${userId}`
        );
      }
    } catch (error) {
      console.error(
        `Error cancelling existing recommendations for user ${userId}:`,
        error
      );
      await saveErrorRecommendation(
        userId,
        RecommendationStatus.ERROR_DATABASE_CONNECTION,
        "Failed to cancel existing recommendations"
      );
      return NextResponse.json(
        {
          status: "error",
          message: "Database connection error",
        },
        { status: 200 }
      );
    }

    // Step 2: Create a new recommendation record with PROCESSING status
    let recommendationId: string;
    try {
      const [newRec] = await db
        .insert(schema.recommendation)
        .values({
          id: crypto.randomUUID(),
          userId,
          status: RecommendationStatus.PROCESSING,
          createdAt: new Date().toISOString(),
        })
        .returning({ id: schema.recommendation.id });

      recommendationId = newRec.id;
      console.log(
        `Created recommendation record ${recommendationId} with PROCESSING status`
      );
    } catch (error) {
      console.error("Error creating recommendation record:", error);
      await saveErrorRecommendation(
        userId,
        RecommendationStatus.ERROR_DATABASE_CONNECTION,
        "Failed to create recommendation record"
      );
      return NextResponse.json(
        {
          status: "error",
          message: "Database connection error",
        },
        { status: 200 }
      );
    }

    // Step 3: Verify user exists and get their data
    const [user] = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1);

    if (!user) {
      console.error(`User ${userId} not found`);
      await updateRecommendationStatus(
        recommendationId,
        RecommendationStatus.ERROR_PREFERENCES_INVALID,
        "User not found"
      );
      return NextResponse.json(
        { status: "error", message: "User not found" },
        { status: 200 }
      );
    }

    // Step 4: Parse and validate user preferences
    let preferences: PreferencesData = {};
    if (user.preference) {
      try {
        const parsed = safeJsonParse(user.preference);
        preferences = parsed || {};
      } catch (error) {
        console.error("Error parsing user preferences:", error);
        await updateRecommendationStatus(
          recommendationId,
          RecommendationStatus.ERROR_PREFERENCES_INVALID,
          "Invalid JSON in preferences"
        );
        return NextResponse.json(
          { status: "error", message: "Invalid user preferences format" },
          { status: 200 }
        );
      }
    }

    // Step 4.5: Fetch user's extracurricular interests from user_interest table
    const userInterests = await db
      .select({
        interestName: schema.interest.name,
      })
      .from(schema.userInterest)
      .innerJoin(
        schema.interest,
        eq(schema.userInterest.interestId, schema.interest.id)
      )
      .where(eq(schema.userInterest.userId, userId));

    const extracurriculars = userInterests
      .map((row) => row.interestName)
      .filter((name): name is string => name !== null && name !== undefined);

    // Validate that user has major preference
    if (
      !preferences.academics?.major ||
      preferences.academics.major.length === 0
    ) {
      console.log(`No major specified for user ${userId}`);
      await updateRecommendationStatus(
        recommendationId,
        RecommendationStatus.ERROR_MAJOR_NOT_FOUND,
        "No major specified"
      );
      return NextResponse.json(
        { status: "error", message: "Major is required in preferences" },
        { status: 200 }
      );
    }

    // Step 5: Get and validate user's academic data (education record)
    const [education] = await db
      .select()
      .from(schema.education)
      .where(eq(schema.education.ownerId, userId))
      .limit(1);

    if (!education) {
      console.log(`No education record found for user ${userId}`);
      await updateRecommendationStatus(
        recommendationId,
        RecommendationStatus.ERROR_EDUCATION_NOT_FOUND,
        "No education record found"
      );
      return NextResponse.json(
        { status: "error", message: "Education data not found" },
        { status: 200 }
      );
    }

    // Validate GPA
    if (!education.cgpa || education.cgpa <= 0) {
      console.log(`CGPA not found for user ${userId}`);
      await updateRecommendationStatus(
        recommendationId,
        RecommendationStatus.ERROR_CGPA_NOT_FOUND,
        "CGPA not found or invalid"
      );
      return NextResponse.json(
        { status: "error", message: "GPA is required" },
        { status: 200 }
      );
    }

    // Build academic data
    const academicData = {
      gpa: education.cgpa,
      sat: education.sat || undefined,
      act: education.act || undefined,
    };

    // Extract user gender
    const userGender = user.gender || null;

    console.log("Generating recommendations for user:", userId);
    console.log("Academic data:", academicData);
    console.log("User gender:", userGender);
    console.log("Preferences:", {
      majors: preferences.academics?.major,
      states: preferences.geography?.state,
      campus_setting: preferences.geography?.campusSetting,
      athletics: preferences.athletics?.collegiate,
      extracurriculars: extracurriculars,
    });

    // Step 4: Initialize recommendation engine and generate
    const engine = new RecommendationEngine();

    let result;
    try {
      result = await engine.generateRecommendations(
        userId,
        preferences,
        academicData,
        extracurriculars,
        recommendationId,
        userGender
      );
    } catch (error) {
      console.error("Error calling recommendation engine:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      
      // Log detailed error information for debugging
      console.error("Detailed error information:", {
        userId,
        recommendationId,
        errorMessage,
        stack: error instanceof Error ? error.stack : undefined,
        academicData,
        preferences: {
          majors: preferences.academics?.major,
          states: preferences.geography?.state,
        }
      });
      
      await updateRecommendationStatus(
        recommendationId,
        RecommendationStatus.ERROR_RECOMMENDATION_ENGINE,
        errorMessage
      );

      // Send failure notification email
      await sendFailureNotification(
        userId,
        RecommendationStatus.ERROR_RECOMMENDATION_ENGINE,
        errorMessage,
        {
          academicData,
          preferences: {
            majors: preferences.academics?.major,
            states: preferences.geography?.state,
          },
          stack: error instanceof Error ? error.stack : undefined,
        }
      );

      return NextResponse.json(
        { 
          status: "error", 
          message: "Recommendation engine error",
          error_details: errorMessage,
          recommendation_id: recommendationId
        },
        { status: 200 }
      );
    }

    // Step 5: Handle engine result
    if (result.status === "error") {
      console.error(
        `Recommendation engine returned error for user ${userId}:`,
        result.error
      );
      const errorMessage = result.error || "Engine returned error";
      await updateRecommendationStatus(
        recommendationId,
        RecommendationStatus.ERROR_RECOMMENDATION_ENGINE,
        errorMessage
      );

      // Send failure notification email
      await sendFailureNotification(
        userId,
        RecommendationStatus.ERROR_RECOMMENDATION_ENGINE,
        errorMessage,
        {
          academicData,
          preferences: {
            majors: preferences.academics?.major,
            states: preferences.geography?.state,
          },
        }
      );

      return NextResponse.json(
        {
          status: "error",
          message: result.error || "Failed to generate recommendations",
        },
        { status: 200 }
      );
    }

    if (result.status === "no_matches") {
      console.log(`No matching universities found for user ${userId}`);
      await updateRecommendationStatus(
        recommendationId,
        RecommendationStatus.ERROR_NO_MATCHING_UNIVERSITIES,
        "No matching universities found"
      );
      return NextResponse.json(
        {
          status: "no_matches",
          message: "No matching universities found",
          performance_metrics: result.performance_metrics,
        },
        { status: 200 }
      );
    }

    // Step 6: Success! The RecommendationEngine has already persisted the recommendations
    // with the correct status (COMPLETED or COMPLETED_WITH_ENRICHMENT)
    const finalStatus =
      result.status === "success_enriched"
        ? RecommendationStatus.COMPLETED_WITH_ENRICHMENT
        : RecommendationStatus.COMPLETED;

    console.log(
      `Successfully generated ${result.recommendations.length} recommendations for user ${userId} with status ${finalStatus}`
    );
    return NextResponse.json(
      {
        status: "success",
        final_status: finalStatus,
        message: "Recommendations generated successfully",
        count: result.recommendations.length,
        performance_metrics: result.performance_metrics,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Critical error in recommendation generation route:", error);

    // Log detailed error information for debugging
    console.error("Critical error details:", {
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    });

    // Try to get userId from request to save error record
    try {
      const errorBody: RequestBody = await request
        .json()
        .catch(() => ({ userId: undefined }));

      if (errorBody.userId) {
        await saveErrorRecommendation(
          errorBody.userId,
          RecommendationStatus.ERROR_RECOMMENDATION_ENGINE,
          error instanceof Error ? error.message : "Critical error"
        );
      }
    } catch (saveError) {
      console.error("Failed to save error recommendation:", saveError);
    }

    // Always return 200 - QStash just logs these
    return NextResponse.json(
      {
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred",
        error_details: error instanceof Error ? error.message : "Critical error",
        timestamp: new Date().toISOString()
      },
      { status: 200 }
    );
  }
}

// Wrap the handler with QStash signature verification
export const POST = verifySignatureAppRouter(handler);
