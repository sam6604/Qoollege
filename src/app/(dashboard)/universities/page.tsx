import { universities } from "@/data/universities";
import Loader from "@/components/ui/loader";

import { Suspense } from "react";
import UniversityList from "@/components/dashboard/universities/university-list";

// async function getUniversities() {
//   // Simulate API latency
//   await new Promise((resolve) => setTimeout(resolve, 2000));
//   return universities.map((uni) => ({
//     ...uni,
//     isLiked: false,
//     isCompared: false
//   }));
// }

export default async function UniversitiesPage() {
//   const universities = await getUniversities();

  return (
    <div className="">
      <Suspense fallback={
        <div className="flex justify-center items-center min-h-[400px]">
          <Loader  />
        </div>
      }>
        {/*  initialUniversities={universities} */}
        <UniversityList />
      </Suspense>
    </div>
  );
}

