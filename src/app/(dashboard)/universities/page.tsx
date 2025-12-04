import Loader from "@/components/ui/loader";
import { Suspense } from "react";
import UniversityList from "@/components/dashboard/universities/university-list";
import type {
  UniversityFilterParams,
  UniversityApiResponse,
} from "@/types/university";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { getFilteredUniversities } from "@/lib/actions/university/university-service";
import { validateUniversityFilters } from "@/lib/validations/university-filters";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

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
  // Await the searchParams promise
  const params = await searchParams;

  // Parse raw URL parameters (minimal processing)
  const rawFilterParams = {
    name_search:
      typeof params.name_search === "string" && params.name_search.trim()
        ? params.name_search.trim()
        : undefined,
    min_act_score: params.min_act_score
      ? Number(params.min_act_score)
      : undefined,
    max_act_score: params.max_act_score
      ? Number(params.max_act_score)
      : undefined,
    min_admission_rate: params.min_admission_rate
      ? Number(params.min_admission_rate)
      : undefined,
    max_admission_rate: params.max_admission_rate
      ? Number(params.max_admission_rate)
      : undefined,
    min_sat_score: params.min_sat_score
      ? Number(params.min_sat_score)
      : undefined,
    max_sat_score: params.max_sat_score
      ? Number(params.max_sat_score)
      : undefined,
    min_student_population: params.min_student_population
      ? Number(params.min_student_population)
      : undefined,
    max_student_population: params.max_student_population
      ? Number(params.max_student_population)
      : undefined,
    min_graduation_rate: params.min_graduation_rate
      ? Number(params.min_graduation_rate)
      : undefined,
    max_graduation_rate: params.max_graduation_rate
      ? Number(params.max_graduation_rate)
      : undefined,
    min_cgpa_score: params.min_cgpa_score
      ? Number(params.min_cgpa_score)
      : undefined,
    max_cgpa_score: params.max_cgpa_score
      ? Number(params.max_cgpa_score)
      : undefined,
    ownership_type:
      typeof params.ownership_type === "string"
        ? params.ownership_type
        : undefined,
    state: typeof params.state === "string" ? params.state : undefined,
    skip: params.skip ? Number(params.skip) : 0,
    limit: 10,
    saved_only:
      typeof params.saved_only === "string" && params.saved_only === "true",
  };

  // Get current user session
  const headersList = await headers();
  const session = await auth.api.getSession({
    headers: headersList,
  });
  const userId = session?.user?.id;

  // Validate filter parameters with Zod
  const validationResult = validateUniversityFilters({
    ...rawFilterParams,
    userId,
  });

  // Handle validation errors
  if (!validationResult.success) {
    const errorMessages = validationResult.error.errors
      .map(
        (err: { path: (string | number)[]; message: string }) =>
          `${err.path.join(".")}: ${err.message}`
      )
      .join("; ");
    return (
      <div className="mt-4">
        <ErrorMessage message={`Invalid filter parameters: ${errorMessages}`} />
      </div>
    );
  }

  // Use validated and sanitized filter params
  const filterParams = validationResult.data as UniversityFilterParams;

  // Get universities using Drizzle ORM
  const { data: universitiesData, error } =
    await getFilteredUniversities(filterParams);
  // Handle error state
  if (error || !universitiesData) {
    const errorMessage =
      error?.message || "Unable to load universities. Please try again.";
    return (
      <div className="mt-4">
        <ErrorMessage message={errorMessage} />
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
          universities={(universitiesData as UniversityApiResponse).results}
          pagination={{
            currentPage: (universitiesData as UniversityApiResponse).page,
            totalPages: (universitiesData as UniversityApiResponse).total_pages,
            totalCount: (universitiesData as UniversityApiResponse).total_count,
            skip: filterParams.skip || 0,
            limit: filterParams.limit || 10,
          }}
          currentFilters={filterParams}
          hasStrictFilters={
            (universitiesData as UniversityApiResponse).hasStrictFilters
          }
        />
      </Suspense>
    </div>
  );
}
