"use client";

import { useState, Suspense, useEffect } from "react";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
import { HeroSlider } from "@/components/dashboard/hero-slider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertCircle,
  Clock,
  CheckCircle,
  RefreshCw,
  BookOpen,
  GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import type { RecommendationResponse } from "@/types/recommendation";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import animation from "../../../public/lottie/processing.json";
import { motion, AnimatePresence } from "framer-motion";
import { UpgradePopup } from "@/components/ui/upgrade-popup";

// Dynamically import Lottie to avoid SSR issues
const Lottie = dynamic(() => import("lottie-react"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-blue-100 rounded-lg animate-pulse" />
  ),
});

// Processing screen component with rotating text
function ProcessingScreen({
  hasExistingRecommendations,
}: {
  hasExistingRecommendations: boolean;
}) {
  const [currentTextIndex, setCurrentTextIndex] = useState(0);

  const processingTexts = [
    "Analyzing your academic preferences and GPA requirements...",
    "Matching you with colleges based on your interests and majors...",
    "Considering your financial preferences and scholarship opportunities...",
    "Evaluating athletic programs and extracurricular activities...",
    "Reviewing campus culture and location preferences...",
    "Finding the perfect academic and social fit for you...",
    "Comparing graduation rates and career outcomes...",
    "Personalizing recommendations based on your unique profile...",
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTextIndex((prev) => (prev + 1) % processingTexts.length);
    }, 2500);

    return () => clearInterval(interval);
  }, [processingTexts.length]);

  return (
    <div
      className={`bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-100 ${
        hasExistingRecommendations ? "p-4" : "p-8"
      }`}
    >
      <div className="flex items-center gap-4">
        {/* Lottie Animation */}
        <div
          className={`flex-shrink-0 ${hasExistingRecommendations ? "size-40" : "size-52"}`}
        >
          <Lottie
            animationData={animation}
            loop={true}
            className="w-full h-full"
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2 mb-2">
            <Clock className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <h3
              className={`font-semibold text-blue-900 ${
                hasExistingRecommendations ? "text-base" : "text-lg"
              }`}
            >
              Crafting Your Perfect College Matches
            </h3>
          </div>

          <div
            className={`${hasExistingRecommendations ? "min-h-[2.5rem]" : "min-h-[3rem]"} flex items-center relative overflow-hidden`}
          >
            <AnimatePresence mode="wait">
              <motion.p
                key={currentTextIndex}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{
                  duration: 0.5,
                  ease: "easeInOut",
                }}
                className={`text-blue-700 absolute inset-0 flex items-center ${
                  hasExistingRecommendations ? "text-sm" : "text-base"
                }`}
              >
                {processingTexts[currentTextIndex]}
              </motion.p>
            </AnimatePresence>
          </div>

          {!hasExistingRecommendations && (
            <div className="mt-4 bg-white/60 rounded-md p-3 border border-blue-200">
              <p className="text-sm text-blue-600">
                <strong>What we're analyzing:</strong> Your academic goals, GPA
                preferences, financial considerations, location preferences,
                campus culture, athletics, extracurriculars, and career
                aspirations to find your ideal college matches.
              </p>
            </div>
          )}

          {hasExistingRecommendations && (
            <p className="text-xs text-blue-600 mt-1">
              Your previous recommendations are shown below while we update
              them.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// Custom error class for subscription/access issues
class AccessError extends Error {
  constructor(
    message: string,
    public statusCode: number = 403
  ) {
    super(message);
    this.name = "AccessError";
  }
}

// Upgrade prompt UI component for non-active subscribers
function UpgradePromptUI({ firstName }: { firstName?: string }) {
  const [isUpgradePopupOpen, setIsUpgradePopupOpen] = useState(false);

  const handleUpgradeClick = () => {
    setIsUpgradePopupOpen(true);
  };

  const handleUpgradeSuccess = () => {
    setIsUpgradePopupOpen(false);
    // Optionally refresh the page or redirect
    window.location.reload();
  };

  return (
    <div className="mx-auto space-y-6 pt-6">
      {/* Compact Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h1 className="text-2xl font-bold text-main mb-2">
          Welcome{firstName ? ` back, ${firstName}` : ""}!
        </h1>
        <p className="text-gray-600">
          Unlock your complete college success toolkit with AI-powered features
        </p>
      </motion.div>

      {/* Main Value Proposition Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="relative overflow-hidden rounded-xl bg-gradient-to-br from-main/5 to-main/10 border border-main/20 p-6"
      >
        <div className="mb-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center justify-center w-16 h-16 bg-main/10 rounded-full">
              <GraduationCap className="h-8 w-8 text-main" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                Your Complete College Success Platform
              </h2>
              <p className="text-gray-600 text-sm">
                Get everything you need to find, apply to, and get into your
                dream college with our AI-powered suite of tools.
              </p>
            </div>
          </div>
        </div>

        {/* Premium Features Grid */}
        <div className="grid md:grid-cols-2 gap-4 mb-6">
          {[
            {
              icon: "🎯",
              title: "AI College Recommendations",
              description:
                "Personalized college matches based on your profile, preferences, and goals",
            },
            {
              icon: "🤖",
              title: "Ollie - AI Assistant",
              description:
                "Your 24/7 educational AI companion for college guidance and support",
            },
            {
              icon: "✍️",
              title: "Essay Genie",
              description:
                "AI-powered essay writing guide that helps you craft authentic, compelling essays",
            },
            {
              icon: "📝",
              title: "SAT Preparation",
              description:
                "Comprehensive test preparation tools and practice to boost your scores",
            },
          ].map((feature, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
              className="bg-white/80 backdrop-blur-sm rounded-lg p-4 border border-main/10"
            >
              <div className="flex items-start gap-3">
                <div className="text-2xl flex-shrink-0">{feature.icon}</div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 text-sm mb-1">
                    {feature.title}
                  </h3>
                  <p className="text-gray-600 text-xs leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Upgrade CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.8 }}
        >
          <Button
            size="lg"
            onClick={handleUpgradeClick}
            className="bg-main hover:bg-main/90 text-white px-8 py-3 text-base font-semibold rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
          >
            Get Premium Access
          </Button>
          <p className="text-xs text-gray-500 mt-2">
            Start your personalized college journey today
          </p>
        </motion.div>
      </motion.div>

      {/* Subtle Explore Option */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 1.0 }}
        className="py-4 border-t border-gray-100"
      >
        <p className="text-gray-500 text-xs mb-2">
          Want to browse colleges on your own?
        </p>
        <Link
          href="/universities"
          className="text-main hover:text-main/80 font-medium text-xs underline underline-offset-4 hover:underline-offset-2 transition-all duration-200"
        >
          Explore Colleges →
        </Link>
      </motion.div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
        onSuccess={handleUpgradeSuccess}
      />
    </div>
  );
}

export function DashboardContent() {
  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const { data: session } = useSession();

  // TODO: Replace with your actual Lottie JSON data
  const processingAnimationData = null; // Add your Lottie JSON here

  // Fetch recommendations with react-query
  const {
    data: recommendationsData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["recommendations", session?.backendToken],
    queryFn: async (): Promise<RecommendationResponse> => {
      if (!session?.backendToken) {
        throw new Error("No authentication token available");
      }

      const { data: response, error: fetchError } = await tryCatch(
        fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/get-latest-recommendation`,
          { method: "GET" },
          session.backendToken
        )
      );

      if (fetchError) {
        throw new Error(
          `Failed to fetch recommendations: ${fetchError.message}`
        );
      }

      // Parse JSON once to avoid "body stream already read" error
      const { data: jsonData, error: parseError } = await tryCatch(
        response.json()
      );

      if (parseError) {
        throw new Error(`Failed to parse response: ${parseError.message}`);
      }

      console.log(jsonData);

      // Handle 403 errors specifically
      if (response.status === 403) {
        if (jsonData?.detail) {
          throw new AccessError(jsonData.detail);
        } else {
          throw new AccessError(
            "You don't have access to view recommendations. Please check your subscription status or contact support."
          );
        }
      }

      // Handle 400 errors for missing preferences
      if (response.status === 400) {
        if (
          jsonData?.detail?.includes(
            "Invalid recommendation status: MAJOR_NOT_FOUND"
          )
        ) {
          // Return a special response that we can handle in the UI
          return { status: "MAJOR_NOT_FOUND", recommendations: [] };
        }

        if (
          jsonData?.detail?.includes(
            "Invalid recommendation status: CGPA_NOT_FOUND"
          ) ||
          jsonData?.detail?.includes(
            "Invalid recommendation status: EDUCATION_NOT_FOUND"
          )
        ) {
          return { status: "CGPA_NOT_FOUND", recommendations: [] };
        }
      }

      if (!response.ok) {
        throw new Error(`Failed to fetch recommendations: ${response.status}`);
      }

      return jsonData;
    },
    enabled:
      !!session?.backendToken &&
      session?.user?.stripeSubscriptionStatus === "active",
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error) => {
      // Don't retry on access errors (403)
      if (error instanceof AccessError) {
        return false;
      }
      return failureCount < 3;
    },
  });

  // Poll for updates when status is processing
  const { data: polledData } = useQuery({
    queryKey: ["recommendations-poll", session?.backendToken],
    queryFn: async (): Promise<RecommendationResponse> => {
      if (!session?.backendToken) {
        throw new Error("No authentication token available");
      }

      const { data: response, error: fetchError } = await tryCatch(
        fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/get-latest-recommendation`,
          { method: "GET" },
          session.backendToken
        )
      );

      if (fetchError) {
        throw fetchError;
      }

      // Parse JSON once to avoid "body stream already read" error
      const { data: jsonData, error: parseError } = await tryCatch(
        response.json()
      );

      if (parseError) {
        throw parseError;
      }

      // Handle 403 errors specifically
      if (response.status === 403) {
        if (jsonData?.detail) {
          throw new AccessError(jsonData.detail);
        } else {
          throw new AccessError(
            "You don't have access to view recommendations. Please check your subscription status or contact support."
          );
        }
      }

      // Handle 400 errors for missing preferences
      if (response.status === 400) {
        if (
          jsonData?.detail?.includes(
            "Invalid recommendation status: MAJOR_NOT_FOUND"
          )
        ) {
          // Return a special response that we can handle in the UI
          return { status: "MAJOR_NOT_FOUND", recommendations: [] };
        }
      }

      if (!response.ok) {
        throw new Error(`Polling failed: ${response.status}`);
      }

      // Check if status changed from processing to completed
      if (
        (jsonData.status === "COMPLETED" ||
          jsonData.status === "COMPLETED_WITH_ENRICHMENT") &&
        recommendationsData?.status === "PROCESSING"
      ) {
        setShowSuccessAlert(true);
      }

      return jsonData;
    },
    enabled:
      !!session?.backendToken &&
      session?.user?.stripeSubscriptionStatus === "active" &&
      (recommendationsData?.status === "PROCESSING" ||
        recommendationsData?.status === "COMPLETED"),
    refetchInterval:
      recommendationsData?.status === "PROCESSING"
        ? 8000
        : recommendationsData?.status === "COMPLETED"
          ? 15000
          : undefined, // Poll every 8s for processing, 15s for completed
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    retry: (failureCount, error) => {
      // Don't retry on access errors (403)
      if (error instanceof AccessError) {
        return false;
      }
      return failureCount < 3;
    },
  });

  // Use polled data if available, otherwise use original data
  const currentData = polledData || recommendationsData;

  // Check subscription status early and show upgrade UI if not active
  if (session?.user?.stripeSubscriptionStatus !== "active") {
    return <UpgradePromptUI firstName={session?.user?.firstName} />;
  }

  // Loading state (including when session is loading)
  if (!session || isLoading) {
    return (
      <div className="mx-auto space-y-2 pt-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-medium">Welcome back!</h1>
          </div>
        </div>
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  // Access error state (403)
  if (error instanceof AccessError) {
    return (
      <div className="mx-auto space-y-4 pt-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-medium">
              Welcome back, {session?.user?.firstName}!
            </h1>
          </div>
        </div>
        <Alert className="border-amber-200 bg-amber-50">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertTitle className="text-amber-800">Access Required</AlertTitle>
          <AlertDescription className="text-amber-700">
            {error.message}
          </AlertDescription>
        </Alert>

        <HeroSlider />
      </div>
    );
  }

  // General error state - but still show recommendations if available
  if (error && !currentData) {
    return (
      <div className="mx-auto space-y-4 pt-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-medium">
              Welcome back, {session?.user?.firstName}!
            </h1>
          </div>
        </div>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            {error?.message ||
              "We couldn't fetch your recommendations. Please try again later."}
          </AlertDescription>
        </Alert>
        <HeroSlider />
      </div>
    );
  }

  const { status, recommendations } = currentData || {
    status: null,
    recommendations: [],
  };

  return (
    <div className="mx-auto space-y-2 pt-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium">
            Welcome back, {session?.user?.firstName}!
          </h1>
        </div>
      </div>

      {/* Success Alert - stays visible until page refresh */}
      {showSuccessAlert && (
        <Alert className="border-green-200 bg-green-50 text-green-800">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertTitle className="text-green-800">
            Recommendations Ready!
          </AlertTitle>
          <AlertDescription className="text-green-700">
            Your personalized college recommendations have been updated with the
            latest matches!
          </AlertDescription>
        </Alert>
      )}

      {/* Handle "none" status */}
      {status === "NONE" && (
        <>
          <Alert className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="flex items-center gap-1">
                <AlertTitle>Complete Your Profile!</AlertTitle>
              </div>
              <AlertDescription>
                We would love to know your preferences to provide personalized
                college recommendations. Please add your preferences to get
                started.
              </AlertDescription>
            </div>
            <div className="flex justify-center mt-4">
              <Button asChild>
                <Link href="/preferences">Add Preferences</Link>
              </Button>
            </div>
          </Alert>
          <HeroSlider />
        </>
      )}

      {/* Handle "major_not_found" status */}
      {status === "MAJOR_NOT_FOUND" && (
        <>
          <Alert className="border-purple-200 bg-purple-50">
            <BookOpen className="h-4 w-4 text-purple-600" />
            <AlertTitle className="text-purple-800">
              Academic Interest Required
            </AlertTitle>
            <AlertDescription className="text-purple-700">
              To provide personalized college recommendations, we need to know
              your academic interests and preferred majors. This helps us match
              you with colleges that excel in your areas of interest.
            </AlertDescription>
            <div className="flex gap-2 mt-3">
              <Button asChild size="sm">
                <Link href="/preferences">Add Academic Interests</Link>
              </Button>
            </div>
          </Alert>

          {/* Show existing recommendations if available */}
          {recommendations.length > 0 && (
            <>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-700">
                  📚 Here are your previous recommendations while you update
                  your academic interests:
                </p>
              </div>
              <Suspense
                fallback={
                  <p className="text-center text-gray-500">
                    Loading colleges...
                  </p>
                }
              >
                <UniversityList
                  initialUniversities={recommendations}
                  status={status}
                />
              </Suspense>
            </>
          )}

          {recommendations.length === 0 && <HeroSlider />}
        </>
      )}

      {/* Handle "cgpa_not_found" status */}
      {status === "CGPA_NOT_FOUND" && (
        <>
          <Alert className="border-orange-200 bg-orange-50">
            <GraduationCap className="h-4 w-4 text-orange-600" />
            <AlertTitle className="text-orange-800">
              Educational Details Required
            </AlertTitle>
            <AlertDescription className="text-orange-700">
              We need your educational details including CGPA to provide
              accurate college recommendations and assess your admission
              chances. Please add your education information in settings.
            </AlertDescription>
            <div className="flex gap-2 mt-3">
              <Button asChild size="sm">
                <Link href="/settings">Add Education Details</Link>
              </Button>
            </div>
          </Alert>

          {/* Show existing recommendations if available */}
          {recommendations.length > 0 && (
            <>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-700">
                  🎓 Here are your previous recommendations while you update
                  your education details:
                </p>
              </div>
              <Suspense
                fallback={
                  <p className="text-center text-gray-500">
                    Loading colleges...
                  </p>
                }
              >
                <UniversityList
                  initialUniversities={recommendations}
                  status={status}
                />
              </Suspense>
            </>
          )}

          {recommendations.length === 0 && <HeroSlider />}
        </>
      )}

      {/* Handle "processing" status */}
      {status === "PROCESSING" && (
        <>
          <ProcessingScreen
            hasExistingRecommendations={recommendations.length > 0}
          />

          {/* Show recommendations even during processing if they exist */}
          {recommendations.length > 0 && (
            <div className="mx-auto">
              <Suspense
                fallback={
                  <p className="text-center text-gray-500">
                    Loading colleges...
                  </p>
                }
              >
                <UniversityList
                  initialUniversities={recommendations}
                  status={status}
                />
              </Suspense>
            </div>
          )}

          {/* Show hero slider only if no recommendations */}
          {recommendations.length === 0 && <HeroSlider />}
        </>
      )}

      {/* Handle "completed" status - enrichment still pending */}
      {status === "COMPLETED" && recommendations.length > 0 && (
        <div className="mx-auto space-y-3">
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <div className="bg-blue-100 p-2 rounded-full">
                <RefreshCw className="h-4 w-4 text-blue-600 animate-spin" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-blue-900 mb-1">
                  Enhancing Your Recommendations
                </h4>
                <p className="text-sm text-blue-700 mb-2">
                  Your college matches are ready! We're currently adding
                  personalized insights, match reasons, and tailored suggestions
                  to help you make informed decisions.
                </p>
                <p className="text-xs text-blue-600">
                  💡 Enhanced details like "Why this college matches your
                  profile" and "Recommendations for you" will appear as they're
                  generated.
                </p>
              </div>
            </div>
          </div>
          <Suspense
            fallback={
              <p className="text-center text-gray-500">Loading colleges...</p>
            }
          >
            <UniversityList
              initialUniversities={recommendations}
              status={status}
            />
          </Suspense>
        </div>
      )}

      {/* Handle "completed_with_enrichment" status */}
      {status === "COMPLETED_WITH_ENRICHMENT" && recommendations.length > 0 && (
        <div className="mx-auto space-y-3">
          {!showSuccessAlert && (
            <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <div className="flex-1">
                  <p className="text-sm text-green-800 font-medium">
                    ✨ Your personalized recommendations are complete!
                  </p>
                  <p className="text-xs text-green-700 mt-1">
                    These are based on your current preferences and education
                    details.
                    <Link
                      href="/preferences"
                      className="underline hover:text-green-800 ml-1"
                    >
                      Update preferences
                    </Link>{" "}
                    or{" "}
                    <Link
                      href="/settings"
                      className="underline hover:text-green-800"
                    >
                      education details
                    </Link>{" "}
                    for even better matches.
                  </p>
                </div>
              </div>
            </div>
          )}
          <Suspense
            fallback={
              <p className="text-center text-gray-500">Loading colleges...</p>
            }
          >
            <UniversityList
              initialUniversities={recommendations}
              status={status}
            />
          </Suspense>
        </div>
      )}

      {/* Handle "recommendation_engine_error" status */}
      {status === "RECOMMENDATION_ENGINE_ERROR" && (
        <>
          <Alert className="border-red-200 bg-red-50">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertTitle className="text-red-800">Temporary Issue</AlertTitle>
            <AlertDescription className="text-red-700">
              We encountered an issue while generating your latest
              recommendations. Don't worry -
              {recommendations.length > 0
                ? " your previous recommendations are shown below."
                : " please try refreshing in a moment."}
            </AlertDescription>
            <div className="flex gap-2 mt-3">
              <Button onClick={() => refetch()} variant="outline" size="sm">
                <RefreshCw className="w-4 h-4 mr-2" />
                Try Again
              </Button>
            </div>
          </Alert>

          {/* Show existing recommendations if available */}
          {recommendations.length > 0 && (
            <>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-sm text-amber-700">
                  📋 Showing your most recent recommendations while we resolve
                  the issue:
                </p>
              </div>
              <Suspense
                fallback={
                  <p className="text-center text-gray-500">
                    Loading colleges...
                  </p>
                }
              >
                <UniversityList
                  initialUniversities={recommendations}
                  status={status}
                />
              </Suspense>
            </>
          )}

          {recommendations.length === 0 && <HeroSlider />}
        </>
      )}

      {/* Handle empty recommendations for completed statuses */}
      {(status === "COMPLETED" || status === "COMPLETED_WITH_ENRICHMENT") &&
        recommendations.length === 0 && (
          <>
            <div className="mx-auto">
              <p className="text-left text-gray-600 pt-2">
                We don't have any recommendations matching your profile as of
                now. We'll keep you updated. Feel free to explore and check
                colleges meanwhile.
              </p>
            </div>
            <HeroSlider />
          </>
        )}

      {/* Handle any other unexpected status as recommendation engine error */}
      {status &&
        ![
          "NONE",
          "PROCESSING",
          "COMPLETED",
          "COMPLETED_WITH_ENRICHMENT",
          "MAJOR_NOT_FOUND",
          "CGPA_NOT_FOUND",
          "RECOMMENDATION_ENGINE_ERROR",
        ].includes(status) && (
          <>
            <Alert className="border-red-200 bg-red-50">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertTitle className="text-red-800">Temporary Issue</AlertTitle>
              <AlertDescription className="text-red-700">
                We encountered an issue while generating your latest
                recommendations. Don't worry -
                {recommendations.length > 0
                  ? " your previous recommendations are shown below."
                  : " please try refreshing in a moment."}
              </AlertDescription>
              <div className="flex gap-2 mt-3">
                <Button onClick={() => refetch()} variant="outline" size="sm">
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Try Again
                </Button>
              </div>
            </Alert>

            {/* Show existing recommendations if available */}
            {recommendations.length > 0 && (
              <>
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <p className="text-sm text-amber-700">
                    📋 Showing your most recent recommendations while we resolve
                    the issue:
                  </p>
                </div>
                <Suspense
                  fallback={
                    <p className="text-center text-gray-500">
                      Loading colleges...
                    </p>
                  }
                >
                  <UniversityList
                    initialUniversities={recommendations}
                    status={status}
                  />
                </Suspense>
              </>
            )}

            {recommendations.length === 0 && <HeroSlider />}
          </>
        )}
    </div>
  );
}
