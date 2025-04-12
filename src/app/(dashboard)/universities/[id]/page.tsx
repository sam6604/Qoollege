import { Suspense } from "react";
import { notFound } from "next/navigation";
import Loader from "@/components/ui/loader";
import UniversityProfile from "@/components/dashboard/universities/university-profile";
import type { University } from "@/types/university";

// Function to fetch university data by ID
async function getUniversity(id: string): Promise<University | null> {
  try {
    const apiUrl = `${process.env.NEXT_PUBLIC_UNIVERSITY_API_URL}/api/v1/universities/${id}`;

    const response = await fetch(apiUrl, {
      cache: "no-store",
      next: { tags: [`university-${id}`] },
    });

    if (!response.ok) {
      console.error(
        `Failed to fetch university with ID: ${id}. Status: ${response.status}`
      );
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching university:", error);
    return null;
  }
}

export default async function UniversityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const university = await getUniversity(id);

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
      <UniversityProfile university={university} />
    </Suspense>
  );
}
