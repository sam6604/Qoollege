import { QuestionData, SATAnalyticsFilters } from "@/types/sat-analytics";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Loader, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import SATAnalyticsTable from "@/components/admin/sat-analytics/sat-analytics-table";

function buildApiUrl(params: SATAnalyticsFilters): string {
    const baseUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/questions/`;

    const searchParams = new URLSearchParams();


    // If name_search exists, only use that parameter and ignore all others
  if (params.search && params.search.trim() !== "") {
    searchParams.append("search", params.search);
  } else {
      Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== "") {
              searchParams.append(key, value.toString());
          }
      });
  }


    return `${baseUrl}?${searchParams.toString()}`;
}

async function getQuestions(
    params: SATAnalyticsFilters,
    token: string
): Promise<{ data: QuestionData | null; error: string | null }> {
    try {
        const apiUrl = buildApiUrl(params)
        const response = await fetch(
            apiUrl, 
            { 
                cache: "no-store",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            }
        )

        if (!response.ok) {
            return {
                data: null,
                error: "Failed to fetch questions"
            }
        }

        const data: QuestionData = await response.json()

        data.data = data.data.map((question) => ({
            ...question,
        }))

        return { data, error: null }

    } catch (error) {
        console.error("Error fetching questions:", error)
        return {
            data: null,
            error: "Unable to connect to our servers. Please check your internet connection and try again."
        }
    }
}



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

export default async function SATAnalyticsPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const session = await auth();
    if (!session) {
        redirect("/sign-in");
    }

    const params = await searchParams;

    const search = typeof params.search === "string" ? params.search : undefined;
    const skip = params.skip ? Number(params.skip) : 0;
    const limit = params.limit ? Number(params.limit) : 10;
    const test_type = params.test_type ? String(params.test_type) : undefined;
    const subject = params.subject ? String(params.subject) : undefined;
    const category = params.category ? String(params.category) : undefined;
    const difficulty = params.difficulty ? String(params.difficulty) : undefined;
    const status = params.status ? String(params.status) : undefined;
    const needs_cal = params.needs_cal === "true" ? true : params.needs_cal === "false" ? false : undefined;

    const filterParams: SATAnalyticsFilters = {
        search,
        skip,
        limit,
        test_type,
        subject,
        category,
        difficulty,
        status,
        needs_cal,
    };

    const { data: satAnalyticsData, error } = await getQuestions(filterParams, session.backendToken);

    if (!satAnalyticsData) {
        return (
            <div className="mt-4">
                <ErrorMessage message="Unable to load questions. Please try again." />
            </div>
        )
    }

    return (
        <div>
            <Suspense
                fallback={
                    <div className="flex justify-center items-center min-h-[400px]">
                        <Loader />
                    </div>
                }
            >
                <SATAnalyticsTable
                    questionsData={satAnalyticsData.data}
                    currentFilters={filterParams}
                    totalCount={satAnalyticsData.count}
                />
            </Suspense>
        </div>
    )
}