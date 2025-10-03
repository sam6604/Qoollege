import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import getUserServer from "@/utils/get-user-server";
import { generatePiqAction } from "@/lib/actions/essay-genie";
import UniversityProgramClient from "./university-program-client";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Target } from "lucide-react";

interface PageProps {
  params: Promise<{
    "uni-id": string;
    "program-id": string;
  }>;
}

// Loading component for Suspense
function PIQGenerationLoading() {
  return (
    <div className="min-h-screen bg-background">
      <div className="py-4 px-4 max-w-4xl mx-auto">
        {/* Header Skeleton */}
        <div className="space-y-4 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-8 rounded" />
              <div>
                <Skeleton className="h-8 w-48 mb-2" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
            <Skeleton className="h-7 w-7 rounded" />
          </div>

          {/* Info Card Skeleton */}
          <Skeleton className="h-20 w-full rounded-lg" />
        </div>

        {/* Loading Animation */}
        <div className="text-center max-w-md mx-auto px-4 py-12">
          <div className="mb-6">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4"></div>
            <h2 className="text-xl font-semibold mb-2">
              Finding essay prompts for the program
            </h2>
            <p className="text-muted-foreground text-sm">
              We're finding essay prompts for your selected program.
            </p>
          </div>

          <div className="space-y-2 text-xs text-muted-foreground">
            <div className="flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
              <span>Analyzing program requirements...</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-primary rounded-full animate-pulse animation-delay-200"></div>
              <span>Finding relevant essay prompts...</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Server component that generates PIQs
async function PIQGenerationContent({
  uniId,
  programId,
  user,
}: {
  uniId: string;
  programId: string;
  user: any;
}) {
  try {
    // Generate PIQs server-side
    const result = await generatePiqAction({
      university_id: uniId,
      program_id: programId,
      word_limit: 650, // Default Common App word limit
    });

    if (!result.success || !result.data) {
      throw new Error(
        !result.success ? (result as any).error : "Failed to generate PIQs"
      );
    }

    // Transform PIQ objects to match expected format
    const essayQuestions = result.data.piq_objects.map((question: any) => ({
      id: question.id,
      universityId: uniId,
      programId: programId,
      question: question.question,
      wordLimit: question.word_limit,
      ucq_generated: question.ucq_generated,
      universityName: result.data.university_name,
      programName: result.data.program_name,
    }));

    const piqData = {
      piqs: essayQuestions,
      universityName: result.data.university_name,
      programName: result.data.program_name,
    };

    return (
      <UniversityProgramClient
        user={user}
        initialData={piqData}
        uniId={uniId}
        programId={programId}
      />
    );
  } catch (error) {
    console.error("Error generating PIQs:", error);

    // Return error state component
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center px-4">
        <div className="max-w-md mx-auto">
          <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Target className="h-8 w-8 text-destructive" />
          </div>
          <h2 className="text-2xl font-bold text-destructive mb-4">
            Failed to Load Essay Prompts
          </h2>
          <p className="text-muted-foreground mb-6">
            We couldn't load the essay prompts for this program. This might be
            due to a temporary issue.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button onClick={() => window.location.reload()} variant="default">
              Try Again
            </Button>
            <Button
              onClick={() =>
                (window.location.href = "/essay-genie/university-specific")
              }
              variant="outline"
            >
              Choose Different Program
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default async function EssayPIQPage({ params }: PageProps) {
  const headersList = await headers();

  // Get user with Better Auth
  const userData = await getUserServer(headersList);

  // Check if user is authenticated
  if (!userData) {
    redirect("/sign-in");
  }

  // Check if user has active subscription
  if (userData.stripeSubscriptionStatus !== "active") {
    redirect("/");
  }

  // Get params
  const resolvedParams = await params;
  const uniId = resolvedParams["uni-id"];
  const programId = resolvedParams["program-id"];

  // Validate params
  if (!uniId || !programId) {
    redirect("/essay-genie/university-specific");
  }

  // Transform user data to match expected types
  const transformedUser = {
    id: userData.id,
    email: userData.email,
    firstName: userData.firstName ?? undefined,
    lastName: userData.lastName ?? undefined,
    name: userData.name ?? undefined,
    isActive: userData.stripeSubscriptionStatus === "active",
  };

  return (
    <Suspense fallback={<PIQGenerationLoading />}>
      <PIQGenerationContent
        uniId={uniId}
        programId={programId}
        user={transformedUser}
      />
    </Suspense>
  );
}
