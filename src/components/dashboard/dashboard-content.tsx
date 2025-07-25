"use client";

import { useState, Suspense, useEffect } from "react";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
import { HeroSlider } from "@/components/dashboard/hero-slider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, Clock, CheckCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import type { RecommendationResponse } from "@/types/recommendation";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import Lottie from "lottie-react";
import animation from "../../../public/lottie/processing.json";
import { motion, AnimatePresence } from "framer-motion";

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
          { method: "POST" },
          session.backendToken
        )
      );

      if (fetchError) {
        throw new Error(
          `Failed to fetch recommendations: ${fetchError.message}`
        );
      }

      const { data: jsonData, error: parseError } = await tryCatch(
        response.json()
      );

      console.log(jsonData);

      if (parseError) {
        throw new Error(`Failed to parse response: ${parseError.message}`);
      }

      if (!response.ok) {
        throw new Error(`Failed to fetch recommendations: ${response.status}`);
      }

      return jsonData;
    },
    enabled: !!session?.backendToken,
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 3,
    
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
          { method: "POST" },
          session.backendToken
        )
      );

      if (fetchError) {
        throw fetchError;
      }

      const { data: jsonData, error: parseError } = await tryCatch(
        response.json()
      );

      if (parseError) {
        throw parseError;
      }

      if (!response.ok) {
        throw new Error(`Polling failed: ${response.status}`);
      }

      // Check if status changed from processing to completed
      if (
        jsonData.status === "completed" &&
        recommendationsData?.status === "processing"
      ) {
        setShowSuccessAlert(true);
      }

      return jsonData;
    },
    enabled:
      !!session?.backendToken && recommendationsData?.status === "processing",
    refetchInterval: 8000, // Poll every 8 seconds
    refetchOnWindowFocus: false,
    refetchOnMount: "always"
  });

  // Use polled data if available, otherwise use original data
  const currentData = polledData || recommendationsData;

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

  // Error state
  if (error || !currentData) {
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

  const { status, recommendations } = currentData;

  console.log(recommendations, "Recommendations Data"); 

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

      {status === "none" && (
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

      {status === "processing" && (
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
                <UniversityList initialUniversities={recommendations} />
              </Suspense>
            </div>
          )}

          {/* Show hero slider only if no recommendations */}
          {recommendations.length === 0 && <HeroSlider />}
        </>
      )}

      {status === "completed" && recommendations.length > 0 && (
        <div className="mx-auto space-y-3">
          {!showSuccessAlert && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-700">
                💡 <strong>Tip:</strong> The recommendations are based on your
                current preferences! Ensure you've added all your preferences,
                and they are up-to-date for better recommendations!
                <Link
                  href="/preferences"
                  className="underline hover:text-blue-800 ml-1"
                >
                  Update preferences
                </Link>
              </p>
            </div>
          )}
          <Suspense
            fallback={
              <p className="text-center text-gray-500">Loading colleges...</p>
            }
          >
            <UniversityList initialUniversities={recommendations} />
          </Suspense>
        </div>
      )}

      {status === "completed" && recommendations.length === 0 && (
        <>
          <div className="mx-auto">
            <p className="text-left text-gray-600 pt-2">
              We don't have any recommendations matching your profile as of now.
              We'll keep you updated. Feel free to explore and check colleges
              meanwhile.
            </p>
          </div>
          <HeroSlider />
        </>
      )}

      {/* Fallback for unexpected status values */}
      {status && !["none", "processing", "completed"].includes(status) && (
        <>
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Profile Issue Detected</AlertTitle>
            <AlertDescription>
              There seems to be an issue with loading your preferences. Please
              ensure you have added your education details, with a CGPA. You may
              also try update your preferences to get personalized
              recommendations.
            </AlertDescription>
          </Alert>
          <div className="flex justify-center mt-4">
            <Button asChild variant="outline" className="mr-2">
              <Link href="/settings">Update Education Details</Link>
            </Button>
            <Button asChild variant="outline" className="mr-2">
              <Link href="/preferences">Update Preferences</Link>
            </Button>
            <Button onClick={() => refetch()} variant="secondary">
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry
            </Button>
          </div>
          <HeroSlider />
        </>
      )}
    </div>
  );
}
