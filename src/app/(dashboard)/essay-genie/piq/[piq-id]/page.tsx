"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, Sparkles, FileText } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import { useQuery } from "@tanstack/react-query";
import type { Ucqs, PiqDetails, PiqDrafts } from "@/types/essay-genie";
import LoadingAnimation, {
  SubmissionLoadingAnimation,
} from "@/components/essay-genie/loading-animation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import toast from "react-hot-toast";

export default function EssayGeneratorPage() {
  const [answers, setAnswers] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState("draft-0");
  const [drafts, setDrafts] = useState<PiqDrafts[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [initialAnswers, setInitialAnswers] = useState<string[]>([]);
  const [isGenerateEnabled, setIsGenerateEnabled] = useState(false);

  const params = useParams();
  const router = useRouter();
  const piqId = params["piq-id"];

  useEffect(() => {
    if (!localStorage.getItem("essay_genie_terms_acceptance")) {
      router.push("/essay-genie");
    }
  }, [router]);

  const { data: piqDetails, isLoading: isPiqLoading } = useQuery<PiqDetails>({
    queryKey: ["piqDetails", piqId],
    queryFn: async () => {
      if (!piqId) return;

      const { data, error } = await tryCatch(
        fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay_genie/generate_ucq`,
          {
            method: "POST",
            body: JSON.stringify({ piq_id: piqId }),
          }
        )
      );

      if (error) {
        throw new Error("Failed to fetch PIQ details");
      }

      return await data.json();
    },
  });

  // Handle data when it changes
  useEffect(() => {
    if (piqDetails?.ucqs) {
      const initialAnswers = piqDetails.ucqs.map(
        (ucq: Ucqs) => ucq.answer || ""
      );
      setAnswers(initialAnswers);
      setInitialAnswers(initialAnswers);

      if (piqDetails.piq_drafts && Array.isArray(piqDetails.piq_drafts)) {
        setDrafts(piqDetails.piq_drafts as PiqDrafts[]);
      } else {
        setDrafts([]);
      }
    }
  }, [piqDetails]);

  // Check if generation should be enabled
  useEffect(() => {
    if (!piqDetails?.ucqs) return;

    const allQuestionsAnswered = answers.every((a) => a.trim().length > 0);
    const hasChanged = answers.some(
      (a, i) => a.trim() !== (initialAnswers[i]?.trim() || "")
    );
    setIsGenerateEnabled(allQuestionsAnswered && hasChanged);
  }, [answers, piqDetails?.ucqs, initialAnswers]);

  const handleAnswerChange = (index: number, value: string) => {
    const newAnswers = [...answers];
    newAnswers[index] = value;
    setAnswers(newAnswers);
  };

  const handleGenerate = async () => {
    if (!piqDetails?.ucqs) {
      toast.error("Error: PIQ details not loaded.");
      return;
    }

    const formattedAnswers = piqDetails.ucqs.map(
      (question: Ucqs, index: number) => ({
        question_id: question.id,
        answer: answers[index],
      })
    );

    setIsGenerating(true);

    const { data, error } = await tryCatch(
      fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay_genie/submit_answers_and_generate_drafts`,
        {
          method: "POST",
          body: JSON.stringify({
            submission_id: piqDetails.submission_id,
            answers: formattedAnswers,
          }),
        }
      )
    );

    if (error) {
      console.error("Error generating essay:", error);
      toast.error("Failed to generate essay. Please try again.");
      setIsGenerating(false);
      return;
    }

    const result = await data.json();

    if (result && Array.isArray(result.drafts)) {
      setDrafts(
        result.drafts.map((draft: PiqDrafts, index: number) => ({
          id: index,
          content: draft,
        }))
      );
      setActiveTab("draft-0");
      toast.success(result.message || "Drafts generated successfully!");
      setInitialAnswers([...answers]);
    } else {
      toast.error("Unexpected response format for drafts.");
    }

    setIsGenerating(false);
  };

  if (isPiqLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <LoadingAnimation size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="container mx-auto py-8 px-4">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Questions Side */}
          <Card className="shadow-lg border bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                Personal Insight Question
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Main PIQ Question */}
              <div className="p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                <p className="text-gray-800 leading-relaxed">
                  <span className="font-semibold text-blue-900">PIQ: </span>
                  {piqDetails?.main_piq_question}
                </p>
              </div>

              {/* Sub Questions */}
              <ScrollArea className="h-[400px]" type="always">
                <div className="space-y-6 pr-4">
                  {piqDetails?.ucqs?.map((question: Ucqs, index: number) => (
                    <div key={question.id} className="space-y-3">
                      <h3 className="font-medium text-gray-800 leading-relaxed">
                        <span className="text-blue-600 font-semibold">
                          {index + 1}.{" "}
                        </span>
                        {question.question}
                      </h3>
                      <Textarea
                        placeholder="Share your thoughts here..."
                        value={answers[index] || ""}
                        onChange={(e) =>
                          handleAnswerChange(index, e.target.value)
                        }
                        className="min-h-[120px] resize-none border-2 focus:border-blue-500 transition-colors"
                      />
                    </div>
                  ))}
                </div>
              </ScrollArea>

              {/* Generate Button */}
              <div className="flex justify-end pt-4 border-t">
                <Button
                  onClick={handleGenerate}
                  disabled={!isGenerateEnabled || isGenerating}
                  className="px-8 py-3 bg-primary text-primary-foreground hover:bg- transition-all duration-300 transform hover:scale-105 disabled:transform-none disabled:opacity-50"
                >
                  {isGenerating ? (
                    <div className="flex items-center gap-2">
                      <span>Generating...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5" />
                      <span>Generate Drafts</span>
                    </div>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Drafts Side */}
          <Card className="shadow-lg border bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-purple-600" />
                Generated Drafts
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isGenerating ? (
                <div className="flex items-center justify-center h-[500px]">
                  <SubmissionLoadingAnimation size="lg" />
                </div>
              ) : drafts.length > 0 ? (
                <Tabs
                  value={activeTab}
                  onValueChange={setActiveTab}
                  className="h-[620px] flex flex-col"
                >
                  <TabsList className="grid grid-cols-3 mb-4">
                    {drafts.map((_, index) => (
                      <TabsTrigger key={index} value={`draft-${index}`}>
                        Draft {index + 1}
                      </TabsTrigger>
                    ))}
                  </TabsList>

                  <ScrollArea className="flex-1" type="always">
                    {drafts.map((draft, index) => (
                      <TabsContent
                        key={index}
                        value={`draft-${index}`}
                        className="mt-0 h-full"
                      >
                        <div className="prose prose-sm max-w-none p-4 bg-gray-50 rounded-lg">
                          <Markdown remarkPlugins={[remarkGfm]}>
                            {draft.content}
                          </Markdown>
                        </div>
                      </TabsContent>
                    ))}
                  </ScrollArea>
                </Tabs>
              ) : (
                <div className="flex items-center justify-center h-[500px] text-center">
                  <div>
                    <Sparkles className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      Ready to create magic?
                    </h3>
                    <p className="text-gray-600">
                      Answer the questions and generate your personalized essay
                      drafts.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
