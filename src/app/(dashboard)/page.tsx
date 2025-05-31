import { Suspense } from "react";
import { auth } from "@/auth";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
import type { RecommendationResponse } from "@/types/recommendation";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { HeroSlider } from "@/components/dashboard/hero-slider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

async function getRecommendations(
  token: string
): Promise<RecommendationResponse | null> {
  try {
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/get-latest-recommendation`,
      { method: "POST" },
      token
    );

    if (!response.ok) {
      console.error(`Failed to fetch recommendations: ${response.status}`);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching recommendations:", error);
    return null;
  }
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
    !session.user.roles.some((role) => ["STAFF", "SUPERUSER"].includes(role))
  ) {
    redirect("/admin");
  }

  const recommendationsData = await getRecommendations(session.backendToken);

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
                university recommendations. Please add your preferences to get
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
              We're currently matching you with universities based on your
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
                Loading universities...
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
              universities meanwhile.
            </p>
          </div>
          <HeroSlider />
        </>
      )}
    </div>
  );
}
