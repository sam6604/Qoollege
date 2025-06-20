"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
import { HeroSlider } from "@/components/dashboard/hero-slider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, Clock, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api";
import type { RecommendationResponse } from "@/types/recommendation";
import { useSession } from "next-auth/react";

type LoadingState = "loading" | "loaded" | "error";
type RecommendationStatus = "none" | "processing" | "completed";

export function DashboardContent() {
  const [loadingState, setLoadingState] = useState<LoadingState>("loading");
  const [recommendationsData, setRecommendationsData] =
    useState<RecommendationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const { data: session } = useSession();

  const fetchRecommendations = useCallback(async () => {
    if (!session?.backendToken) return null;

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/get-latest-recommendation`,
        { method: "POST" },
        session.backendToken
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch recommendations: ${response.status}`);
      }

      const data: RecommendationResponse = await response.json();
      setRecommendationsData(data);
      setLoadingState("loaded");
      setError(null);

      // Start polling if status is processing
      if (data.status === "processing") {
        setIsPolling(true);
      } else {
        setIsPolling(false);
      }

      return data;
    } catch (err) {
      console.error("Error fetching recommendations:", err);
      setError("Failed to load recommendations. Please try again.");
      setLoadingState("error");
      setIsPolling(false);
      return null;
    }
  }, [session?.backendToken]);

  const pollForUpdates = useCallback(async () => {
    if (!session?.backendToken || !isPolling) return;

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/get-latest-recommendation`,
        { method: "POST" },
        session.backendToken
      );

      if (response.ok) {
        const data: RecommendationResponse = await response.json();

        // If status changed from processing to completed
        if (
          data.status === "completed" &&
          recommendationsData?.status === "processing"
        ) {
          setIsPolling(false);
          setShowSuccessAlert(true);
          setRecommendationsData(data);
          // Success message will stay visible - no timeout to hide it
        }
      }
    } catch (error) {
      console.error("Error polling for updates:", error);
      // Continue polling even on error
    }
  }, [session?.backendToken, isPolling, recommendationsData?.status]);

  // Initial fetch - always run when component mounts or session changes
  useEffect(() => {
    if (session?.backendToken) {
      setLoadingState("loading");
      fetchRecommendations();
    }
  }, [session?.backendToken, fetchRecommendations]);

  // Polling effect
  useEffect(() => {
    if (!isPolling) return;

    const interval = setInterval(pollForUpdates, 5000);
    return () => clearInterval(interval);
  }, [isPolling, pollForUpdates]);

  // Loading state (including when session is loading)
  if (!session || loadingState === "loading") {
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
  if (loadingState === "error" || !recommendationsData) {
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
            {error ||
              "We couldn't fetch your recommendations. Please try again later."}
          </AlertDescription>
        </Alert>
        <HeroSlider />
      </div>
    );
  }

  const { status, recommendations } = recommendationsData;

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
          <Alert>
            <Clock className="h-4 w-4" />
            <AlertTitle>Processing Your Recommendations</AlertTitle>
            <AlertDescription>
              We're currently matching you with colleges based on your profile.
              This process may take a few minutes. We'll update your
              recommendations automatically when ready!
              {recommendations.length > 0 &&
                " In the meantime, you can view your previous recommendations below."}
            </AlertDescription>
          </Alert>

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
        <div className="mx-auto">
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
    </div>
  );
}
