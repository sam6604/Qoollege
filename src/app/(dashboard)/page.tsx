import { AnyActionArg, Suspense } from "react";
import { auth } from "@/auth";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
import type { RecommendationResponse } from "@/types/recommendation";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { HeroSlider } from "@/components/dashboard/hero-slider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, Clock, Wifi, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

// Define error types for better error handling
type RecommendationError = {
  type: "network" | "auth" | "server" | "not_found" | "rate_limit" | "unknown";
  message: string;
  canRetry: boolean;
};

async function getRecommendations(token: string): Promise<{
  data: RecommendationResponse | null;
  error: RecommendationError | null;
}> {
  try {
    let response;

    try {
      response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/get-latest-recommendation`,
        { method: "POST" },
        token
      );
    } catch (fetchError) {
      console.error("Network error fetching recommendations:", fetchError);
      return {
        data: null,
        error: {
          type: "network",
          message:
            "Unable to connect to our servers. Please check your internet connection.",
          canRetry: true,
        },
      };
    }

    if (!response.ok) {
      const status = response.status;
      console.error(`Failed to fetch recommendations: ${status}`);

      // Return structured error information instead of showing toasts
      switch (status) {
        case 400:
          return {
            data: null,
            error: {
              type: "unknown",
              message: "We couldn't process your recommendation request.",
              canRetry: true,
            },
          };
        case 401:
          // Redirect for auth errors
          redirect("/sign-in");
          break;
        case 403:
          return {
            data: null,
            error: {
              type: "auth",
              message: "You don't have permission to access recommendations.",
              canRetry: false,
            },
          };
        case 404:
          return {
            data: null,
            error: {
              type: "not_found",
              message: "No recommendations are available yet.",
              canRetry: false,
            },
          };
        case 429:
          return {
            data: null,
            error: {
              type: "rate_limit",
              message:
                "Too many requests. Please wait a moment before trying again.",
              canRetry: true,
            },
          };
        case 500:
          return {
            data: null,
            error: {
              type: "server",
              message: "We're having trouble generating your recommendations.",
              canRetry: true,
            },
          };
        case 502:
        case 503:
        case 504:
          return {
            data: null,
            error: {
              type: "server",
              message: "Our recommendation service is temporarily unavailable.",
              canRetry: true,
            },
          };
        default:
          return {
            data: null,
            error: {
              type: "unknown",
              message: "Unable to load recommendations.",
              canRetry: true,
            },
          };
      }
    }

    const data = await response.json();
    return { data, error: null };
  } catch (error) {
    console.error("Unexpected error fetching recommendations:", error);

    // Check if it's a network error
    if (error instanceof TypeError && error.message.includes("fetch")) {
      return {
        data: null,
        error: {
          type: "network",
          message:
            "Unable to connect to our servers. Please check your internet connection.",
          canRetry: true,
        },
      };
    } else {
      return {
        data: null,
        error: {
          type: "unknown",
          message: "Something went wrong while loading your recommendations.",
          canRetry: true,
        },
      };
    }
  }
}

// Error Alert Component
function RecommendationErrorAlert({ error }: { error: RecommendationError }) {
  const getErrorIcon = () => {
    switch (error.type) {
      case "network":
        return <Wifi className="h-4 w-4" />;
      case "server":
        return <AlertCircle className="h-4 w-4" />;
      case "rate_limit":
        return <Clock className="h-4 w-4" />;
      default:
        return <AlertCircle className="h-4 w-4" />;
    }
  };

  const getErrorTitle = () => {
    switch (error.type) {
      case "network":
        return "Connection Problem";
      case "auth":
        return "Access Denied";
      case "server":
        return "Service Unavailable";
      case "not_found":
        return "No Recommendations Yet";
      case "rate_limit":
        return "Please Wait";
      default:
        return "Error Loading Recommendations";
    }
  };

  return (
    <Alert variant={error.type === "not_found" ? "default" : "destructive"}>
      {getErrorIcon()}
      <AlertTitle>{getErrorTitle()}</AlertTitle>
      <AlertDescription className="flex items-center justify-between">
        <span>{error.message}</span>
        {error.canRetry && (
          <Button variant="outline" size="sm" asChild className="ml-4">
            <Link href="/">
              <RefreshCw className="h-3 w-3 mr-1" />
              Try Again
            </Link>
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  const sParams = await searchParams;
  if (!session) {
    redirect("/sign-in");
  }
  if (
    sParams.login === "true" &&
    !session.user.roles.some((role: any) => ["STAFF", "SUPERUSER"].includes(role))
  ) {
    redirect("/admin");
  }

  const { data: recommendationsData, error } = await getRecommendations(
    session.backendToken
  );

  // Handle different recommendation states
  if (!recommendationsData) {
    return (
      <div className="mx-auto space-y-6 py-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-medium">
              Welcome back, {session?.user?.firstName || "User"}!
            </h1>
          </div>
        </div>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            We couldn't fetch your recommendations. Please try again later.
          </AlertDescription>
        </Alert>
        <HeroSlider />
      </div>
    );
  }

  const { status, recommendations } = recommendationsData;

  return (
    <div className="mx-auto space-y-4 pt-8 pb-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium">
            Welcome back, {session?.user?.firstName || "User"}!
          </h1>
        </div>
      </div>

      {status === "none" && (
        <>
          <Alert className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="flex items-center gap-1">
                {/* <AlertCircle className="h-4 w-4 pb-0.5" /> */}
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
              We're currently matching you with colleges based on your
              profile. This process may take a few minutes. Please check back
              soon!
            </AlertDescription>
          </Alert>

          <HeroSlider />
        </>
      )}

      {status === "completed" && recommendations.length > 0 && (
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

      {status === "completed" && recommendations.length === 0 && (
        <>
          <div className="mx-auto">
            <p className="text-left text-gray-600 pt-2">
              We don't have any recommendations matching your profile as of now.
              We'll keep you updated. Feel free to explore and check
              colleges meanwhile.
            </p>
          </div>
          <HeroSlider />
        </>
      )}
    </div>
  );
}
