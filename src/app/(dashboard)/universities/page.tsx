// universities/page.tsx
import { universities } from "@/data/universities";
import Loader from "@/components/ui/loader";

import { Suspense } from "react";
import UniversityList from "@/components/dashboard/universities/university-list";
import { auth } from "@/auth";
import { fetchWithAuth } from "@/lib/api";
import { redirect } from "next/navigation";
import { University } from "@/types/university";
import { ScrollButtons } from "@/components/ui/scroll-buttons"

// async function getUniversities() {
//   // Simulate API latency
//   await new Promise((resolve) => setTimeout(resolve, 2000));
//   return universities.map((uni) => ({
//     ...uni,
//     isLiked: false,
//     isCompared: false
//   }));
// }

async function getUniversities(): Promise<University[]> {
  const response = await fetch(
    process.env.NEXT_PUBLIC_API_URL + `/api/v1/universities`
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
export default async function UniversitiesPage() {
  const universities = await getUniversities();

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
  // console.log(universities);
  return (
    <div className="mt-4">
      <Suspense
        fallback={
          <div className="flex justify-center items-center min-h-[400px]">
            <Loader />
          </div>
        }
      >
        <UniversityList initialUniversities={universities} />
        <ScrollButtons />
      </Suspense>
    </div>
  );
}
