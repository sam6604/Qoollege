import { Suspense } from "react";
import { auth } from "@/auth";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
import { OnboardingBanner } from "@/components/dashboard/onboarding-banner";
import type { UniversityRecommendation } from "@/types/recommendation";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { HeroSlider } from "@/components/dashboard/hero-slider";

async function getUniversities(
  token: string
): Promise<UniversityRecommendation[] | null> {
  try {
    const response = await fetchWithAuth(
      process.env.NEXT_PUBLIC_API_URL + `/api/v1/recommendations/`,
      { method: "GET" },
      token
    );

    if (!response.ok) {
      console.error(`Failed to fetch universities: ${response.status}`);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching universities:", error);
    return null;
  }
}

export default async function HomePage() {
  const session = await auth();
  if (!session) {
    redirect("/sign-in");
  }

  const response = await fetchWithAuth(
    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
    {
      method: "GET",
    },
    session.backendToken
  );

  if (!response.ok) {
    redirect("/sign-in");
  }

  const user = await response.json();

  if (user.state !== "completed") {
    redirect("/onboarding?step=" + user.state);
  }

  let universities: UniversityRecommendation[] | null = null;
  if (user.state !== "education") {
    universities = await getUniversities(session.backendToken);
  }

  const showUniversities = universities && universities.length > 0;

  const topUniversities = universities?.slice(0, 6) || [];
  return (
    <div className="mx-auto space-y-2 py-8">
      {user.state !== "completed" && (
        <OnboardingBanner
          link={"/onboarding?step=" + user.state}
          title="Onboarding pending!"
          subtitle={
            user.state === "education"
              ? "Please add your education details before we can start recommending universities."
              : "Please complete your onboarding to help us curate better matches for you!"
          }
        />
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium">
            Welcome back, {session?.user?.firstName || "John"}!
          </h1>
        </div>
      </div>
      {!showUniversities && (
        <div className="mx-auto">
          <p className="text-left text-gray-600 pt-2">
            We don't have any recommendations matching your profile as of now.
            We'll keep you updated. Feel free to explore and check universities
            meanwhile.
          </p>
        </div>
      )}
      {!showUniversities && <HeroSlider />}

      {showUniversities && (
        <div className="mx-auto">
          <Suspense
            fallback={
              <p className="text-center text-gray-500">
                Loading universities...
              </p>
            }
          >
            <UniversityList initialUniversities={topUniversities || []} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
