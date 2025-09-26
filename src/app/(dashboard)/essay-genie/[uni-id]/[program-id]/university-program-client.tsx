"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Target, Plus } from "lucide-react";
import type { essayPiq } from "@/types/essay-genie";
import AddPIQDialog from "@/components/essay-genie/add-piq-dialog";
import PIQList from "@/components/essay-genie/piq-list";
import { generatePiqAction, addPiqAction } from "@/lib/actions/essay-genie";
import toast from "react-hot-toast";

interface UniversityProgramClientProps {
  user: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    name?: string;
    isActive: boolean;
  };
  initialData?: {
    piqs: essayPiq[];
    universityName: string;
    programName: string;
  };
  uniId?: string;
  programId?: string;
}

export default function UniversityProgramClient({
  user,
  initialData,
  uniId: propUniId,
  programId: propProgramId,
}: UniversityProgramClientProps) {
  const [essayPiq, setEssayPiq] = useState<essayPiq[]>(initialData?.piqs || []);
  const [isLoading, setIsLoading] = useState(!initialData);
  const [universityName, setUniversityName] = useState(
    initialData?.universityName || ""
  );
  const [programName, setProgramName] = useState(
    initialData?.programName || ""
  );
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [hasError, setHasError] = useState(false);

  const router = useRouter();
  const params = useParams();
  const uniId = propUniId || (params["uni-id"] as string);
  const programId = propProgramId || (params["program-id"] as string);

  // Check terms acceptance (client-side only)
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!localStorage.getItem("essay_genie_terms_acceptance")) {
        router.push("/essay-genie");
      }
    }
  }, [router]);

  const generatePIQ = useCallback(async () => {
    if (!uniId || !programId) return;

    setIsLoading(true);
    setHasError(false);

    // Minimum loading time for better UX
    const minLoadingTime = new Promise((resolve) => setTimeout(resolve, 3000));

    try {
      const [result] = await Promise.all([
        generatePiqAction({
          university_id: uniId,
          program_id: programId,
          word_limit: 650, // Default Common App word limit
        }),
        minLoadingTime,
      ]);

      if (!result.success) {
        throw new Error(result.error || "Failed to generate PIQs");
      }

      if (!result.data) {
        throw new Error("No data received from server");
      }

      // Set university and program names
      setUniversityName(result.data.university_name);
      setProgramName(result.data.program_name);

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

      setEssayPiq(essayQuestions);
    } catch (error) {
      console.error("Error generating PIQs:", error);
      toast.error("Failed to load essay prompts. Please try again.");
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, [uniId, programId]);

  // Load PIQs on mount only if we don't have initial data
  useEffect(() => {
    if (uniId && programId && !initialData) {
      generatePIQ();
    }
  }, [uniId, programId, generatePIQ, initialData]);

  const handleAddPIQ = async (question: string, wordLimit: number) => {
    try {
      const result = await addPiqAction({
        university_id: uniId,
        program_id: programId,
        question: question.trim(),
        word_limit: wordLimit,
        is_active: true, // New PIQs should be active by default
      });

      if (!result.success) {
        throw new Error(result.error || "Failed to add question");
      }

      if (!result.data) {
        throw new Error("No data received from server");
      }

      // Create new PIQ object
      const newPIQ: essayPiq = {
        id: result.data.PIQ_id,
        universityId: uniId,
        programId: programId,
        question: result.data.question,
        wordLimit: result.data.word_limit || 250, // Default to 250 if null
        ucq_generated: false, // User-created PIQs don't have UCQ generated initially
        universityName,
        programName,
      };

      setEssayPiq((prev) => [...prev, newPIQ]);
      toast.success("Essay prompt added successfully!");
    } catch (error) {
      console.error("Error adding PIQ:", error);
      toast.error("Failed to add essay prompt. Please try again.");
      throw error; // Re-throw to let AddPIQDialog handle the error state
    }
  };

  const handleRetry = () => {
    generatePIQ();
  };

  const handleGoBack = () => {
    router.push("/essay-genie/university-specific");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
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
    );
  }

  if (hasError) {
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
            <Button onClick={handleRetry} variant="default">
              Try Again
            </Button>
            <Button onClick={handleGoBack} variant="outline">
              Choose Different Program
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-4 px-4 max-w-4xl mx-auto">
        {/* Header */}
        <div className="space-y-4 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleGoBack}
                className="h-8 w-8"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold">{universityName}</h1>
                <p className="text-sm text-muted-foreground">{programName}</p>
              </div>
            </div>
            <Target className="h-7 w-7 text-primary" />
          </div>

          {/* Program Info */}
          <div className="bg-gradient-to-r from-primary/5 to-primary/10 border border-primary/20 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">
              These are the essay prompts for <strong>{programName}</strong> at{" "}
              <strong>{universityName}</strong>. Click on any prompt to start
              creating your personalized essay with our AI assistant.
            </p>
          </div>
        </div>

        {/* PIQ List */}
        <PIQList
          piqs={essayPiq}
          title="Program-Specific Essay Prompts"
          subtitle={`Essay prompts for ${programName}`}
          badgeText={`${essayPiq.length} Prompts`}
          badgeIcon={<Target className="h-5 w-5 text-primary" />}
          showSearch={essayPiq.length > 5}
          showAddButton={true}
          onAddClick={() => setShowAddDialog(true)}
          emptyStateTitle="No prompts available"
          emptyStateDescription="Something went wrong. Try refreshing or go back to select a different program."
        />

        {/* Add PIQ Dialog */}
        <AddPIQDialog
          open={showAddDialog}
          onOpenChange={setShowAddDialog}
          onSubmit={handleAddPIQ}
        />
      </div>
    </div>
  );
}
