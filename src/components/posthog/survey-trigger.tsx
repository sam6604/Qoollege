// // this component is used to trigger the survey email and show the survey popup
// "use client";

// import { useEffect, useRef } from "react";
// import posthog, { DisplaySurveyType } from "posthog-js";
// import { usePathname } from "next/navigation";
// import { authClient } from "@/lib/auth-client";
// import { sendSurveyEmail } from "@/lib/actions/send-survey-email";

// // this is the key for the survey seen in the localStorage
// const SURVEY_SEEN_KEY = "posthog_survey_seen_019a9ff1-b0c1-0000-352f-be777bf8556d";

// export default function SurveyTrigger() {
//   const pathname = usePathname();
//   const surveyId = "019a9ff1-b0c1-0000-352f-be777bf8556d";
//   const hasTriggeredRef = useRef(false);
//   const timerRef = useRef<NodeJS.Timeout | null>(null);

//   useEffect(() => {
//     if (pathname !== "/universities") {
//       return;
//     }

//     // Prevent multiple triggers in the same session
//     if (hasTriggeredRef.current) {
//       return;
//     }

//     // Check if user has already seen this survey
//     const checkAndTrigger = async () => {
//       try {
//         // Get current user session
//         const session = await authClient.getSession();
//         const userId = session?.data?.user?.id;

//         if (!userId) {
//           return; // Don't show survey if user is not logged in
//         }

//         // Check localStorage to see if this user has already seen the survey
//         const surveySeenData = localStorage.getItem(SURVEY_SEEN_KEY);
//         if (surveySeenData) {
//           const parsed = JSON.parse(surveySeenData);
//           // If the same user has seen it, don't show again
//           if (parsed.userId === userId) {
//             return;
//           }
//         }

//         // Wait for PostHog surveys to be fully loaded
//         posthog.onSurveysLoaded(() => {
//           // Check if PostHog has already recorded this survey as seen/completed
//           // PostHog stores survey responses, so we can check if user has responded
//           // const hasResponded = posthog.getFeatureFlag?.('survey_' + surveyId) || false;
          
//           // Set timer for delayed display
//           // timerRef.current = setTimeout(() => {
//           //   if (!hasTriggeredRef.current) {
//           //     posthog.displaySurvey(surveyId, {
//           //       displayType: DisplaySurveyType.Popover,
//           //       ignoreConditions: true,
//           //       ignoreDelay: false,
//           //     });
              
//           //     // Mark survey as seen for this user
//           //     localStorage.setItem(SURVEY_SEEN_KEY, JSON.stringify({
//           //       userId: userId,
//           //       seenAt: new Date().toISOString(),
//           //     }));

//           //     // 👉 2. Open hosted survey (easy embed)
//           //     const hostedSurveyId = "019aa278-fc85-0000-244d-3a789455cad8"; // hosted survey ID
//           //     window.open(`https://us.posthog.com/external_surveys/${hostedSurveyId}`, "_blank");

//           //     // Mark as seen
//           //     localStorage.setItem(SURVEY_SEEN_KEY, JSON.stringify({
//           //       userId,
//           //       seenAt: new Date().toISOString(),
//           //     }));
              
//           //     hasTriggeredRef.current = true;
//           //   }
//           // }, 4 * 1000); // 10 seconds


//           // TEMPORARY
//           timerRef.current = setTimeout(async () => {
//             if (!hasTriggeredRef.current) {
//               // Popover
//               posthog.displaySurvey(surveyId, {
//                 displayType: DisplaySurveyType.Popover,
//                 ignoreConditions: true,
//                 ignoreDelay: false,
//               });
          
//               // Mark as seen
//               localStorage.setItem(SURVEY_SEEN_KEY, JSON.stringify({
//                 userId,
//                 seenAt: new Date().toISOString(),
//               }));
          
//               // 👉 Trigger hosted survey email (same logic as login)
//               try {
//                 await sendSurveyEmail({
//                   email: session?.data?.user?.email || "",
//                   name: session?.data?.user?.name,
//                 });
//                 console.log("Hosted survey email sent from SurveyTrigger");
//               } catch (err) {
//                 console.error("Hosted survey email FAILED:", err);
//               }
          
//               hasTriggeredRef.current = true;
//             }
//           }, 20000);
          
//         });
//       } catch (error) {
//         console.error("Error checking survey status:", error);
//       }
//     };

