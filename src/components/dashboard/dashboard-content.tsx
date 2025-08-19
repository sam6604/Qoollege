"use client";

// Dashboard Content Component
// Handles different recommendation states including:
// - "none" status with requires_user_action=false: Shows processing/loading state
// - "none" status with requires_user_action=true: Shows preferences setup
// - "ERROR_RECOMMENDATION_ENGINE": Shows system error with team notification
// - Other error states: Shows specific error handling with appropriate actions

import { useState, Suspense, useEffect } from "react";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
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
      className={`bg-linear-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-100 ${
        hasExistingRecommendations ? "p-4" : "p-8"
      }`}
    >
      <div className="flex items-center gap-4">
        {/* Lottie Animation */}
        <div
          className={`shrink-0 ${hasExistingRecommendations ? "size-40" : "size-52"}`}
        >
          <Lottie
            animationData={animation}
            loop={true}
            className="w-full h-full"
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2 mb-2">
            <Clock className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
            <h3
              className={`font-semibold text-blue-900 ${
                hasExistingRecommendations ? "text-base" : "text-lg"
              }`}
            >
              Crafting Your Perfect College Matches
            </h3>
          </div>

          <div
            className={`${hasExistingRecommendations ? "min-h-10" : "min-h-12"} flex items-center relative overflow-hidden`}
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
        className="relative overflow-hidden rounded-xl bg-linear-to-br from-main/5 to-main/10 border border-main/20 p-6"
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
              className="bg-white/80 backdrop-blur-xs rounded-lg p-4 border border-main/10"
            >
              <div className="flex items-start gap-3">
                <div className="text-2xl shrink-0">{feature.icon}</div>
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

      if (!response.ok) {
        throw new Error(`Failed to fetch recommendations: ${response.status}`);
      }

      return jsonData;
    },
    enabled: !!session?.backendToken && session?.user?.isActive,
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
      session?.user?.isActive &&
      (recommendationsData?.status === "PROCESSING" ||
        recommendationsData?.status === "COMPLETED" ||
        ((recommendationsData?.status === "none" ||
          recommendationsData?.status === "NONE") &&
          recommendationsData?.metadata?.requires_user_action === false)),
    refetchInterval:
      recommendationsData?.status === "PROCESSING"
        ? 8000
        : recommendationsData?.status === "COMPLETED"
          ? 15000
          : (recommendationsData?.status === "none" ||
                recommendationsData?.status === "NONE") &&
              recommendationsData?.metadata?.requires_user_action === false
            ? 5000
            : undefined, // Poll every 8s for processing, 15s for completed, 5s for none status waiting for generation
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
  if (!session?.user?.isActive) {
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
      </div>
    );
  }

  const { status, recommendations, status_details, is_error, metadata } =
    currentData || {
      status: null,
      recommendations: [],
      status_details: undefined,
      is_error: false,
      metadata: undefined,
    };

  // Helper function to determine if status is a success state
  const isSuccessStatus = (status: string | null) => {
    if (!status) return false;
    return [
      "NEW",
      "PROCESSING",
      "COMPLETED",
      "COMPLETED_WITH_ENRICHMENT",
    ].includes(status);
  };

  // Helper function to determine if status is a warning state
  const isWarningStatus = (status: string | null) => {
    if (!status) return false;
    return status.startsWith("WARNING_");
  };

  // Helper function to determine if status is an error state
  const isErrorStatus = (status: string | null) => {
    if (!status) return false;
    return status.startsWith("ERROR_") || is_error;
  };

  // Helper function to get the appropriate action URL based on status
  const getActionUrl = (status: string) => {
    switch (status) {
      case "ERROR_EDUCATION_NOT_FOUND":
        return "/settings?section=education";
      case "ERROR_CGPA_NOT_FOUND":
        return "/settings?section=education";
      case "ERROR_MAJOR_NOT_FOUND":
        return "/preferences";
      case "ERROR_PREFERENCES_INVALID":
        return "/preferences";
      // Legacy support
      case "MAJOR_NOT_FOUND":
        return "/preferences";
      case "CGPA_NOT_FOUND":
        return "/settings";
      default:
        return "/preferences";
    }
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
      {(status === "none" || status === "NONE") && (
        <>
          {/* Check if user action is required or if we're processing */}
          {metadata?.requires_user_action === false ? (
            // Show processing state when recommendations are being generated
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-6"
            >
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Clock className="h-8 w-8 text-blue-600 animate-pulse" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">
                  {status_details?.title || "Generating Your Recommendations"}
                </h2>
                <p className="text-gray-600 text-base leading-relaxed max-w-2xl mx-auto">
                  {status_details?.message ||
                    "We're analyzing your profile and preferences to find the perfect college matches for you. This usually takes just a few moments."}
                </p>
              </div>

              <div className="bg-white/60 rounded-md p-4 border border-blue-200">
                <div className="flex items-center gap-3">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                  <p className="text-sm text-blue-700">
                    <strong>Processing your data:</strong> Academic preferences,
                    GPA requirements, location preferences, and campus culture
                    to match you with ideal colleges.
                  </p>
                </div>
              </div>
            </motion.div>
          ) : (
            // Show preferences setup when user action is required
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-6"
            >
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <GraduationCap className="h-8 w-8 text-blue-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">
                  {status_details?.title ||
                    "Let's Get Started on Your College Journey!"}
                </h2>
                <p className="text-gray-600 text-base leading-relaxed max-w-2xl mx-auto">
                  {status_details?.message ||
                    "We're excited to help you find your perfect college match! To provide you with personalized recommendations tailored to your goals, we need to learn a bit about your preferences."}
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-4 mb-6">
                <div className="bg-white/70 rounded-lg p-4 text-center">
                  <div className="text-2xl mb-2">🎯</div>
                  <h3 className="font-semibold text-sm mb-1">
                    Academic Interests
                  </h3>
                  <p className="text-xs text-gray-600">
                    Tell us about your preferred majors and fields of study
                  </p>
                </div>
                <div className="bg-white/70 rounded-lg p-4 text-center">
                  <div className="text-2xl mb-2">📍</div>
                  <h3 className="font-semibold text-sm mb-1">
                    Location & Campus
                  </h3>
                  <p className="text-xs text-gray-600">
                    Choose your ideal location and campus environment
                  </p>
                </div>
                <div className="bg-white/70 rounded-lg p-4 text-center">
                  <div className="text-2xl mb-2">💰</div>
                  <h3 className="font-semibold text-sm mb-1">
                    Budget & Financial Aid
                  </h3>
                  <p className="text-xs text-gray-600">
                    Set your financial preferences and aid requirements
                  </p>
                </div>
              </div>

              <div className="text-center">
                <Button asChild size="lg" className="px-8 py-3">
                  <Link href="/preferences">
                    <GraduationCap className="mr-2 h-5 w-5" />
                    {status_details?.action || "Set Up My Preferences"}
                  </Link>
                </Button>
                <p className="text-xs text-gray-500 mt-3">
                  Takes just 3-5 minutes • Get instant recommendations
                </p>
              </div>
            </motion.div>
          )}
        </>
      )}

      {/* Handle error states */}
      {isErrorStatus(status) && status !== "none" && status !== "NONE" && (
        <>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* Education/GPA Related Errors */}
            {(status === "ERROR_EDUCATION_NOT_FOUND" ||
              status === "ERROR_CGPA_NOT_FOUND" ||
              status === "CGPA_NOT_FOUND") && (
              <div className="bg-gradient-to-br from-orange-50 to-red-50 rounded-xl border border-orange-200 p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center shrink-0">
                    <GraduationCap className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-orange-900 mb-2">
                      {status_details?.title || "Academic Details Needed"}
                    </h3>
                    <p className="text-orange-800 mb-4 leading-relaxed">
                      {status_details?.message ||
                        "To match you with colleges where you'll thrive academically, we need your educational background including your GPA, courses, and academic achievements."}
                    </p>

                    <div className="bg-white/60 rounded-lg p-4 mb-4">
                      <h4 className="font-semibold text-sm text-orange-900 mb-2">
                        📋 What we'll ask for:
                      </h4>
                      <ul className="text-sm text-orange-800 space-y-1">
                        <li>• Current GPA (weighted/unweighted)</li>
                        <li>• High school information</li>
                        <li>• Course rigor (AP, IB, Honors classes)</li>
                        <li>• Academic achievements</li>
                      </ul>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <Button asChild>
                        <Link href={getActionUrl(status)}>
                          <BookOpen className="mr-2 h-4 w-4" />
                          {status_details?.action || "Add Education Details"}
                        </Link>
                      </Button>
                      <Button variant="outline" asChild>
                        <Link href="/help">Need Help?</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Major/Academic Interests Errors */}
            {(status === "ERROR_MAJOR_NOT_FOUND" ||
              status === "MAJOR_NOT_FOUND") && (
              <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border border-purple-200 p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center shrink-0">
                    <BookOpen className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-purple-900 mb-2">
                      {status_details?.title || "Choose Your Academic Path"}
                    </h3>
                    <p className="text-purple-800 mb-4 leading-relaxed">
                      {status_details?.message ||
                        "Help us find colleges that excel in your areas of interest! Tell us about the subjects and career paths that excite you most."}
                    </p>

                    <div className="bg-white/60 rounded-lg p-4 mb-4">
                      <h4 className="font-semibold text-sm text-purple-900 mb-2">
                        🎓 Popular areas to explore:
                      </h4>
                      <div className="grid grid-cols-2 gap-2 text-sm text-purple-800">
                        <div>• Engineering & Technology</div>
                        <div>• Business & Economics</div>
                        <div>• Health & Medicine</div>
                        <div>• Arts & Humanities</div>
                        <div>• Natural Sciences</div>
                        <div>• Social Sciences</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <Button asChild>
                        <Link href={getActionUrl(status)}>
                          <BookOpen className="mr-2 h-4 w-4" />
                          {status_details?.action ||
                            "Explore Academic Interests"}
                        </Link>
                      </Button>
                      <Button variant="outline" asChild>
                        <Link href="/universities">Browse All Colleges</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* System/Recommendation Engine Error */}
            {status === "ERROR_RECOMMENDATION_ENGINE" && (
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border border-amber-200 p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center shrink-0">
                    <AlertCircle className="h-6 w-6 text-amber-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-amber-900 mb-2">
                      {status_details?.title || "System Error"}
                    </h3>
                    <p className="text-amber-800 mb-4 leading-relaxed">
                      {status_details?.message ||
                        "An unexpected error occurred while generating recommendations. Our team has been notified and is working to resolve this quickly."}
                    </p>

                    <div className="bg-white/60 rounded-lg p-4 mb-4">
                      <h4 className="font-semibold text-sm text-amber-900 mb-2">
                        🔔 What's happening:
                      </h4>
                      <ul className="text-sm text-amber-800 space-y-1">
                        <li>
                          • Our technical team has been automatically notified
                        </li>
                        <li>
                          • We're working to resolve this issue as quickly as
                          possible
                        </li>
                        <li>• Your preferences and data are safe and secure</li>
                        <li>• You can try again in a few minutes</li>
                      </ul>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <Button onClick={() => refetch()} variant="default">
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Try Again
                      </Button>
                      {metadata?.requires_user_action && (
                        <Button asChild>
                          <Link href="/preferences">
                            <CheckCircle className="mr-2 h-4 w-4" />
                            {status_details?.action || "Review Preferences"}
                          </Link>
                        </Button>
                      )}
                      <Button variant="outline" asChild>
                        <Link href="/help">Contact Support</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Other Error States */}
            {status &&
              ![
                "ERROR_EDUCATION_NOT_FOUND",
                "ERROR_CGPA_NOT_FOUND",
                "CGPA_NOT_FOUND",
                "ERROR_MAJOR_NOT_FOUND",
                "MAJOR_NOT_FOUND",
                "ERROR_RECOMMENDATION_ENGINE",
              ].includes(status) && (
                <div className="bg-gradient-to-br from-red-50 to-pink-50 rounded-xl border border-red-200 p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center shrink-0">
                      <AlertCircle className="h-6 w-6 text-red-600" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-red-900 mb-2">
                        {status_details?.title || "Let's Fix This Together"}
                      </h3>
                      <p className="text-red-800 mb-4 leading-relaxed">
                        {status_details?.message ||
                          "We're here to help you get your recommendations back on track. Most issues can be resolved quickly by updating your profile."}
                      </p>

                      <div className="flex flex-wrap gap-3">
                        {status_details?.action && (
                          <Button asChild>
                            <Link href={getActionUrl(status)}>
                              <CheckCircle className="mr-2 h-4 w-4" />
                              {status_details.action}
                            </Link>
                          </Button>
                        )}
                        <Button variant="outline" asChild>
                          <Link href="/preferences">Review Preferences</Link>
                        </Button>
                        <Button variant="outline" asChild>
                          <Link href="/help">Contact Support</Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
          </motion.div>

          {/* Show existing recommendations if available */}
          {recommendations.length > 0 && (
            <>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="bg-blue-50 border border-blue-200 rounded-lg p-4"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-blue-600" />
                  <p className="text-sm text-blue-700 font-medium">
                    📚 Good news! Here are your previous recommendations while
                    you update your profile:
                  </p>
                </div>
                <p className="text-xs text-blue-600 mt-1">
                  Complete your profile above to get even better matches!
                </p>
              </motion.div>
              <Suspense
                fallback={
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                }
              >
                <UniversityList
                  initialUniversities={recommendations}
                  status={status}
                />
              </Suspense>
            </>
          )}
        </>
      )}

      {/* Handle warning states */}
      {isWarningStatus(status) && (
        <>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-xl border border-amber-200 p-6"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center shrink-0">
                <AlertCircle className="h-6 w-6 text-amber-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-amber-900 mb-2">
                  {status_details?.title ||
                    "Recommendations Generated with Limited Data"}
                </h3>
                <p className="text-amber-800 mb-4 leading-relaxed">
                  {status_details?.message ||
                    "We found some great college matches for you! However, with more complete profile information, we could provide even better and more personalized recommendations."}
                </p>

                <div className="bg-white/60 rounded-lg p-4 mb-4">
                  <h4 className="font-semibold text-sm text-amber-900 mb-2">
                    💡 To get better matches:
                  </h4>
                  <ul className="text-sm text-amber-800 space-y-1">
                    <li>• Complete your academic preferences</li>
                    <li>• Add detailed education information</li>
                    <li>• Specify location and campus preferences</li>
                    <li>• Include extracurricular interests</li>
                  </ul>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button asChild>
                    <Link href="/preferences">
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Improve My Matches
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href="/settings">Update Profile</Link>
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>

          {recommendations.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
            >
              <Suspense
                fallback={
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                }
              >
                <UniversityList
                  initialUniversities={recommendations}
                  status={status}
                />
              </Suspense>
            </motion.div>
          )}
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
        </>
      )}

      {/* Handle "completed" status - enrichment still pending */}
      {status === "COMPLETED" && recommendations.length > 0 && (
        <div className="mx-auto space-y-3">
          <div className="bg-linear-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <div className="bg-blue-100 p-2 rounded-full">
                <RefreshCw className="h-4 w-4 text-blue-600 animate-spin" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-blue-900 mb-1">
                  {status_details?.title || "Enhancing Your Recommendations"}
                </h4>
                <p className="text-sm text-blue-700 mb-2">
                  {status_details?.message ||
                    "Your college matches are ready! We're currently adding personalized insights, match reasons, and tailored suggestions to help you make informed decisions."}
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
            <div className="bg-linear-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <div className="flex-1">
                  <p className="text-sm text-green-800 font-medium">
                    {status_details?.title ||
                      "✨ Your personalized recommendations are complete!"}
                  </p>
                  <p className="text-xs text-green-700 mt-1">
                    {status_details?.message ||
                      "These are based on your current preferences and education details."}
                    {" For best results, make sure your"}
                    <Link
                      href="/preferences"
                      className="underline hover:text-green-800 ml-1"
                    >
                      preferences
                    </Link>{" "}
                    {" and "}
                    <Link
                      href="/settings"
                      className="underline hover:text-green-800"
                    >
                      education details
                    </Link>{" "}
                    are up to date.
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

      {/* Handle "NEW" status */}
      {status === "NEW" && (
        <>
          <Alert className="border-blue-200 bg-blue-50">
            <Clock className="h-4 w-4 text-blue-600" />
            <AlertTitle className="text-blue-800">
              {status_details?.title || "Starting Recommendations"}
            </AlertTitle>
            <AlertDescription className="text-blue-700">
              {status_details?.message ||
                "We're beginning to analyze your profile and generate recommendations."}
            </AlertDescription>
          </Alert>
        </>
      )}

      {/* Handle empty recommendations for completed statuses */}
      {(status === "COMPLETED" || status === "COMPLETED_WITH_ENRICHMENT") &&
        recommendations.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="bg-gradient-to-br from-gray-50 to-blue-50 rounded-xl border border-gray-200 p-8 text-center"
          >
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="h-8 w-8 text-gray-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-3">
              No Matches Found Right Now
            </h3>
            <p className="text-gray-600 mb-6 max-w-md mx-auto leading-relaxed">
              We couldn't find colleges that perfectly match your current
              criteria. Don't worry - this often means we can help you explore
              new possibilities!
            </p>

            <div className="grid md:grid-cols-2 gap-4 max-w-lg mx-auto mb-6">
              <div className="bg-white/70 rounded-lg p-4">
                <h4 className="font-semibold text-sm mb-2">
                  🔍 Broaden Your Search
                </h4>
                <p className="text-xs text-gray-600">
                  Consider expanding location preferences or exploring related
                  majors
                </p>
              </div>
              <div className="bg-white/70 rounded-lg p-4">
                <h4 className="font-semibold text-sm mb-2">
                  💬 Get Personal Help
                </h4>
                <p className="text-xs text-gray-600">
                  Our counselors can help identify great options you might not
                  have considered
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 justify-center">
              <Button asChild>
                <Link href="/preferences">
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Adjust My Preferences
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/universities">
                  <BookOpen className="mr-2 h-4 w-4" />
                  Explore All Colleges
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/help">Talk to a Counselor</Link>
              </Button>
            </div>
          </motion.div>
        )}

      {/* Handle any other unexpected status */}
      {status &&
        !isSuccessStatus(status) &&
        !isWarningStatus(status) &&
        !isErrorStatus(status) &&
        !["none", "NONE"].includes(status) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="bg-gradient-to-br from-red-50 to-pink-50 rounded-xl border border-red-200 p-6"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center shrink-0">
                <AlertCircle className="h-6 w-6 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-red-900 mb-2">
                  {status_details?.title || "Technical Issue - We're On It!"}
                </h3>
                <p className="text-red-800 mb-4 leading-relaxed">
                  {status_details?.message ||
                    "We're experiencing a temporary issue with our recommendation system. Our team has been notified and is working to resolve this quickly."}
                  {recommendations.length > 0
                    ? " Your previous recommendations are shown below."
                    : " Please try refreshing in a few moments."}
                </p>

                <div className="bg-white/60 rounded-lg p-4 mb-4">
                  <h4 className="font-semibold text-sm text-red-900 mb-2">
                    ⚡ Quick fixes to try:
                  </h4>
                  <ul className="text-sm text-red-800 space-y-1">
                    <li>• Refresh the page or try again in a few minutes</li>
                    <li>• Check your internet connection</li>
                    <li>• Clear your browser cache if the issue persists</li>
                  </ul>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button onClick={() => refetch()} variant="default">
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Try Again
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href="/universities">Browse Colleges</Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href="/help">Contact Support</Link>
                  </Button>
                </div>
              </div>
            </div>

            {/* Show existing recommendations if available */}
            {recommendations.length > 0 && (
              <>
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-amber-600" />
                    <p className="text-sm text-amber-700 font-medium">
                      📋 Your most recent recommendations are available below:
                    </p>
                  </div>
                </div>
                <div className="mt-4">
                  <Suspense
                    fallback={
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                      </div>
                    }
                  >
                    <UniversityList
                      initialUniversities={recommendations}
                      status={status}
                    />
                  </Suspense>
                </div>
              </>
            )}
          </motion.div>
        )}
    </div>
  );
}
