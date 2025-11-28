// which helps us to track specific user actions and events
"use client";

import { useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { tryCatch } from "@/lib/try-catch";
import { authClient } from "@/lib/auth-client";
import { initializeSurveyStart } from "@/lib/actions/user/initialize-survey-start";

const POSTHOG_IDENTIFIED_KEY = "posthog_identified_user_id";

export function PostHogIdentifySession() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const hasIdentifiedRef = useRef(false);

  useEffect(() => {
    const identifyUser = async (force = false) => {
      // Prevent multiple identifications in the same render cycle
      if (hasIdentifiedRef.current && !force) return;

      // Check if PostHog is loaded
      if (typeof window === "undefined" || !posthog) return;

      // Get session
      const session = await authClient.getSession();
      if (!session?.data?.user) return;

      const user = session.data.user;

      // Check if we've already identified this user
      // This prevents calling identify on every page navigation
      const lastIdentifiedUserId = localStorage.getItem(POSTHOG_IDENTIFIED_KEY);
      
      // If a different user is logged in, clear the stored ID
      if (lastIdentifiedUserId && lastIdentifiedUserId !== user.id) {
        console.log(" [PostHog] User switch detected:", {
          previousUserId: lastIdentifiedUserId,
          newUserId: user.id,
        });
        posthog.reset();
        localStorage.removeItem(POSTHOG_IDENTIFIED_KEY);
      }

      // // Skip identification if we've already identified this user (unless forced)
      // if (!force && lastIdentifiedUserId === user.id) {
      //   hasIdentifiedRef.current = true;
      //   return;
      // }
      // Initialize surveyStartAt if null (immutable - only set once)
      console.log("[PostHog] Initializing surveyStartAt for user if its null:", user.id);
      const surveyResult = await initializeSurveyStart();
      const surveyStartAt = surveyResult.surveyStartAt || undefined;
      
      if ("error" in surveyResult && surveyResult.error) {
        console.warn("[PostHog] Failed to initialize surveyStartAt:", {
          userId: user.id,
          error: surveyResult.error,
        });
      } else if (surveyResult.surveyStartAt) {
        console.log("[PostHog] surveyStartAt initialized/retrieved:", {
          userId: user.id,
          surveyStartAt: surveyResult.surveyStartAt,
        });
      } else {
        console.warn("[PostHog] surveyStartAt is null after initialization attempt:", {
          userId: user.id,
        });
      }
      const { error } = await tryCatch(
        Promise.resolve(
          posthog.identify(user.id, {
            email: user.email,
            name: user.name || undefined,
            firstName: (user as any).firstName || undefined,
            lastName: (user as any).lastName || undefined,
          })
        )
      );

      if (error) {
        console.error("[PostHog] Failed to identify user:", error);
      } else {
        console.log(" [PostHog] User identified/updated:", {
          userId: user.id,
          email: user.email,
          surveyStartAt: surveyStartAt,
        });
        
        // Store the user ID in localStorage to track that we've identified them
        localStorage.setItem(POSTHOG_IDENTIFIED_KEY, user.id);
        hasIdentifiedRef.current = true;
      }
    };

    // Check for isNewUser query parameter
    const isNewUser = searchParams.get("isNewUser") === "true";

    if (isNewUser) {
      // Force identify new user (even if already identified) and clean up query parameter
      identifyUser(true).then(() => {
        // Clean up query parameter after identifying
        const url = new URL(window.location.href);
        url.searchParams.delete("isNewUser");
        router.replace(url.pathname + url.search, { scroll: false });
      });
    } else {
      // For existing logged-in users, identify them once per browser session
      // This handles the case when a user opens their browser with an active session
      identifyUser(false);
    }
  }, [searchParams, router]);

  return null; // This component doesn't render any UI
}
