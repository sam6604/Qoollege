"use client";

import { useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { tryCatch } from "@/lib/try-catch";
import { authClient } from "@/lib/auth-client";

export function PostHogIdentifySession() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const hasIdentifiedRef = useRef(false);

  useEffect(() => {
    const identifyUser = async () => {
      // Prevent multiple identifications
      if (hasIdentifiedRef.current) return;

      // Check if PostHog is loaded
      if (typeof window === "undefined" || !posthog) return;

      // Get session
      const session = await authClient.getSession();
      if (!session?.data?.user) return;

      const user = session.data.user;

      // Identify user with PostHog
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
        console.error("Failed to identify user with PostHog:", error);
      } else {
        hasIdentifiedRef.current = true;
      }
    };

    // Check for isNewUser query parameter
    const isNewUser = searchParams.get("isNewUser") === "true";

    if (isNewUser) {
      // Identify new user and clean up query parameter
      identifyUser().then(() => {
        // Clean up query parameter after identifying
        const url = new URL(window.location.href);
        url.searchParams.delete("isNewUser");
        router.replace(url.pathname + url.search, { scroll: false });
      });
    }
    // Note: We don't identify on every page load for existing users
    // Identification happens in the login form after successful login
    // This component only handles the isNewUser case for signups/OAuth
  }, [searchParams, router]);

  return null; // This component doesn't render any UI
}
