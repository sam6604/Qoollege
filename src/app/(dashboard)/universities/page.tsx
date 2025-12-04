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
import { SCORE_LIMITS } from "@/lib/constants/score-limits";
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

// Helper function to clamp numeric values to their valid ranges
function clampValue(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export default async function UniversitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // Await the searchParams promise
  const params = await searchParams;

  // Parse and clamp raw URL parameters before validation
  const rawFilterParams = {
    name_search:
      typeof params.name_search === "string" && params.name_search.trim()
        ? params.name_search.trim()
        : undefined,
    min_act_score: params.min_act_score
      ? clampValue(
          Number(params.min_act_score) || 0,
          SCORE_LIMITS.ACT.MIN,
          SCORE_LIMITS.ACT.MAX
        )
      : undefined,
    max_act_score: params.max_act_score
      ? clampValue(
          Number(params.max_act_score) || SCORE_LIMITS.ACT.MAX,
          SCORE_LIMITS.ACT.MIN,
          SCORE_LIMITS.ACT.MAX
        )
      : undefined,
    min_admission_rate: params.min_admission_rate
      ? clampValue(
          Number(params.min_admission_rate) || 0,
          SCORE_LIMITS.ADMISSION_RATE.MIN,
          SCORE_LIMITS.ADMISSION_RATE.MAX
        )
      : undefined,
    max_admission_rate: params.max_admission_rate
      ? clampValue(
          Number(params.max_admission_rate) || SCORE_LIMITS.ADMISSION_RATE.MAX,
          SCORE_LIMITS.ADMISSION_RATE.MIN,
          SCORE_LIMITS.ADMISSION_RATE.MAX
        )
      : undefined,
    min_sat_score: params.min_sat_score
      ? clampValue(
          Number(params.min_sat_score) || SCORE_LIMITS.SAT.MIN,
          SCORE_LIMITS.SAT.MIN,
          SCORE_LIMITS.SAT.MAX
        )
      : undefined,
    max_sat_score: params.max_sat_score
      ? clampValue(
          Number(params.max_sat_score) || SCORE_LIMITS.SAT.MAX,
          SCORE_LIMITS.SAT.MIN,
          SCORE_LIMITS.SAT.MAX
        )
      : undefined,
    min_student_population: params.min_student_population
      ? clampValue(
          Number(params.min_student_population) || 0,
          SCORE_LIMITS.STUDENT_POPULATION.MIN,
          SCORE_LIMITS.STUDENT_POPULATION.MAX
        )
      : undefined,
    max_student_population: params.max_student_population
      ? clampValue(
          Number(params.max_student_population) ||
            SCORE_LIMITS.STUDENT_POPULATION.MAX,
          SCORE_LIMITS.STUDENT_POPULATION.MIN,
          SCORE_LIMITS.STUDENT_POPULATION.MAX
        )
      : undefined,
    min_graduation_rate: params.min_graduation_rate
      ? clampValue(
          Number(params.min_graduation_rate) || 0,
          SCORE_LIMITS.GRADUATION_RATE.MIN,
          SCORE_LIMITS.GRADUATION_RATE.MAX
        )
      : undefined,
    max_graduation_rate: params.max_graduation_rate
      ? clampValue(
          Number(params.max_graduation_rate) ||
            SCORE_LIMITS.GRADUATION_RATE.MAX,
          SCORE_LIMITS.GRADUATION_RATE.MIN,
          SCORE_LIMITS.GRADUATION_RATE.MAX
        )
      : undefined,
    min_cgpa_score: params.min_cgpa_score
      ? clampValue(
          Number(params.min_cgpa_score) || 0,
          SCORE_LIMITS.CGPA.MIN,
          SCORE_LIMITS.CGPA.MAX
        )
      : undefined,
    max_cgpa_score: params.max_cgpa_score
      ? clampValue(
          Number(params.max_cgpa_score) || SCORE_LIMITS.CGPA.MAX,
          SCORE_LIMITS.CGPA.MIN,
          SCORE_LIMITS.CGPA.MAX
        )
      : undefined,
    ownership_type:
      typeof params.ownership_type === "string"
        ? params.ownership_type
        : undefined,
    state: typeof params.state === "string" ? params.state : undefined,
    skip: params.skip ? Math.max(0, Number(params.skip) || 0) : 0,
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
