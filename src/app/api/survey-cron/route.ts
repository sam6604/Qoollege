// import { NextRequest, NextResponse } from "next/server";
// import { db } from "@/db/db";
// import * as schema from "@/db/schema";
// import { sendSurveyEmail } from "@/lib/actions/send-survey-email";
// import { eq, and, gte, sql, isNull, or } from "drizzle-orm";
// import { env } from "@/env";

// // Optional: Add a table to track sent survey emails
// // You might want to create a migration for this:
// // CREATE TABLE survey_email_log (
// //   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
// //   user_id UUID NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
// //   sent_at TIMESTAMP NOT NULL DEFAULT NOW(),
// //   survey_id VARCHAR NOT NULL
// // );

// export async function GET(request: NextRequest) {
//   // Verify the request is from Vercel Cron (optional but recommended)
//   const authHeader = request.headers.get("authorization");
// //   if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
// //     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
// //   }

// // TODO: Add authentication once we have a cron secret

//   try {
//     // Define criteria for users who should receive the survey
//     // Example: Users who signed up 7 days ago and haven't received a survey
//     const daysAgo = 2;
//     const cutoffDate = new Date();
//     cutoffDate.setDate(cutoffDate.getDate() - daysAgo);

//     // Query users who:
//     // 1. Signed up at least 7 days ago
//     // 2. Have verified email
//     // 3. Are active
//     // 4. Haven't received a survey email yet (if you track this)
//     const eligibleUsers = await db
//       .select({
//         id: schema.user.id,
//         email: schema.user.email,
//         name: schema.user.name,
//         firstName: schema.user.firstName,
//         createdAt: schema.user.createdAt,
//       })
//       .from(schema.user)
//       .where(
//         and(
//           eq(schema.user.emailVerified, true),
//           eq(schema.user.isActive, true),
//           sql`${schema.user.createdAt} <= ${cutoffDate.toISOString()}`,
//           // Add condition to exclude users who already received survey
//           // This would require a survey_email_log table
//         )
//       )
//       .limit(100); // Process in batches

//     let successCount = 0;
//     let errorCount = 0;
//     const errors: string[] = [];

//     // Send survey emails
//     for (const user of eligibleUsers) {
//       try {
//         await sendSurveyEmail({
//           email: user.email,
//           firstName: user.firstName || undefined,
//           name: user.name || undefined,
//         });

//         // Log successful send (if you have a survey_email_log table)
//         // await db.insert(schema.surveyEmailLog).values({
//         //   userId: user.id,
//         //   surveyId: "019aa278-fc85-0000-244d-3a789455cad8",
//         // });

//         successCount++;
//       } catch (error) {
//         errorCount++;
//         errors.push(`Failed for ${user.email}: ${String(error)}`);
//         console.error(`Failed to send survey email to ${user.email}:`, error);
//       }
//     }

//     return NextResponse.json({
//       success: true,
//       processed: eligibleUsers.length,
//       sent: successCount,
//       errors: errorCount,
//       errorDetails: errors,
//     });
//   } catch (error) {
//     console.error("Cron job error:", error);
//     return NextResponse.json(
//       { error: "Internal server error", details: String(error) },
//       { status: 500 }
//     );
//   }
// }