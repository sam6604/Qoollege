"use server";

import { sendEmail } from "@/lib/email";
import { SurveyEmail } from "@/emails/survey-email";
import { env } from "@/env";

const SURVEY_ID = "019aa278-fc85-0000-244d-3a789455cad8";

// this function is used to send the survey email to the user
export async function sendSurveyEmail({
  email,
  firstName,
  name,
}: {
  email: string;
  firstName?: string;
  name?: string;
}) {
  try {
    // Construct PostHog hosted survey URL
    // Format: https://app.posthog.com/surveys/{surveyId} or {POSTHOG_HOST}/surveys/{surveyId}
    const posthogHost = env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.posthog.com";
    const surveyUrl = `${posthogHost.replace(/\/$/, "")}/external_surveys/${SURVEY_ID}`;
    

    const userFirstname =
    firstName || name?.split(" ")[0] || email.split("@")[0]; // get the user's first name

    // send the survey email to the user
    await sendEmail({
      to: email,
      subject: "We'd love to hear your feedback!",
      template: SurveyEmail({
        userFirstname,
        surveyUrl,
      }),
    });

    console.log(`Sent survey email to: ${email}`);
    return { success: true };
  } catch (error) {
    // Log error but don't fail the login flow
    console.error("Failed to send survey email:", error);
    return { success: false, error: String(error) };
  }
}