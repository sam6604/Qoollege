"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Target } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import type { essayPiq } from "@/types/essay-genie";
import AddPIQDialog from "@/components/essay-genie/add-piq-dialog";
import PIQList from "@/components/essay-genie/piq-list";
import OllieLoader from "@/components/ui/OllieLoader";
import toast from "react-hot-toast";

export default function EssayPIQPage() {
  const [essayPiq, setEssayPiq] = useState<essayPiq[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [universityName, setUniversityName] = useState("");
  const [programName, setProgramName] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [minimumTimeReached, setMinimumTimeReached] = useState(false);

  const router = useRouter();
  const params = useParams();
  const uniId = params["uni-id"];
  const programId = params["program-id"];

  useEffect(() => {
    if (!localStorage.getItem("essay_genie_terms_acceptance")) {
      router.push("/essay-genie");
    }
  }, [router]);

  const generatePIQ = useCallback(async () => {
    // Reset states and start minimum time timer
    setIsLoading(true);
    setDataLoaded(false);
    setMinimumTimeReached(false);
    setHasError(false);

    // Start minimum time timer
    const timer = setTimeout(() => {
      setMinimumTimeReached(true);
    }, 5000);

    const { data, error } = await tryCatch(
      fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/piq`,
        {
          method: "POST",
          body: JSON.stringify({
            university_id: uniId,
            program_id: programId,
          }),
        }
      )
    );

    if (error) {
      console.error("Error starting essay generation:", error);
      toast.error("Failed to load essays. Please try again.");
      setHasError(true);
      setDataLoaded(true); // Set to true to allow error display
      return;
    }

    const result = await data.json();

    const essayQuestions = result.piq_objects.map((question: any) => ({
      id: question.id,
      universityId: question.university_id,
      programId: question.program_id,
      question: question.question,
      wordLimit: question.word_limit,
      ucq_generated: question.ucq_generated,
    }));

    setEssayPiq(essayQuestions);
    setUniversityName(result.university_name);
    setProgramName(result.program_name);
    setDataLoaded(true); // Mark data as loaded, but isLoading depends on minimum time too

    // Clean up timer if component unmounts
    return () => clearTimeout(timer);
  }, [uniId, programId]);

  // Update isLoading based on both data loaded and minimum time
  useEffect(() => {
    if (dataLoaded && minimumTimeReached) {
      setIsLoading(false);
    }
  }, [dataLoaded, minimumTimeReached]);

  useEffect(() => {
    generatePIQ();
  }, [uniId, programId, generatePIQ]);

  const handleAddPIQ = async (question: string, wordLimit: number) => {
    const { error } = await tryCatch(
      fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/add_piq`,
        {
          method: "POST",
          body: JSON.stringify({
            university_id: uniId,
            program_id: programId,
            question,
            word_limit: wordLimit,
          }),
        }
      )
    );

    if (error) {
      console.error("Error adding new PIQ:", error);
      toast.error("Failed to add question. Please try again.");
      return;
    }

    toast.success("Question added successfully!");
    // Trigger PIQ refresh (which will also show loader for minimum time)
    generatePIQ();
  };

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-4 px-4 max-w-4xl mx-auto">
        {/* Compact Header - Always visible */}
        <div className="space-y-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push("/essay-genie")}
                className="h-8 w-8"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-xl font-bold">{universityName || "Loading..."}</h1>
                <p className="text-xs text-muted-foreground">{programName || "Loading program..."}</p>
              </div>
            </div>
            <Target className="h-6 w-6 text-primary" />
          </div>
        </div>

        {/* Content Area - Loading, Error, or PIQ List */}
        {hasError ? (
          <div className="flex flex-col items-center justify-center text-center py-12">
            <h2 className="text-2xl font-bold text-red-600 mb-4">
              Failed to load essays
            </h2>
            <p className="text-gray-600 mb-6">
              Something went wrong while fetching the PIQs.
            </p>
            <Button
              onClick={() => router.refresh()}
              className="bg-primary text-primary-foreground"
            >
              Refresh Page
            </Button>
          </div>
        ) : isLoading ? (
          <div className="relative min-h-[600px] flex flex-col items-center justify-center overflow-hidden">
            {/* Animated background elements */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-purple-900/20 dark:to-blue-900/20"></div>
            
            {/* Floating orbs */}
            <div className="absolute top-20 left-20 w-32 h-32 bg-gradient-to-br from-blue-400/30 to-purple-600/30 rounded-full blur-xl animate-pulse"></div>
            <div className="absolute top-40 right-32 w-24 h-24 bg-gradient-to-br from-pink-400/20 to-blue-500/20 rounded-full blur-lg animate-bounce delay-1000"></div>
            <div className="absolute bottom-32 left-40 w-20 h-20 bg-gradient-to-br from-green-400/25 to-blue-400/25 rounded-full blur-lg animate-pulse delay-500"></div>
            <div className="absolute bottom-20 right-20 w-28 h-28 bg-gradient-to-br from-purple-500/20 to-pink-400/20 rounded-full blur-xl animate-bounce delay-700"></div>
            
            {/* Central content container */}
            <div className="relative z-10 flex flex-col items-center space-y-8">
              {/* Glowing effects around OllieLoader */}
              <div className="relative">
                {/* Pulsing glow effect behind */}
                <div className="absolute -inset-8 bg-gradient-to-br from-blue-500/20 via-purple-500/20 to-pink-500/20 rounded-full animate-pulse blur-xl"></div>
                <div className="absolute -inset-4 bg-gradient-to-br from-blue-400/15 via-purple-400/15 to-pink-400/15 rounded-full animate-ping blur-lg"></div>
                
                {/* OllieLoader */}
                <div className="relative z-10">
                  <OllieLoader size={250} speed={400} showBorder={false} variation="genie" />
                </div>
              </div>
              
              {/* Animated text */}
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent animate-pulse">
                  Crafting Your Essays
                </h2>
                <p className="text-base text-muted-foreground animate-fade-in-up">
                  Generating personalized questions just for you...
                </p>
              </div>
              
              {/* Progress dots */}
              <div className="flex space-x-2">
                <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full animate-bounce"></div>
                <div className="w-3 h-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full animate-bounce delay-100"></div>
                <div className="w-3 h-3 bg-gradient-to-r from-pink-500 to-blue-500 rounded-full animate-bounce delay-200"></div>
                <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-green-500 rounded-full animate-bounce delay-300"></div>
              </div>
              
              {/* Status messages with fade animation */}
              <div className="text-center text-sm text-muted-foreground max-w-md animate-fade-in-up delay-500">
                <div className="animate-pulse">
                  ✨ Analyzing your university and program requirements
                </div>
              </div>
            </div>
            
            {/* Edge fade effects - adjusted for dark theme */}
            <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-background to-transparent pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-background to-transparent pointer-events-none"></div>
          </div>
        ) : (
          <>
            {/* PIQ List using the generic component */}
            <PIQList
              piqs={essayPiq}
              title="Personal Insight Questions"
              badgeText={`${essayPiq.length} Questions`}
              showSearch={true}
              showAddButton={true}
              onAddClick={() => setShowAddDialog(true)}
              emptyStateTitle="No questions available"
              emptyStateDescription="Get started by adding your first question"
            />

            <AddPIQDialog
              open={showAddDialog}
              onOpenChange={setShowAddDialog}
              onSubmit={handleAddPIQ}
            />
          </>
        )}
      </div>
    </div>
  );
}
