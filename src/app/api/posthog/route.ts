import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { metadataType } from "@/types/user";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    console.log("[PostHog Webhook] Request received");

    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.POSTHOG_WEBHOOK_SECRET}`) {
      console.log("[PostHog Webhook] Unauthorized:", authHeader);
      return NextResponse.json({ status: "unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    // console.log("Full payload:", body);
    // console.log("Body:", body);

    const eventName = body.event.event;
    // const distinctId = body.distinct_id;
    const props = body.event.properties;

    console.log("Event:", eventName);
    // console.log("Distinct ID:", distinctId);
    // console.log("Properties:", props);

    // validate the properties
    if (!props.$user_id || typeof props.$user_id !== "string") {
      return NextResponse.json({ error: "Invalid user_id" }, { status: 400 });
    }
    
    if (!props.$survey_id || typeof props.$survey_id !== "string") {
      return NextResponse.json({ error: "Invalid survey_id" }, { status: 400 });
    }
    
    if (!props.$sent_at || isNaN(Date.parse(props.$sent_at))) {
      return NextResponse.json({ error: "Invalid sent_at timestamp" }, { status: 400 });
    }

    // Check if user exists
    const user = await db.query.user.findFirst({
      where: eq(schema.user.id, props.$user_id)
    });

    if (!user) {
      console.warn("[PostHog Webhook] User not found:", props.$user_id);
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    
    // Adjust for exact event string PostHog sends
    if (eventName === "survey sent") {
      console.log("Survey sent at:", props.$sent_at);
      console.log("User ID:", props.$user_id);

      // Merge surveys instead of overwriting
      const existingSurveys = (user.metadata as metadataType)?.surveys ?? [];
      const surveyExists = existingSurveys.find(s => s.surveyId === props.$survey_id);

      if (!surveyExists) {
        existingSurveys.push({
          surveyId: props.$survey_id,
          mailSent: false,
          firstSurveySentAt: props.$sent_at,
        });
      }

      const firstSurvey = (user.metadata as metadataType)?.surveys?.find(s => s.surveyId === props.$survey_id);
      if (firstSurvey) {
        console.log("First survey:", firstSurvey.surveyId);
      } else {
        console.log("No surveys yet for this user");
      }

      await db.update(schema.user)
        .set({ metadata: { surveys: existingSurveys } })
        .where(eq(schema.user.id, props.$user_id));
    }

    

    if (eventName === "survey completed") {
      console.log("Survey completed:", props.$survey_response);
    }

    console.log("[PostHog Webhook] Response sent:", { status: "ok" });
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    console.error("[PostHog Webhook] Error:", err);
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
