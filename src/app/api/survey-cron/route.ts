import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { sendSurveyEmail } from "@/lib/actions/send-survey-email";
import { eq, and, gte, sql, isNull, or, lte } from "drizzle-orm";
import { env } from "@/env";

// Optional: Add a table to track sent survey emails
// You might want to create a migration for this:
// CREATE TABLE survey_email_log (
//   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
//   user_id UUID NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
//   sent_at TIMESTAMP NOT NULL DEFAULT NOW(),
//   survey_id VARCHAR NOT NULL
// );

export async function GET(request: NextRequest) {
  // Verify the request is from Vercel Cron (optional but recommended)
  const authHeader = request.headers.get("authorization");
//   if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//   }

// TODO: Add authentication once we have a cron secret

  try {
    // Define criteria for users who should receive the survey
     // Calculate cutoff for 48 hours ago
    //  const cutoffDate = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(); // 48 hours ago
    const cutoffDate = new Date(Date.now() - 1 * 60 * 1000).toISOString(); //for testing we will keep it 1 minutes
     // DB timestamp is stored without timezone, so JS treats it as local time.
     // converting to ISO ensures it's interpreted as UTC for accurate comparisons.
     // This is important because PostHog uses UTC for its timing calculations.

    // Query users who:
    // 1. Signed up at least 2 days ago
    // 2. Have verified email
    // 3. Are active
    // 4. Haven't received a survey email yet (if you track this)
    const eligibleUsers = await db
      .select({
        id: schema.user.id,
        email: schema.user.email,
        name: schema.user.name,
        firstName: schema.user.firstName,
        surveyStartAt: schema.user.surveyStartAt,
        surveyEmailSent: schema.user.surveyEmailSent,
      })
      .from(schema.user)
      .where(
        and(
          eq(schema.user.emailVerified, true),
          eq(schema.user.isActive, true),
          lte(schema.user.surveyStartAt, cutoffDate),
          eq(schema.user.surveyEmailSent, false),
        )
      )
      .limit(100); // Process in batches

    let successCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    // Send survey emails
    for (const user of eligibleUsers) {
      try {
        await sendSurveyEmail({
          email: user.email,
          firstName: user.firstName || undefined,
          name: user.name || undefined,
        });
        await db.update(schema.user).set({ surveyEmailSent: true }).where(eq(schema.user.id, user.id));
        console.log(`Sent survey email to ${user.email} via cron job`);

        successCount++;
      } catch (error) {
        errorCount++;
        errors.push(`Failed for ${user.email}: ${String(error)}`);
        console.error(`Failed to send survey email to ${user.email}:`, error);
        console.log(`Failed to send survey email to ${user.email} via cron job`);
      }
    }

    return NextResponse.json({
      success: true,
      processed: eligibleUsers.length,
      sent: successCount,
      errors: errorCount,
      errorDetails: errors,
    });
  } catch (error) {
    console.error("Cron job error:", error);
    return NextResponse.json(
      { error: "Internal server error", details: String(error) },
      { status: 500 }
    );
  }
}

// TODO: Activate real cron implementation after enabling Vercel Cron Jobs.
// Currently disabled to avoid errors in local/dev until Vercel is set up.

// export async function GET() {
//     return Response.json({ message: "Cron disabled temporarily" });
//   }