import Loader from "@/components/ui/loader";
import { Suspense } from "react";
import UniversityList from "@/components/dashboard/universities/university-list";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import type {
  UniversityApiResponse,
  UniversityFilterParams,
} from "@/types/university";

// Function to build the API URL with filter parameters
function buildApiUrl(params: UniversityFilterParams): string {
  const baseUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/filter`;

  // Convert params object to URLSearchParams
  const searchParams = new URLSearchParams();

  // Add each parameter if it exists
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.append(key, value.toString());
    }
  });

  return `${baseUrl}?${searchParams.toString()}`;
}

async function getUniversities(
  params: UniversityFilterParams
): Promise<UniversityApiResponse> {
  const apiUrl = buildApiUrl(params);

  console.log(apiUrl);

  const response = await fetch(apiUrl, { cache: "no-store" });

  if (!response.ok) {
    throw new Error("Failed to fetch universities");
  }

  const data: UniversityApiResponse = await response.json();

  // Add client-side state properties (these will be managed on the client)
  data.results = data.results.map((uni) => ({
    ...uni,
    isLiked: false,
    isCompared: false,
  }));

  return data;
}

export default async function UniversitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  if (!session) {
    redirect("/sign-in");
  }

  // Await the searchParams promise
  const params = await searchParams;

  // Safely extract search params
  const name_search =
    typeof params.name_search === "string" ? params.name_search : undefined;
  const min_act_score = params.min_act_score
    ? Number(params.min_act_score)
    : undefined;
  const max_act_score = params.max_act_score
    ? Number(params.max_act_score)
    : undefined;
  const min_admission_rate = params.min_admission_rate
    ? Number(params.min_admission_rate)
    : undefined;
  const max_admission_rate = params.max_admission_rate
    ? Number(params.max_admission_rate)
    : undefined;
  const min_sat_score = params.min_sat_score
    ? Number(params.min_sat_score)
    : undefined;
  const max_sat_score = params.max_sat_score
    ? Number(params.max_sat_score)
    : undefined;
  const min_student_population = params.min_student_population
    ? Number(params.min_student_population)
    : undefined;
  const max_student_population = params.max_student_population
    ? Number(params.max_student_population)
    : undefined;
  const min_graduation_rate = params.min_graduation_rate
    ? Number(params.min_graduation_rate)
    : undefined;
  const max_graduation_rate = params.max_graduation_rate
    ? Number(params.max_graduation_rate)
    : undefined;
  const min_annual_cost = params.min_annual_cost
    ? Number(params.min_annual_cost)
    : undefined;
  const max_annual_cost = params.max_annual_cost
    ? Number(params.max_annual_cost)
    : undefined;
  const type_of_school =
    typeof params.type_of_school === "string"
      ? params.type_of_school
      : undefined;
  const skip = params.skip ? Number(params.skip) : 0;
  const limit = params.limit ? Number(params.limit) : 10;

  // Create filter params object
  const filterParams: UniversityFilterParams = {
    name_search,
    min_act_score,
    max_act_score,
    min_admission_rate,
    max_admission_rate,
    min_sat_score,
    max_sat_score,
    min_student_population,
    max_student_population,
    min_graduation_rate,
    max_graduation_rate,
    min_annual_cost,
    max_annual_cost,
    type_of_school,
    skip,
    limit,
  };

  const universitiesData = await getUniversities(filterParams);

  return (
    <div className="mt-4">
      <Suspense
        fallback={
          <div className="flex justify-center items-center min-h-[400px]">
            <Loader />
          </div>
        }
      >
        <UniversityList
          universities={universitiesData.results}
          pagination={{
            currentPage: universitiesData.page,
            totalPages: universitiesData.total_pages,
            totalCount: universitiesData.count,
            skip,
            limit,
          }}
          currentFilters={filterParams}
        />
      </Suspense>
    </div>
  );
}
