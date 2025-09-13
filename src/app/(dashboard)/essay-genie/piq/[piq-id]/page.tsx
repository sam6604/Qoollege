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
import OllieLoader from "@/components/ui/OllieLoader";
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
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/generate_ucq`,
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

    const allQuestionsAnswered = answers.every((a) => a.trim().length >= 250);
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
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/submit_answers_and_generate_drafts`,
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
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-purple-900/20 dark:to-blue-900/20 flex items-center justify-center">
        <div className="text-center space-y-4">
          <OllieLoader size={120} speed={400} variation="genie" showBorder={false} />
          <p className="text-muted-foreground">Loading your essay workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-h-[calc(100vh-25rem)] bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-gray-950 dark:via-slate-900 dark:to-gray-900">
      <div className="container mx-auto px-0 py-0">
        {/* Compact Header */}
        <div className="mb-4 p-4 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 text-white rounded-lg shadow-lg">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 flex-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.back()}
                className="flex items-center gap-1 text-white/80 hover:text-white hover:bg-white/10 h-8 flex-shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <div className="flex items-start gap-3 flex-1">
                <FileText className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h1 className="text-lg font-bold mb-1">Personal Insight Question</h1>
                  <p className="text-blue-100 text-sm leading-relaxed">
                    {piqDetails?.main_piq_question}
                  </p>
                </div>
              </div>
            </div>
            <div className="text-sm text-blue-100 text-right flex-shrink-0">
              <div>{piqDetails?.word_limit || 650} words</div>
              <div>{piqDetails?.ucqs?.length || 0} questions</div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Questions Side */}
          <Card className="shadow-xl border-0 bg-white/70 dark:bg-gray-900/70 backdrop-blur-sm">
            <CardHeader className="pb-3 pt-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-4 w-4 text-blue-600" />
                Reflection Questions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Sub Questions */}
              <ScrollArea className="h-[calc(100vh-25rem)]" type="always">
                <div className="space-y-6 pr-4">
                  {piqDetails?.ucqs?.map((question: Ucqs, index: number) => (
                    <div key={question.id} className="group">
                      <Card className="border-0 bg-gradient-to-r from-slate-50 to-blue-50 dark:from-gray-800 dark:to-gray-700 shadow-md hover:shadow-lg transition-all duration-300">
                        <CardContent className="p-6 space-y-4">
                          <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white font-semibold text-sm">
                              {index + 1}
                            </div>
                            <h3 className="font-medium text-foreground leading-relaxed flex-1">
                              {question.question}
                            </h3>
                          </div>
                          <div className="space-y-2">
                            <Textarea
                              placeholder="Share your thoughts and experiences here... (minimum 250 characters required)"
                              value={answers[index] || ""}
                              onChange={(e) =>
                                handleAnswerChange(index, e.target.value)
                              }
                              className={`min-h-[140px] resize-none border-0 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm shadow-sm focus:shadow-md focus:ring-2 transition-all duration-300 ${
                                (answers[index]?.length || 0) < 250 
                                  ? 'focus:ring-red-500/20' 
                                  : 'focus:ring-blue-500/20'
                              }`}
                            />
                            <div className="flex justify-between items-center text-xs">
                              <span className={`${
                                (answers[index]?.length || 0) < 250 
                                  ? 'text-red-500' 
                                  : 'text-green-600'
                              }`}>
                                {answers[index]?.length || 0} characters
                                {(answers[index]?.length || 0) < 250 && ` (${250 - (answers[index]?.length || 0)} more needed)`}
                              </span>
                              <span className="text-muted-foreground">
                                Minimum: 250 characters
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  ))}
                </div>
              </ScrollArea>

              {/* Modern Generate Button */}
              <div className="flex justify-center pt-6 border-t border-gradient-to-r from-blue-200 to-purple-200 dark:from-gray-700 dark:to-gray-600">
                <div className="text-center space-y-2">
                  <Button
                    onClick={handleGenerate}
                    disabled={!isGenerateEnabled || isGenerating}
                    className="px-12 py-4 text-lg font-semibold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 hover:from-blue-700 hover:via-purple-700 hover:to-pink-700 text-white border-0 shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:scale-105 disabled:transform-none disabled:opacity-50 disabled:hover:shadow-xl"
                  >
                    {isGenerating ? (
                      <div className="flex items-center gap-3">
                        <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                        <span>Crafting Your Essays...</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <Sparkles className="h-5 w-5" />
                        <span>Generate Essay Drafts</span>
                      </div>
                    )}
                  </Button>
                  {!isGenerateEnabled && !isGenerating && (
                    <p className="text-sm text-muted-foreground">
                      {answers.every((a) => a.trim().length >= 250) 
                        ? "Make some changes to regenerate drafts"
                        : "Complete all questions with at least 250 characters each"
                      }
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Drafts will be generated with ~{(piqDetails?.word_limit || 650) * 3} words - you'll need to trim them down to {piqDetails?.word_limit || 650} words
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Drafts Side */}
          <Card className="shadow-xl border-0 bg-white/70 dark:bg-gray-900/70 backdrop-blur-sm">
            <CardHeader className="pb-3 pt-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-4 w-4 text-purple-600" />
                Generated Drafts
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isGenerating ? (
                <div className="flex flex-col items-center justify-center max-h-[calc(100vh-25rem)] space-y-6">
                  <div className="relative">
                    <div className="absolute -inset-4 bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-pink-500/20 rounded-full animate-pulse blur-lg"></div>
                    <OllieLoader size={120} speed={300} variation="genie" showBorder={false} />
                  </div>
                  <div className="text-center space-y-2">
                    <h3 className="text-xl font-semibold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
                      Crafting Your Essays
                    </h3>
                    <p className="text-muted-foreground">
                      Our AI is analyzing your responses and creating personalized drafts...
                    </p>
                    <div className="flex space-x-1 justify-center mt-4">
                      <div className="w-2 h-2 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full animate-bounce delay-100"></div>
                      <div className="w-2 h-2 bg-gradient-to-r from-pink-500 to-blue-500 rounded-full animate-bounce delay-200"></div>
                    </div>
                  </div>
                </div>
              ) : drafts.length > 0 ? (
                <Tabs
                  value={activeTab}
                  onValueChange={setActiveTab}
                  className="h-[calc(100vh-25rem)] flex flex-col"
                >
                  <TabsList className="grid grid-cols-3 mb-6 bg-gradient-to-r from-blue-100 to-purple-100 dark:from-gray-800 dark:to-gray-700 p-1">
                    {drafts.map((_, index) => (
                      <TabsTrigger 
                        key={index} 
                        value={`draft-${index}`}
                        className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-purple-600 data-[state=active]:text-white font-semibold transition-all duration-300"
                      >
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
                        <Card className="border-0 bg-gradient-to-br from-white to-blue-50 dark:from-gray-800 dark:to-gray-900 shadow-lg">
                          <CardContent className="p-6">
                            <div className="prose prose-sm max-w-none dark:prose-invert">
                              <Markdown remarkPlugins={[remarkGfm]}>
                                {draft.content}
                              </Markdown>
                            </div>
                          </CardContent>
                        </Card>
                      </TabsContent>
                    ))}
                  </ScrollArea>
                </Tabs>
              ) : (
                <div className="flex items-center justify-center h-[calc(100vh-25rem)] text-center">
                  <div className="space-y-6">
                    <div className="relative">
                      <div className="absolute -inset-4 bg-gradient-to-r from-blue-200/50 via-purple-200/50 to-pink-200/50 rounded-full blur-xl animate-pulse"></div>
                      <div className="relative p-4 bg-gradient-to-r from-blue-100 to-purple-100 dark:from-gray-800 dark:to-gray-700 rounded-full">
                        <Sparkles className="h-16 w-16 text-gradient-to-r from-blue-600 to-purple-600 mx-auto" />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent mb-3">
                        Ready to Create Magic?
                      </h3>
                      <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">
                        Answer the reflection questions thoughtfully to generate three personalized essay drafts tailored to your unique experiences.
                      </p>
                    </div>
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
