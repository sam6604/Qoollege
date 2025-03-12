import { notFound } from "next/navigation";
import { University } from "@/types/university";
import UniversityProfile from "@/components/dashboard/universities/university-profile";

async function getUniversity(id: string): Promise<University | null> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities/${id}`,
      {
        cache: "no-store",
      }
    );

    if (!res.ok) return null;

    return res.json();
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
  // Await the params object to get the id
  const { id } = await params;

  const university = await getUniversity(id);

  if (!university) notFound();

  return <UniversityProfile university={university} />;
}
