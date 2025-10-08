import { Suspense } from "react";
import { notFound } from "next/navigation";
import Loader from "@/components/ui/loader";
import UniversityProfile from "@/components/dashboard/universities/university-profile";
import {
  getUniversityById,
  type UniversityWithPricing,
} from "@/lib/actions/university/university-service";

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

  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-[400px]">
          <Loader />
        </div>
      }
    >
      <UniversityProfile university={university as UniversityWithPricing} />
    </Suspense>
  );
}
