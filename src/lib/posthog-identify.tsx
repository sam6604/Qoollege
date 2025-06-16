"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react"; // For Auth.js v5
import posthog from "posthog-js";
import { tryCatch } from "@/lib/try-catch"; // Your custom try-catch utility [^4]

export function PostHogIdentifySession() {
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      const user = session.user;
      // Ensure PostHog is loaded before calling identify
      if (typeof window !== "undefined" && posthog) {
        // Use tryCatch for the identify call as per your workspace instructions
        tryCatch(
          Promise.resolve(
            posthog.identify(user.sub, {
              email: user.email,
              name: user.firstName + " " + user.lastName,
              // Add any other user properties you want to capture here
            })
          )
        ).then(({ error }) => {
          if (error) {
            console.error("Failed to identify user with PostHog:", error);
          } else {
            console.log("User identified with PostHog:", user.id || user.email);
          }
        });
      }
    }
  }, [session, status]);

  return null; // This component doesn't render any UI
}
