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
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import SurveyTrigger from "@/components/posthog/survey-trigger";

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
  const state = typeof params.state === "string" ? params.state : undefined;
  const skip = params.skip ? Math.max(0, Number(params.skip) || 0) : 0;
  const limit = 10; // Fixed limit of 10
  const saved_only =
    typeof params.saved_only === "string" && params.saved_only === "true";

  // Get current user session
  const headersList = await headers();
  const session = await auth.api.getSession({
    headers: headersList,
  });
  const userId = session?.user?.id;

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
    saved_only,
    userId,
  };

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
            skip,
            limit,
          }}
          currentFilters={filterParams}
          hasStrictFilters={
            (universitiesData as UniversityApiResponse).hasStrictFilters
          }
        />
      </Suspense>
          {/* used to display the survey trigger */}
          <SurveyTrigger />
    </div>
  );
}
