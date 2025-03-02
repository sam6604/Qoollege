// app/page.tsx
import { Suspense } from "react";
import { auth } from "@/auth";
import { HeroSlider } from "@/components/dashboard/hero-slider";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
import { OnboardingBanner } from "@/components/dashboard/onboarding-banner";
import { RecommendedUniversity, University } from "@/types/university";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";

async function getUniversities(
  token: string
): Promise<RecommendedUniversity[]> {
  // const response = await fetch(
  //   process.env.NEXT_PUBLIC_API_URL + `/api/v1/universities`
  //   // { next: { revalidate: 3600 } } // Revalidate every hour
  // );

  // if (!response.ok) {
  //   throw new Error("Failed to fetch universities");
  // }

  // fetching recommended universities

  const response = await fetchWithAuth(
    process.env.NEXT_PUBLIC_API_URL + `/api/v1/recommendations/`,
    { method: "GET" },
    token
    // { next: { revalidate: 3600 } } // Revalidate every hour
  );

  if (!response.ok) {
    const error = await response.json();
    console.log(error);
    throw new Error("Failed to fetch universities");
  }

  const data: RecommendedUniversity[] = await response.json();
  return data;
  // return data.map((uni, i) => ({
  //   ...uni,
  //   isLiked: i === 0,
  //   isCompared: i === 0 || i === 1,
  // }));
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

  if (user.state === "basic-info") {
    redirect("/onboarding?step=basic-info");
  }

  let universities: RecommendedUniversity[] = [];
  if (user.state !== "education") {
    universities = await getUniversities(session.backendToken);
  }

  console.log(user.state);

  // console.log(universities[0].location.);

  return (
    <div className="mx-auto space-y-4 py-8">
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
          <p className="text-muted-foreground">{"Here's what's new."}</p>
        </div>
      </div>

      <HeroSlider />
      {user.state !== "basic-info" && user.state !== "education" && (
        <div className="mx-auto">
          <Suspense
            fallback={
              <p className="text-center text-gray-500">
                Loading universities...
              </p>
            }
          >
            <UniversityList initialUniversities={universities} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