//     checkAndTrigger();

//     // Cleanup function
//     return () => {
//       if (timerRef.current) {
//         clearTimeout(timerRef.current);
//       }
//     };
//   }, [pathname]);

//   return null;
// }

"use client";

import { useEffect, useRef } from "react";
import posthog, { DisplaySurveyType } from "posthog-js";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { sendSurveyEmail } from "@/lib/actions/send-survey-email";

const SURVEY_SEEN_KEY = "posthog_survey_seen_019a9ff1-b0c1-0000-352f-be777bf8556d";
const LOGIN_AT_KEY = "user_login_at"; // Stores { userId, loginAt } as JSON

// 🧪 TEST MODE: set delay here (null = production mode)
const TEST_DELAY_MS = 10000; // 10 seconds for testing
// const TEST_DELAY_MS = null; // uncomment for production

export default function SurveyTrigger() {
  const pathname = usePathname();
  const surveyId = "019a9ff1-b0c1-0000-352f-be777bf8556d";
  const hasTriggeredRef = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (pathname !== "/universities") return;
    if (hasTriggeredRef.current) return;

    const checkAndTrigger = async () => {
      try {
        const session = await authClient.getSession();
        const userId = session?.data?.user?.id;
        
        if (!userId) {
          console.log(" [Survey] No user session, skipping survey trigger");
          return;
        }

        console.log(" [Survey] Checking eligibility for user:", userId);

        // ----------------------------------------
        //  CHECK IF SURVEY ALREADY SEEN BY USER
        // ----------------------------------------
        const surveySeen = localStorage.getItem(SURVEY_SEEN_KEY);
        if (surveySeen) {
          try {
            const parsed = JSON.parse(surveySeen);
            if (parsed.userId === userId) {
              console.log(" [Survey] Survey already completed by user:", userId);
              return;
            } else {
              console.log(" [Survey] Survey seen by different user, continuing check");
            }
          } catch (e) {
            console.warn(" [Survey] Invalid survey seen data, continuing:", e);
          }
        }
        
        // ----------------------------------------
        //  CHECK USER-SPECIFIC LOGIN TIMESTAMP
        // ----------------------------------------
        const loginDataStr = localStorage.getItem(LOGIN_AT_KEY);
        console.log(" [Survey] Login data string:", loginDataStr);
        if (!loginDataStr) {
          console.log(" [Survey] No login timestamp found, user not eligible yet");
          return; // Timestamp should be set during login via PostHogIdentifySession
        }

        let loginAt: string | null = null;
        try {
          const loginData = JSON.parse(loginDataStr);
          // Verify this timestamp belongs to the current user
          if (loginData.userId === userId) {
            loginAt = loginData.loginAt;
            console.log(" [Survey] Found login timestamp for user:", {
              userId,
              loginAt,
            });
          } else {
            console.log(" [Survey] Login timestamp exists for different user:", {
              currentUserId: userId,
              timestampUserId: loginData.userId,
            });
            localStorage.removeItem(LOGIN_AT_KEY);  // remove the login timestamp when user switches accounts
            
            return; // Not eligible - timestamp belongs to different user
          }
        } catch (e) {
          console.error(" [Survey] Failed to parse login timestamp:", e);
          return; // Invalid data, not eligible
        }

        if (!loginAt) {
          console.log(" [Survey] No valid login timestamp for current user");
          return;
        }

        const hoursSinceLogin =
          (Date.now() - new Date(loginAt).getTime()) / (1000 * 60 * 60);

        console.log(" [Survey] Hours since login:", hoursSinceLogin.toFixed(2));

        // ----------------------------------------
        // SHOW SURVEY + SEND EMAIL (helper function)
        // ----------------------------------------
        const showSurvey = async () => {
          if (hasTriggeredRef.current) return;

          // Ensure PostHog is available
          if (typeof window === "undefined" || !posthog) {
            console.warn(" [Survey] PostHog not available");
            return;
          }

          // Wait for surveys to load if not already loaded
          const triggerSurvey = () => {
            if (hasTriggeredRef.current) {
              console.log(" [Survey] Already triggered, skipping");
              return;
            }

            console.log(" [Survey] Displaying survey popover for user:", userId);
            posthog.displaySurvey(surveyId, {
              displayType: DisplaySurveyType.Popover,
              ignoreConditions: true,
              ignoreDelay: true,
            });

            // Mark survey as seen for this user
            localStorage.setItem(
              SURVEY_SEEN_KEY,
              JSON.stringify({
                userId,
                seenAt: new Date().toISOString(),
              })
            );
            console.log(" [Survey] Survey marked as seen for user:", userId);

            // Send email (fire and forget)
            sendSurveyEmail({
              email: session?.data?.user?.email || "",
              name: session?.data?.user?.name,
            })
              .then(() => console.log(" [Survey] Survey email sent"))
              .catch((err) => console.error(" [Survey] Email failed:", err));

            hasTriggeredRef.current = true;
          };

          // Check if surveys are already loaded
          if (posthog.__loaded && typeof posthog.getSurveys === "function") {
            triggerSurvey();
          } else {
            posthog.onSurveysLoaded(triggerSurvey);
          }
        };

        // ----------------------------------------
        //  TEST MODE (always uses TEST_DELAY_MS)
        // ----------------------------------------
        if (TEST_DELAY_MS) {
          console.log(" [Survey] TEST MODE — Will trigger in", TEST_DELAY_MS, "ms");
          timeoutRef.current = setTimeout(() => {
            showSurvey();
          }, TEST_DELAY_MS);
          return;
        }

        // ----------------------------------------
        //  PRODUCTION MODE (must wait 48 hours)
        // ----------------------------------------
        if (hoursSinceLogin < 48) {
          console.log(
            "⏳ [Survey] Not eligible yet — only",
            hoursSinceLogin.toFixed(2),
            "hours passed (need 48 hours)"
          );
          return;
        }

        // ----------------------------------------
        //  PRODUCTION: SHOW SURVEY
        // ----------------------------------------
        console.log("✅ [Survey] User eligible, showing survey");
        showSurvey();
      } catch (err) {
        console.error(" [Survey] SurveyTrigger error:", err);
      }
    };

    checkAndTrigger();

    // Cleanup function
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [pathname]);

  return null;
}


