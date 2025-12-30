import { Suspense } from "react";
import { notFound } from "next/navigation";
import Loader from "@/components/ui/loader";
import UniversityProfile from "@/components/dashboard/universities/university-profile";
import {
  getUniversityById,
  type UniversityWithPricing,
} from "@/lib/actions/university/university-service";
import { getSavedUniversityIds } from "@/lib/actions/university/saved-universities";

export default async function UniversityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Get university using Drizzle ORM
  const { data: university, error } = await getUniversityById(id);

  // Handle error or not found
  if (error) {
    console.error("Error fetching university:", error);
    return notFound();
  }

  if (!university) {
    return notFound();
  }

  // Get saved university IDs for the current user
  const savedResult = await getSavedUniversityIds();
  const savedUniversityIds = savedResult.success
    ? (savedResult as { success: true; data: string[] }).data
    : [];

  // Check if this university is saved
  const isUniversitySaved = savedUniversityIds.includes(id);

  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-[400px]">
          <Loader />
        </div>
      }
    >
      <UniversityProfile
        university={university as UniversityWithPricing}
        initialIsSaved={isUniversitySaved}
      />
    </Suspense>
  );
}
