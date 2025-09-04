import Loader from "@/components/ui/loader";
import { Suspense } from "react";
import UniversityList from "@/components/dashboard/universities/university-list";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import type {
  UniversityApiResponse,
  UniversityFilterParams,
} from "@/types/university";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

// Function to build the API URL with filter parameters
function buildApiUrl(params: UniversityFilterParams): string {
  const baseUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/filter`;

  // Convert params object to URLSearchParams
  const searchParams = new URLSearchParams();

  // Define default values to avoid sending them to the API
  const defaultValues = {
    min_act_score: 0,
    max_act_score: 36,
    min_admission_rate: 0,
    max_admission_rate: 1,
    min_sat_score: 400,
    max_sat_score: 1600,
    min_graduation_rate: 0,
    max_graduation_rate: 1,
    min_cgpa_score: 0,
    max_cgpa_score: 4.0,
    ownership_type: "",
    state: "",
    limit: 10,
    skip: 0,
  };

  // If name_search exists, only use that parameter and ignore all others
  if (params.name_search && params.name_search.trim() !== "") {
    searchParams.append("name_search", params.name_search);
  } else {
    // Add each parameter if it exists and is different from default
    Object.entries(params).forEach(([key, value]) => {
      if (
        key !== "name_search" &&
        value !== undefined &&
        value !== null &&
        value !== "" &&
        value !== (defaultValues as any)[key] // Don't send default values
      ) {
        searchParams.append(key, value.toString());
      }
    });
    
    // Always send limit and skip for pagination
    if (params.limit !== undefined && params.limit > 0) {
      searchParams.append("limit", Math.min(params.limit, 100).toString()); // Cap at 100
    }
    if (params.skip !== undefined && params.skip >= 0) {
      searchParams.append("skip", params.skip.toString());
    }
  }

  return `${baseUrl}?${searchParams.toString()}`;
}

async function getUniversities(
  params: UniversityFilterParams
): Promise<{ data: UniversityApiResponse | null; error: string | null }> {
  try {
    const apiUrl = buildApiUrl(params);
    const response = await fetch(apiUrl, { cache: "no-store" });

    if (!response.ok) {
      const status = response.status;

      // Return user-friendly error messages based on status code
      switch (status) {
        case 404:
          return {
            data: null,
            error:
              "No universities found matching your search criteria. Please try different filters.",
          };
        case 500:
          return {
            data: null,
            error:
              "We're experiencing technical difficulties. Please try again in a few moments.",
          };
        case 429:
          return {
            data: null,
            error:
              "Too many requests. Please wait a moment before searching again.",
          };
        default:
          return {
            data: null,
            error: "Unable to load universities. Please try again.",
          };
      }
    }

    const data: UniversityApiResponse = await response.json();

    // Add client-side state properties (these will be managed on the client)
    data.results = data.results.map((uni) => ({
      ...uni,
      isLiked: false,
      isCompared: false,
    }));

    return { data, error: null };
  } catch (error) {
    console.error("Error fetching universities:", error);
    return {
      data: null,
      error:
        "Unable to connect to our servers. Please check your internet connection and try again.",
    };
  }
}

// Error display component
function ErrorMessage({ message }: { message: string }) {
  return (
    <Alert variant="destructive" className="my-4">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Error</AlertTitle>
      <AlertDescription className="flex items-center justify-between">
        <span>{message}</span>
        <Button variant="outline" size="sm" asChild className="ml-4">
          <Link href="/universities">
            <RefreshCw className="h-3 w-3 mr-1" />
            Try Again
          </Link>
        </Button>
      </AlertDescription>
    </Alert>
  );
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

  // Safely extract and validate search params
  const name_search =
    typeof params.name_search === "string" && params.name_search.trim() 
      ? params.name_search.trim() 
      : undefined;
  const min_act_score = params.min_act_score
    ? Math.max(0, Math.min(36, Number(params.min_act_score) || 0))
    : undefined;
  const max_act_score = params.max_act_score
    ? Math.max(0, Math.min(36, Number(params.max_act_score) || 36))
    : undefined;
  const min_admission_rate = params.min_admission_rate
    ? Math.max(0, Math.min(1, Number(params.min_admission_rate) || 0))
    : undefined;
  const max_admission_rate = params.max_admission_rate
    ? Math.max(0, Math.min(1, Number(params.max_admission_rate) || 1))
    : undefined;
  const min_sat_score = params.min_sat_score
    ? Math.max(400, Math.min(1600, Number(params.min_sat_score) || 400))
    : undefined;
  const max_sat_score = params.max_sat_score
    ? Math.max(400, Math.min(1600, Number(params.max_sat_score) || 1600))
    : undefined;
  const min_student_population = params.min_student_population
    ? Math.max(0, Number(params.min_student_population) || 0)
    : undefined;
  const max_student_population = params.max_student_population
    ? Math.max(0, Number(params.max_student_population) || 0)
    : undefined;
  const min_graduation_rate = params.min_graduation_rate
    ? Math.max(0, Math.min(1, Number(params.min_graduation_rate) || 0))
    : undefined;
  const max_graduation_rate = params.max_graduation_rate
    ? Math.max(0, Math.min(1, Number(params.max_graduation_rate) || 1))
    : undefined;
  const min_cgpa_score = params.min_cgpa_score
    ? Math.max(0, Math.min(4, Number(params.min_cgpa_score) || 0))
    : undefined;
  const max_cgpa_score = params.max_cgpa_score
    ? Math.max(0, Math.min(4, Number(params.max_cgpa_score) || 4))
    : undefined;
  const ownership_type =
    typeof params.ownership_type === "string"
      ? params.ownership_type
      : undefined;
  const state =
    typeof params.state === "string"
      ? params.state
      : undefined;
  const skip = params.skip ? Math.max(0, Number(params.skip) || 0) : 0;
  const limit = params.limit ? Math.max(1, Math.min(100, Number(params.limit) || 10)) : 10;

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
    min_cgpa_score,
    max_cgpa_score,
    ownership_type,
    state,
    skip,
    limit,
  };

  // Get universities with error handling
  const { data: universitiesData, error } = await getUniversities(filterParams);

  // Handle error state
  if (error || !universitiesData) {
    return (
      <div className="mt-4">
        <ErrorMessage message={error || "Unable to load universities. Please try again."} />
      </div>
    );
  }

  // Success case - display universities
  return (
    <div className="">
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
            totalCount: universitiesData.total_count,
            skip,
            limit,
          }}
          currentFilters={filterParams}
        />
      </Suspense>
    </div>
  );
}