// "use client";

// import { useEffect, useRef } from "react";
// import posthog, { DisplaySurveyType } from "posthog-js";
// import { usePathname } from "next/navigation";
// import { authClient } from "@/lib/auth-client";
// import { sendSurveyEmail } from "@/lib/actions/send-survey-email";

// // Store per-user survey state
// const SURVEY_SEEN_KEY = "posthog_survey_seen_019a9ff1-b0c1-0000-352f-be777bf8556d";
// const LOGIN_TIMESTAMP_KEY = "login_timestamp"; // stored during login

// export default function SurveyTrigger() {
//   const pathname = usePathname();
//   const hasTriggeredRef = useRef(false);
//   const surveyId = "019a9ff1-b0c1-0000-352f-be777bf8556d"; // Popover Survey ID

//   useEffect(() => {
//     // Don't show on login/signup pages
//     if (pathname === "/login" || pathname === "/signup") return;

//     // Only trigger on this page
//     if (pathname !== "/universities") return;

//     // Prevent double triggering
//     if (hasTriggeredRef.current) return;

//     const checkAndTrigger = async () => {
//       const session = await authClient.getSession();
//       const user = session?.data?.user;
//       const userId = user?.id;

//       if (!userId) return;

//       // If already seen, stop
//       const seenData = localStorage.getItem(SURVEY_SEEN_KEY);
//       if (seenData) {
//         const parsed = JSON.parse(seenData);
//         if (parsed.userId === userId) return;
//       }

//       // Get login time
//       const loginTimestamp = parseInt(localStorage.getItem(LOGIN_TIMESTAMP_KEY) || "0");
//       if (!loginTimestamp) return;

//       // Check if 2 days have passed
//       const now = Date.now();
//       const twoDays = 2 * 24 * 60 * 60 * 1000;

//       if (now - loginTimestamp < twoDays) {
//         return; // Not yet eligible
//       }

//       // Wait for PostHog survey engine to load
//       posthog.onSurveysLoaded(async () => {
//         if (hasTriggeredRef.current) return;

//         // Show Popover survey
//         posthog.displaySurvey(surveyId, {
//           displayType: DisplaySurveyType.Popover,
//           ignoreConditions: true, // we control logic manually
//           ignoreDelay: true,
//         });

//         // Send hosted survey email (temporary till vercel cron is setup)
//         try {
//           await sendSurveyEmail({
//             email: user.email,
//             name: user.name,
//           });
//           console.log("Hosted survey email sent");
//         } catch (err) {
//           console.error("Email error:", err);
//         }

