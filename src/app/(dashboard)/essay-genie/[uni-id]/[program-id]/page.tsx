"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, ArrowLeft, BookOpen } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import type { essayPiq } from "@/types/essay-genie";
import LoadingAnimation from "@/components/essay-genie/loading-animation";
import AddPIQDialog from "@/components/essay-genie/add-piq-dialog";
import toast from "react-hot-toast";
import TutorialPopover from "@/components/essay-genie/tutorial-popover";

export default function EssayPIQPage() {
  const [essayPiq, setEssayPiq] = useState<essayPiq[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [universityName, setUniversityName] = useState("");
  const [programName, setProgramName] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const addQuestionButtonRef = useRef<HTMLButtonElement>(null);
  const [hasError, setHasError] = useState(false);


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
    setIsLoading(true);
    setHasError(false)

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
      setHasError(true)
      setIsLoading(false);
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
    setIsLoading(false);
  }, [uniId, programId]);

  useEffect(() => {
    generatePIQ();
  }, [uniId, programId, generatePIQ]);

  const handleAddPIQ = async (question: string, wordLimit: number) => {
    const { data, error } = await tryCatch(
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
    generatePIQ();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <LoadingAnimation size="lg" />
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex flex-col items-center justify-center text-center px-4">
        <h2 className="text-2xl font-bold text-red-600 mb-4">Failed to load essays</h2>
        <p className="text-gray-600 mb-6">Something went wrong while fetching the PIQs.</p>
        <Button onClick={() => router.refresh()} className="bg-primary text-primary-foreground">
          Refresh Page
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-4 px-4">
        <Card className="mb-8 shadow-lg border bg-white">
          <CardContent className="pt-4">
            <div className="text-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push("/essay-genie")}
                className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Button>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {universityName}
              </h1>
              <p className="text-lg text-gray-600">{programName}</p>
            </div>
          </CardContent>
        </Card>

        {/* PIQ List */}
        <Card className="shadow-lg border bg-white">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-blue-600" />
                Personal Insight Questions
              </CardTitle>
              <Button
                ref={addQuestionButtonRef}
                onClick={() => setShowAddDialog(true)}
                className="flex items-center gap-2 bg-primary text-primary-foreground hover:bg-"
              >
                <Plus className="h-4 w-4" />
                Add Question
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {essayPiq.length === 0 ? (
              <div className="text-center py-12">
                <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  No questions available
                </h3>
                <p className="text-gray-600 mb-4">
                  Get started by adding your first question
                </p>
                <Button
                  onClick={() => setShowAddDialog(true)}
                  className="bg-primary text-primary-foreground hover:bg- flex items-center gap-2"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Question
                </Button>
              </div>
            ) : (
              <div className="grid gap-4">
                {essayPiq.map((piq, index) => (
                  <Card
                    key={piq.id}
                    className="border-2 hover:border-blue-200 transition-colors cursor-pointer group"
                  >
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-3">
                            <span className="flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-600 rounded-full text-sm font-semibold">
                              {index + 1}
                            </span>
                          </div>
                          <p className="text-gray-800 leading-relaxed mb-4 line-clamp-3">
                            {piq.question}
                          </p>
                          <div className="text-sm text-gray-500">
                            Word limit: {piq.wordLimit} words
                          </div>
                        </div>
                        <Button
                          onClick={() =>
                            router.push(`/essay-genie/piq/${piq.id}`)
                          }
                          className="ml-4 bg-primary text-primary-foreground hover:bg- group-hover:scale-105 transition-transform"
                        >
                          {piq.ucq_generated ? "Continue" : "Start"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <TutorialPopover
          targetRef={addQuestionButtonRef as React.RefObject<HTMLButtonElement>}
          storageKey="essayGenie_addQuestionTutorialShown"
          title="Missing a Question?"
          description={
            <>
              <p>
                Our Genie has a set of common questions ready for many colleges.
              </p>
              <p className="mt-2">
                If you don&apos;t see a specific question asked by your college,
                click the &quot;Add Question&quot; button to include it!
              </p>
            </>
          }
        />
        <AddPIQDialog
          open={showAddDialog}
          onOpenChange={setShowAddDialog}
          onSubmit={handleAddPIQ}
        />
      </div>
    </div>
  );
}
