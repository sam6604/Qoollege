import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { sendSurveyEmail } from "@/lib/actions/send-survey-email";
import { eq, and, sql } from "drizzle-orm";
import { metadataType } from "@/types/user";

export async function GET(request: NextRequest) {
  // Verify the request is from Vercel Cron (TODO: enable real auth later)
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Fetch eligible users
    // Criteria:
    // 1. Email verified
    // 2. User active
    // 3. Has a pending survey (mailSent=false) with surveyId and firstSurveySentAt
    const eligibleUsers = await db
      .select({
        id: schema.user.id,
        email: schema.user.email,
        name: schema.user.name,
        firstName: schema.user.firstName,
        metadata: schema.user.metadata,
      })
      .from(schema.user)
      .where(
        and(
          eq(schema.user.emailVerified, true),
          eq(schema.user.isActive, true),
          // Use EXISTS to find pending survey dynamically
          sql`
          EXISTS (
            SELECT 1 
            FROM jsonb_array_elements(${schema.user.metadata}->'surveys') elem 
            WHERE (elem->>'surveyId') IS NOT NULL 
              AND (elem->>'surveyId') <> '' 
              AND (elem->>'firstSurveySentAt') IS NOT NULL 
              AND (elem->>'mailSent')::boolean = false
          )
        `
        )
      )
      .limit(100); // batch processing limit

    let successCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    // Parallel processing using Promise.allSettled
    await Promise.allSettled(
      eligibleUsers.map(async (user) => {
        try {
          const metadata = user.metadata as metadataType;

          // Find pending survey dynamically
          const pendingSurvey = metadata.surveys.find(s => s.mailSent === false);
          if (!pendingSurvey) {
            console.log(`No pending survey for user ${user.email}, skipping`);
            return;
          }

          // Check if the survey delay has passed
          const firstSurveySentAt = pendingSurvey.firstSurveySentAt
            ? new Date(pendingSurvey.firstSurveySentAt)
            : null;
          const now = new Date();

          // const delay = 2 * 60 * 1000; // 2 minutes in milliseconds
          const delay = 48 * 60 * 60 * 1000; // 48 hours in milliseconds

          if (!firstSurveySentAt || now.getTime() < firstSurveySentAt.getTime() + delay) {
            // Not eligible yet
            return;
          }

          console.log(`User eligible to receive survey email: ${user.email}`);

          // Send survey email
          await sendSurveyEmail({
            email: user.email,
            firstName: user.firstName || undefined,
            name: user.name || undefined,
          });

          // Update only the pending survey using surveyId
          const updatedSurveys = metadata.surveys.map((s) =>
            s.surveyId === pendingSurvey.surveyId
              ? { ...s, mailSent: true } // mark the pending survey as sent
              : s
          );

          // Update user metadata in DB
          await db
            .update(schema.user)
            .set({ metadata: { surveys: updatedSurveys } })
            .where(eq(schema.user.id, user.id));

          console.log(`Survey email sent to ${user.email}`);
          successCount++;
        } catch (err) {
          errorCount++;
          errors.push(`Failed for ${user.email}: ${String(err)}`);
          console.error(`Failed to send survey email to ${user.email}:`, err);
        }
      })
    );

    return NextResponse.json({
      success: true,
      processed: eligibleUsers.length,
      sent: successCount,
      errors: errorCount,
      errorDetails: errors,
    });
  } catch (err) {
    console.error("Cron job error:", err);
    return NextResponse.json(
      { error: "Internal server error", details: String(err) },
      { status: 500 }
    );
  }
}