//         // Mark as seen
//         localStorage.setItem(
//           SURVEY_SEEN_KEY,
//           JSON.stringify({
//             userId,
//             seenAt: new Date().toISOString(),
//           })
//         );

//         hasTriggeredRef.current = true;
//       });
//     };

//     checkAndTrigger();
//   }, [pathname]);

//   return null;
// }

// "use client";

// import { useEffect, useRef } from "react";
// import posthog, { DisplaySurveyType } from "posthog-js";
// import { usePathname } from "next/navigation";
// import { authClient } from "@/lib/auth-client";
// import { sendSurveyEmail } from "@/lib/actions/send-survey-email";

// const SURVEY_SEEN_KEY = "posthog_survey_seen_019a9ff1-b0c1-0000-352f-be777bf8556d";
// const LOGIN_TIMESTAMP_KEY = "login_timestamp";

// export default function SurveyTrigger() {
//   const pathname = usePathname();
//   const hasTriggeredRef = useRef(false);
//   const surveyId = "019a9ff1-b0c1-0000-352f-be777bf8556d";
//   const isMountedRef = useRef(true);

//   useEffect(() => {
//     // Don't show on login/signup pages
//     if (pathname === "/login" || pathname === "/signup") return;

//     // Only trigger on this page
//     if (pathname !== "/universities") return;

//     // Prevent double triggering
//     if (hasTriggeredRef.current) return;

//     const checkAndTrigger = async () => {
//       const session = await authClient.getSession();
//       const user = session?.data?.user;
//       const userId = user?.id;

//       if (!userId) return;

//       // If already seen, stop
//       const seenData = localStorage.getItem(SURVEY_SEEN_KEY);
//       if (seenData) {
//         try {
//           const parsed = JSON.parse(seenData);
//           if (parsed.userId === userId) return;
//         } catch (e) {
//           // Invalid data, continue
//         }
//       }

//       // Get login time
//       const loginTimestamp = parseInt(localStorage.getItem(LOGIN_TIMESTAMP_KEY) || "0");
//       if (!loginTimestamp) {
//         return;
//       }

//       // Check if 2 days have passed
//       // const now = Date.now();
//       // const twoDays = 2 * 24 * 60 * 60 * 1000;

//       // if (now - loginTimestamp < twoDays) {
//       //   return; // Not yet eligible
//       // }

//       // TEST MODE: Trigger after 10 seconds
//       const now = Date.now();
//       const testDelay = 10 * 1000; // 10 seconds

//       if (now - loginTimestamp < testDelay) {
//         return; // Not yet eligible (for testing)
//       }

//       // Check if PostHog is available and initialized
//       if (typeof window === "undefined" || !posthog || !posthog.__loaded) return;

//       const triggerSurvey = async () => {
//         // Check if component is still mounted and on correct page
//         if (!isMountedRef.current) return;
//         if (hasTriggeredRef.current) return;
        
//         // Use current pathname, not closure value
//         if (window.location.pathname !== "/universities") return;

//         // Verify user is still logged in and get fresh session
//         const currentSession = await authClient.getSession();
//         const currentUser = currentSession?.data?.user;
//         if (!currentUser || currentUser.id !== userId) {
//           return;
//         }

//         // Show Popover survey
//         posthog.displaySurvey(surveyId, {
//           displayType: DisplaySurveyType.Popover,
//           ignoreConditions: true,
//           ignoreDelay: true,
//         });

//         // Send hosted survey email using fresh user data
//         try {
//           await sendSurveyEmail({
//             email: currentUser.email,
//             name: currentUser.name,
//           });
//           console.log("Hosted survey email sent");
//         } catch (err) {
//           console.error("Email error:", err);
//         }

//         // Mark as seen
//         localStorage.setItem(
//           SURVEY_SEEN_KEY,
//           JSON.stringify({
//             userId,
//             seenAt: new Date().toISOString(),
//           })
//         );

//         hasTriggeredRef.current = true;
//       };

//       // onSurveysLoaded fires immediately if surveys are already loaded
//       posthog.onSurveysLoaded(triggerSurvey);
//     };

//     checkAndTrigger();

//     // Cleanup function
//     return () => {
//       isMountedRef.current = false;
//     };
//   }, [pathname]);

//   return null;
// }
