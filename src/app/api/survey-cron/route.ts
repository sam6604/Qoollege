import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { sendSurveyEmail } from "@/lib/actions/send-survey-email";
import { eq, and, gte, sql, isNull, or, lte } from "drizzle-orm";
import { env } from "@/env";
import { metadataType } from "@/types/user";


export async function GET(request: NextRequest) {
  // Verify the request is from Vercel Cron
  const authHeader = request.headers.get("authorization");
//   if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//   }

// TODO: Add authentication once we have a cron secret

  try {
    // Define criteria for users who should receive the survey
    //  delay for 48 hours from firstSurveySentAt timestamp     
    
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
        metadata: schema.user.metadata,
      })
      .from(schema.user)
      .where(
        and(
          eq(schema.user.emailVerified, true),
          eq(schema.user.isActive, true),
          // json cannot be directly accessed with Drizzle, so we need to use SQL to access the first survey's mailSent field
          sql`(${schema.user.metadata}->'surveys'->0->>'mailSent')::boolean = false`,
        )
      )
      .limit(100); // Process in batches

    let successCount = 0;
    let errorCount = 0;
    const errors: string[] = [];
 
    // Send survey emails
    for (const user of eligibleUsers) {
      // try {
      //   await sendSurveyEmail({
      //     email: user.email,
      //     firstName: user.firstName || undefined,
      //     name: user.name || undefined,
      //   });
      //   await db.update(schema.user).set({ metadata: { surveys: [{ mailSent: true }] } }).where(eq(schema.user.id, user.id));
      //   console.log(`Sent survey email to ${user.email} via cron job`);

      //   successCount++;
      // } 
      const metadata = user.metadata as metadataType;

      try {
        const firstSurvey = metadata.surveys[0];
        const firstSurveySentAt = firstSurvey?.firstSurveySentAt
          ? new Date(firstSurvey.firstSurveySentAt)
          : null;
        console.log("First survey sent at timestamp:", firstSurveySentAt);
        const now = new Date();
        console.log("Current timestamp:", now);
        // const delay = 48 * 60 * 60 * 1000; // 48 hours in milliseconds
        // FOR TESTING WE WILL USE 2 MINUTE INSTEAD OF 48 HOURS
        const delay = 2 * 60 * 1000; // 2 minutes in milliseconds
      
        // Skip if 48 hours haven't passed since the first popover survey
        // Only send if firstSurveySentAt exists AND 48 hours have passed
        if (!firstSurveySentAt || now.getTime() < firstSurveySentAt.getTime() + delay) {
          continue; // user not eligible yet
        }
        console.log("User is eligible to send survey email");
      
        // Send the survey email
        await sendSurveyEmail({
          email: user.email,
          firstName: user.firstName || undefined,
          name: user.name || undefined,
        });
      
        // Update metadata for this survey
        const updatedSurveys = [
          {
            ...firstSurvey,
            mailSent: true,
            // Keep existing firstSurveySentAt if present
            firstSurveySentAt: firstSurvey.firstSurveySentAt,
          }
        ];
      
        await db
          .update(schema.user)
          .set({ metadata: { surveys: updatedSurveys } })
          .where(eq(schema.user.id, user.id));
      
        console.log(`Sent survey email to ${user.email} via cron job`);
        successCount++;
      } catch (error) {
        errorCount++;
        errors.push(`Failed for ${user.email}: ${String(error)}`);
        console.error(`Failed to send survey email to ${user.email}:`, error);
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