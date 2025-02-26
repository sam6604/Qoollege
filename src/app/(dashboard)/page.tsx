// app/page.tsx
import { Suspense } from 'react';
import { auth } from "@/auth";
import { HeroSlider } from "@/components/dashboard/hero-slider";
import { UniversityList } from "@/components/dashboard/universities/universities-list";
import { OnboardingBanner } from "@/components/dashboard/onboarding-banner";
import { University } from "@/types/university";

async function getUniversities(): Promise<University[]> {
  const response = await fetch(
    process.env.NEXT_PUBLIC_API_URL + `/api/v1/universities`,
    { next: { revalidate: 3600 } } // Revalidate every hour
  );

  if (!response.ok) {
    throw new Error("Failed to fetch universities");
  }

  const data: University[] = await response.json();
  return data.map((uni, i) => ({
    ...uni,
    isLiked: i === 0,
    isCompared: i === 0 || i === 1,
  }));
}

export default async function HomePage() {
  const session = await auth();
  const universities = await getUniversities();

  return (
    <div className="mx-auto space-y-4 py-8">
      <OnboardingBanner />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium">Welcome back, {session?.user?.firstName || "John"}!</h1>
          <p className="text-muted-foreground">{"Here's what's new."}</p>
        </div>
      </div>

      <HeroSlider />

      <div className="mx-auto">
        <div className="mb-6 flex items-center justify-between mt-6">
          <h2 className="text-xl font-medium">
            Universities matching your profile
          </h2>
        </div>

        <Suspense fallback={<p className="text-center text-gray-500">Loading universities...</p>}>
          <UniversityList initialUniversities={universities} />
        </Suspense>
      </div>
    </div>
  );
}