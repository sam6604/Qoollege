// src/app/(dashboard)/universities/[id]/page.tsx
import { notFound } from "next/navigation";
import { University } from "@/types/university";
import UniversityProfile from "@/components/dashboard/universities/university-profile";

async function getUniversity(id: string): Promise<University | null> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities/${id}`, {
      cache: "no-store", // Disable caching for fresh data
    });

    if (!res.ok) return null;

    return res.json();
  } catch (error) {
    console.error("Error fetching university:", error);
    return null;
  }
}

export default async function UniversityPage({ params }: { params: { id: string } }) {
  const university = await getUniversity(params.id);

  if (!university) return notFound(); // Shows Next.js 404 page if university not found

  return <UniversityProfile university={university} />;
}
