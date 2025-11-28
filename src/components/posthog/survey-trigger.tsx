"use client";

import { useEffect, useRef } from "react";
import posthog, { DisplaySurveyType } from "posthog-js";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { sendSurveyEmail } from "@/lib/actions/send-survey-email";
import { getSurveyStartAt } from "@/lib/actions/user/get-survey-start";

const surveyId = "019a9ff1-b0c1-0000-352f-be777bf8556d";

// -------------------------------
// TEST MODE = value (ms)
// PRODUCTION = null
// -------------------------------
const TEST_DELAY_MS = null; 
// const TEST_DELAY_MS = 10000; // 10 sec test

const HOURS_DELAY = 48; // delay after surveyStartAt in hours

export default function SurveyTrigger() {
  const pathname = usePathname();
  const hasTriggeredRef = useRef(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  let unsubscribePH: (() => void) | null = null;

  useEffect(() => {
    // Skip auth & signup pages
    if (pathname === "/sign-in" || pathname === "/sign-up") return;
    if (hasTriggeredRef.current) {
      console.log("[Survey] Survey already triggered -> skipping");
      return;
    }

    const run = async () => {
      const session = await authClient.getSession();
      const user = session?.data?.user;

      if (!user?.id) {
        console.log("[Survey] No user -> skipping");
        return;
      }

      const userId = user.id;
      console.log("[Survey] Checking survey eligibility for:", userId);

      const result = await getSurveyStartAt();

      if ("error" in result || !result.surveyStartAt) {
        console.log("[Survey] surveyStartAt not found or error:", "error" in result ? result.error : null);
        return;
      }

     const surveyStartAt = result.surveyStartAt;


      // -------------------------
      // MANUAL 48-HOUR CHECK (PRODUCTION MODE)
      // -------------------------
      // COMMENTED OUT FOR TEST MODE
      // if (!TEST_DELAY_MS) {
      //   const now = new Date();
      //   const start = new Date(surveyStartAt + "Z");
      //   // DB timestamp is stored without timezone, so JS treats it as local time.
      //   // Adding "Z" or converting to ISO ensures it's interpreted as UTC for accurate comparisons.
      //   // This is important because PostHog uses UTC for its timing calculations.
      //   const hoursPassed = (now.getTime() - start.getTime()) / (1000 * 60 * 60);

      //   if (hoursPassed < HOURS_DELAY) {
      //     console.log(
      //       `[Survey] Not eligible yet. ${(HOURS_DELAY - hoursPassed).toFixed(2)} hours remaining.`
      //     );
      //     return;
      //   }
      // }


      // ================================
      // FOR TESTING PRODUCTION MODE IN MINUTES
      // ================================
      const TEST_MINUTES_DELAY = 1; // for testing 1 minutes
      const now = new Date();
      const start = new Date(surveyStartAt + "Z");
      // DB timestamp is stored without timezone, so JS treats it as local time.
      // Adding "Z" or converting to ISO ensures it's interpreted as UTC for accurate comparisons.
      // This is important because PostHog uses UTC for its timing calculations.


      const minutesPassed = (now.getTime() - start.getTime()) / (1000 * 60); // ms → minutes

      if (minutesPassed < TEST_MINUTES_DELAY) {
        console.log(
          `[Survey] Not eligible yet. ${(TEST_MINUTES_DELAY - minutesPassed).toFixed(2)} minutes remaining.`
        );
        return;
      }
      // -------------------------
      // FUNCTION TO TRIGGER SURVEY
      // -------------------------
      const triggerSurveyNow = () => {
        if (hasTriggeredRef.current) {
          console.log("[Survey] Survey already triggered -> skipping");
          return;
        }

        const isTest = TEST_DELAY_MS !== null;

        console.log("[Survey] Triggering Now", {
          userId,
          mode: isTest ? "TEST" : "PRODUCTION",
        });

        posthog.displaySurvey(surveyId, {
          displayType: DisplaySurveyType.Popover,
          ignoreConditions: false, // to bypass PostHog internal timing set it to true
          ignoreDelay: true,
          // Since we are in TEST MODE, setting "ignoreConditions: true" bypasses PostHog’s default rules:
          // 1 It ignores all display conditions you configured (like `$survey_responded`, `$survey_dismissed`, or any timing logic).  
          // 2 It also bypasses PostHog’s built-in “show only once per user” behavior.  
          // This means the survey can appear multiple times in test mode, even if the user already responded or dismissed it.

        });

        // Listen for real popup shown event
        unsubscribePH = posthog.on("eventCaptured", (event) => {
          if (
            event.event === "$survey shown" &&
            event.properties?.$survey_id === surveyId
          ) {
            console.log("[Survey] REAL POPUP SHOWN → marking complete");
            hasTriggeredRef.current = true;

            sendSurveyEmail({
              email: user.email || "",
              name: user.name,
            }).catch((err) =>
              console.error("[Survey] Email sending failed:", err)
            );
          }
        });
      };

      // -------------------------
      // TEST MODE → fixed delay
      // -------------------------
      if (TEST_DELAY_MS !== null) {
        console.log(`[Survey] TEST MODE → triggering in ${TEST_DELAY_MS}ms`);
        timerRef.current = setTimeout(triggerSurveyNow, TEST_DELAY_MS);
        console.log("For now sending survey email to the user as well till cron job is implemented");
        try {
          await sendSurveyEmail({
            email: user.email || "",
            name: user.name,
          });
          console.log("Survey email sent from SurveyTrigger");
        } catch (err) {
          console.error("Survey email FAILED:", err);
        }
        return;
      }

      // -------------------------
      // PRODUCTION → manual surveyStartAt check done
      // -------------------------
      triggerSurveyNow();
      console.log("For now sending survey email to the user as well till cron job is implemented");
      try {
        await sendSurveyEmail({
          email: user.email || "",
          name: user.name,
        });
        console.log("Survey email sent from SurveyTrigger");
      } catch (err) {
        console.error("Survey email FAILED:", err);
      }
      // set hasTriggeredRef.current to true
      hasTriggeredRef.current = true;
    };

    run();

    // -------------------------
    // CLEANUP
    // -------------------------
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (unsubscribePH) unsubscribePH();
    };
  }, [pathname]);

  return null;
}