// this code is used to identify the user with posthog
// which helps us to track specific user actions and events
"use client";

import { useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { tryCatch } from "@/lib/try-catch";
import { authClient } from "@/lib/auth-client";

const POSTHOG_IDENTIFIED_KEY = "posthog_identified_user_id";
const LOGIN_AT_KEY = "user_login_at"; // Stores { userId, loginAt } as JSON

// export function PostHogIdentifySession() {
//   const searchParams = useSearchParams();
//   const router = useRouter();
//   const hasIdentifiedRef = useRef(false);

//   useEffect(() => {
//     const identifyUser = async (force = false) => {
//       // Prevent multiple identifications in the same render cycle
//       if (hasIdentifiedRef.current && !force) return;

//       // Check if PostHog is loaded
//       if (typeof window === "undefined" || !posthog) return;

//       // Get session and store login timestamp
//       const session = await authClient.getSession();
//       if (!session?.data?.user) return;

//       const user = session.data.user;

//       // Check if we've already identified this user
//       // This prevents calling identify on every page navigation
//       const lastIdentifiedUserId = localStorage.getItem(POSTHOG_IDENTIFIED_KEY);
      
//       // If a different user is logged in, clear the stored ID
//       if (lastIdentifiedUserId && lastIdentifiedUserId !== user.id) {
//         localStorage.removeItem(POSTHOG_IDENTIFIED_KEY);
//       }
      
//       // Skip identification if we've already identified this user (unless forced)
//       if (!force && lastIdentifiedUserId === user.id) {
//         hasIdentifiedRef.current = true;
//         return;
//       }

//       // Identify user with PostHog
//       const { error } = await tryCatch(
//         Promise.resolve(
//           posthog.identify(user.id, {
//             email: user.email,
//             name: user.name || undefined,
//             firstName: (user as any).firstName || undefined,
//             lastName: (user as any).lastName || undefined,
//           })
//         )
//       );

//       if (error) {
//         console.error("Failed to identify user with PostHog:", error);
//       } else {
//         // Store the user ID in localStorage to track that we've identified them
//         localStorage.setItem(POSTHOG_IDENTIFIED_KEY, user.id);
//         hasIdentifiedRef.current = true;
//       }
//     };

//     // Check for isNewUser query parameter
//     const isNewUser = searchParams.get("isNewUser") === "true";

//     if (isNewUser) {
//       // Force identify new user (even if already identified) and clean up query parameter
//       identifyUser(true).then(() => {
//         // Clean up query parameter after identifying
//         const url = new URL(window.location.href);
//         url.searchParams.delete("isNewUser");
//         router.replace(url.pathname + url.search, { scroll: false });
//       });
//     } else {
//       // For existing logged-in users, identify them once per browser session
//       // This handles the case when a user opens their browser with an active session
//       identifyUser(false);
//     }
//   }, [searchParams, router]);

//   return null; // This component doesn't render any UI
// }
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
      
      // If a different user is logged in, clear the stored ID and login timestamp
      if (lastIdentifiedUserId && lastIdentifiedUserId !== user.id) {
        console.log(" [PostHog] User switch detected:", {
          previousUserId: lastIdentifiedUserId,
          newUserId: user.id,
        });
        localStorage.removeItem(POSTHOG_IDENTIFIED_KEY);
        localStorage.removeItem(LOGIN_AT_KEY); // Clear previous user's login timestamp
      }
      
      // Check if this is a new login (user changed or timestamp doesn't exist)
      const existingLoginData = localStorage.getItem(LOGIN_AT_KEY);
      let isNewLogin = false;
      
      if (existingLoginData) {
        try {
          const parsed = JSON.parse(existingLoginData);
          // If timestamp exists but for different user, or doesn't exist, it's a new login
          isNewLogin = parsed.userId !== user.id;
        } catch (e) {
          // Invalid data, treat as new login
          isNewLogin = true;
        }
      } else {
        // No timestamp exists, this is a new login
        isNewLogin = true;
      }
      
      if (!force && lastIdentifiedUserId === user.id) {
        console.log(" [PostHog] User already identified:", user.id);
      
        // CRITICAL FIX: ensure login timestamp exists
        const existing = localStorage.getItem(LOGIN_AT_KEY);
        if (!existing) {
          const loginAt = new Date().toISOString();
          localStorage.setItem(
            LOGIN_AT_KEY,
            JSON.stringify({
              userId: user.id,
              loginAt,
            })
          );
          console.log(" [PostHog] Timestamp restored for previously-identified user:", {
            userId: user.id,
            loginAt,
          });
        }
      
        hasIdentifiedRef.current = true;
        return;
      }
      

      // Identify user with PostHog
      const { error } = await tryCatch(
        Promise.resolve(
          posthog.identify(user.id, {
            email: user.email,
            name: user.name || undefined,
            firstName: (user as any).firstName || undefined,
            lastName: (user as any).lastName || undefined,
            lastLoginAt: new Date().toISOString(),
          })
        )
      );

      if (error) {
        console.error("[PostHog] Failed to identify user:", error);
      } else {
        console.log(" [PostHog] User identified:", {
          userId: user.id,
          email: user.email,
          isNewLogin,
        });
        
        // Store the user ID in localStorage to track that we've identified them
        localStorage.setItem(POSTHOG_IDENTIFIED_KEY, user.id);
        
        // Set user-specific login timestamp if this is a new login
        if (isNewLogin) {
          const loginAt = new Date().toISOString();
          localStorage.setItem(
            LOGIN_AT_KEY,
            JSON.stringify({
              userId: user.id,
              loginAt,
            })
          );
          console.log("📅 [PostHog] Login timestamp set:", {
            userId: user.id,
            loginAt,
          });
        } else {
          console.log("⏭️ [PostHog] Skipping timestamp (not a new login)");
        }
        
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
