"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, Sparkles, FileText, AlertCircle } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import toast from "react-hot-toast";
import {
  generateUcqAction,
  submitAnswersGenerateDraftsAction,
} from "@/lib/actions/essay-genie";
import type {
  GenerateUCQResponse,
  UCQAnswersRequest,
} from "@/lib/actions/essay-genie/types";

interface PiqWorkspaceClientProps {
  user: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    name?: string;
    isActive: boolean;
  };
}

interface UCQ {
  id: string;
  question: string;
  answer?: string;
}

interface Draft {
  id: string;
  content: string;
  created_at: string;
  word_count: number;
}

export default function PiqWorkspaceClient({ user }: PiqWorkspaceClientProps) {
  const [piqDetails, setPiqDetails] = useState<GenerateUCQResponse | null>(
    null
  );
  const [answers, setAnswers] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [activeTab, setActiveTab] = useState("draft-0");

  const [isLoadingPiq, setIsLoadingPiq] = useState(true);
  const [isGeneratingDrafts, setIsGeneratingDrafts] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const params = useParams();
  const router = useRouter();
  const piqId = params["piq-id"] as string;

  // Check terms acceptance (client-side only)
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!localStorage.getItem("essay_genie_terms_acceptance")) {
        router.push("/essay-genie");
      }
    }
  }, [router]);

  // Load PIQ details and UCQ questions
  useEffect(() => {
    if (piqId) {
      loadPiqDetails();
    }
  }, [piqId]);

  // Update answers when PIQ details change
  useEffect(() => {
    if (piqDetails?.ucqs) {
      const initialAnswers = piqDetails.ucqs.map((ucq) => ucq.answer || "");
      setAnswers(initialAnswers);

      // Set drafts if they exist
      if (piqDetails.piq_drafts) {
        setDrafts(piqDetails.piq_drafts);
        if (piqDetails.piq_drafts.length > 0) {
          setActiveTab("draft-0");
        }
      }
    }
  }, [piqDetails]);

  const loadPiqDetails = async () => {
    setIsLoadingPiq(true);
    setHasError(false);
    setErrorMessage("");

    try {
      const result = await generateUcqAction({ piq_id: piqId });

      if (!result.success) {
        throw new Error(result.error || "Failed to load PIQ details");
      }

      setPiqDetails(result.data);
    } catch (error) {
      console.error("Error loading PIQ details:", error);
      setHasError(true);
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to load PIQ workspace"
      );
      toast.error("Failed to load PIQ workspace");
    }

    setIsLoadingPiq(false);
  };

  const handleAnswerChange = (index: number, value: string) => {
    const newAnswers = [...answers];
    newAnswers[index] = value;
    setAnswers(newAnswers);
  };

  const isGenerateEnabled = () => {
    return (
      piqDetails?.ucqs &&
      answers.every((answer, index) => {
        return answer.trim().length >= 250; // Minimum 250 characters per answer
      })
    );
  };

  const handleGenerateDrafts = async () => {
    if (!piqDetails?.submission_id || !piqDetails?.ucqs) {
      toast.error("PIQ details not loaded properly");
      return;
    }

    const formattedAnswers = piqDetails.ucqs.map((ucq, index) => ({
      question_id: ucq.id,
      answer: answers[index] || "",
    }));

    setIsGeneratingDrafts(true);

    try {
      const result = await submitAnswersGenerateDraftsAction({
        submission_id: piqDetails.submission_id,
        answers: formattedAnswers,
      });

      if (!result.success) {
        throw new Error(result.error || "Failed to generate drafts");
      }

      // Format drafts from the response
      const newDrafts = result.data.drafts.map(
        (content: string, index: number) => ({
          id: `draft-${index}`,
          content,
          created_at: new Date().toISOString(),
          word_count: content.split(/\s+/).length,
        })
      );

      setDrafts(newDrafts);
      setActiveTab("draft-0");
      toast.success(result.data.message || "Drafts generated successfully!");
    } catch (error) {
      console.error("Error generating drafts:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to generate drafts"
      );
    }

    setIsGeneratingDrafts(false);
  };

  const handleRetry = () => {
    loadPiqDetails();
  };

  const handleGoBack = () => {
    router.back();
  };

  // Loading state
  if (isLoadingPiq) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-purple-900/20 dark:to-blue-900/20 flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md mx-auto px-4">
          <div className="relative">
            <div className="absolute -inset-4 bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-pink-500/20 rounded-full animate-pulse blur-lg"></div>
            <div className="relative animate-spin rounded-full h-16 w-16 border-4 border-primary border-t-transparent mx-auto"></div>
          </div>
          <div>
            <h2 className="text-xl font-semibold mb-2">
              Loading Essay Workspace
            </h2>
            <p className="text-muted-foreground text-sm">
              Setting up your personalized essay environment...
            </p>
          </div>
          <div className="flex space-x-1 justify-center">
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce delay-100"></div>
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce delay-200"></div>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (hasError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <h2 className="text-2xl font-bold text-destructive mb-4">
            Failed to Load Workspace
          </h2>
          <p className="text-muted-foreground mb-6">
            {errorMessage ||
              "Something went wrong while loading your essay workspace."}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button onClick={handleRetry} variant="default">
              Try Again
            </Button>
            <Button onClick={handleGoBack} variant="outline">
              Go Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/30 via-purple-50/30 to-pink-50/30 dark:from-gray-900 dark:via-purple-900/10 dark:to-blue-900/10">
      <div className="container mx-auto px-4 py-6 h-screen flex flex-col">
        {/* Header */}
        <div className="mb-6 p-4 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 text-white rounded-lg shadow-lg flex-shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 flex-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGoBack}
                className="flex items-center gap-1 text-white/80 hover:text-white hover:bg-white/10 h-8 flex-shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <div className="flex items-start gap-3 flex-1">
                <FileText className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h1 className="text-lg font-bold mb-1">
                    Personal Insight Question
                  </h1>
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

        {/* Main Content - Using flex-1 to take remaining height */}
        <div className="grid lg:grid-cols-2 gap-6 flex-1 min-h-0">
          {/* Questions Side */}
          <Card className="shadow-xl border-0 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm flex flex-col">
            <CardHeader className="pb-3 pt-4 flex-shrink-0">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-4 w-4 text-blue-600" />
                Reflection Questions
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col space-y-4 min-h-0 p-4">
              {/* Questions Scroll Area with explicit height */}
              <div className="flex-1 min-h-0">
                <ScrollArea className="h-full pr-2">
                  <div className="space-y-4 pr-2">
                    {piqDetails?.ucqs?.map((question: UCQ, index: number) => (
                      <Card
                        key={question.id}
                        className="border-0 bg-gradient-to-r from-slate-50 to-blue-50 dark:from-gray-800 dark:to-gray-700 shadow-md"
                      >
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 w-6 h-6 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white font-semibold text-xs">
                              {index + 1}
                            </div>
                            <h3 className="font-medium text-foreground text-sm leading-relaxed flex-1">
                              {question.question}
                            </h3>
                          </div>
                          <div className="space-y-2">
                            <Textarea
                              placeholder="Share your thoughts and experiences... (minimum 250 characters)"
                              value={answers[index] || ""}
                              onChange={(e) =>
                                handleAnswerChange(index, e.target.value)
                              }
                              className={`min-h-[120px] resize-none border-0 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm shadow-sm focus:shadow-md focus:ring-2 transition-all duration-300 text-sm ${
                                (answers[index]?.length || 0) < 250
                                  ? "focus:ring-red-500/20"
                                  : "focus:ring-blue-500/20"
                              }`}
                            />
                            <div className="flex justify-between items-center text-xs">
                              <span
                                className={`${
                                  (answers[index]?.length || 0) < 250
                                    ? "text-red-500"
                                    : "text-green-600"
                                }`}
                              >
                                {answers[index]?.length || 0} characters
                                {(answers[index]?.length || 0) < 250 &&
                                  ` (${250 - (answers[index]?.length || 0)} more needed)`}
                              </span>
                              <span className="text-muted-foreground">
                                Min: 250 chars
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              {/* Generate Button */}
              <div className="flex justify-center pt-4 border-t border-border flex-shrink-0">
                <div className="text-center space-y-2">
                  <Button
                    onClick={handleGenerateDrafts}
                    disabled={!isGenerateEnabled() || isGeneratingDrafts}
                    className="px-8 py-3 text-base font-semibold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 hover:from-blue-700 hover:via-purple-700 hover:to-pink-700 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 disabled:transform-none disabled:opacity-50"
                  >
                    {isGeneratingDrafts ? (
                      <div className="flex items-center gap-3">
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                        <span>Crafting Essays...</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <Sparkles className="h-4 w-4" />
                        <span>Generate Essay Drafts</span>
                      </div>
                    )}
                  </Button>
                  {!isGenerateEnabled() && !isGeneratingDrafts && (
                    <p className="text-xs text-muted-foreground">
                      Complete all questions with at least 250 characters each
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                    Generate 3 personalized drafts (~
                    {(piqDetails?.word_limit || 650) * 3} words total)
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Drafts Side */}
          <Card className="shadow-xl border-0 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm flex flex-col">
            <CardHeader className="pb-3 pt-4 flex-shrink-0">
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-4 w-4 text-purple-600" />
                Generated Drafts
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col min-h-0 p-4">
              {isGeneratingDrafts ? (
                <div className="flex-1 flex flex-col items-center justify-center space-y-6">
                  <div className="relative">
                    <div className="absolute -inset-4 bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-pink-500/20 rounded-full animate-pulse blur-lg"></div>
                    <div className="relative animate-spin rounded-full h-16 w-16 border-4 border-primary border-t-transparent"></div>
                  </div>
                  <div className="text-center space-y-2">
                    <h3 className="text-xl font-semibold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
                      Crafting Your Essays
                    </h3>
                    <p className="text-muted-foreground text-sm max-w-md">
                      Our AI is analyzing your responses and creating
                      personalized drafts...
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
                  className="flex-1 flex flex-col min-h-0"
                >
                  <TabsList className="grid grid-cols-3 mb-4 bg-gradient-to-r from-blue-100 to-purple-100 dark:from-gray-800 dark:to-gray-700 p-1 flex-shrink-0">
                    {drafts.map((_, index) => (
                      <TabsTrigger
                        key={index}
                        value={`draft-${index}`}
                        className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-purple-600 data-[state=active]:text-white font-semibold transition-all duration-300 text-sm"
                      >
                        Draft {index + 1}
                      </TabsTrigger>
                    ))}
                  </TabsList>

                  <div className="flex-1 min-h-0">
                    {drafts.map((draft, index) => (
                      <TabsContent
                        key={index}
                        value={`draft-${index}`}
                        className="h-full m-0"
                      >
                        <ScrollArea className="h-full">
                          <Card className="border-0 bg-gradient-to-br from-white to-blue-50 dark:from-gray-800 dark:to-gray-900 shadow-lg mr-2">
                            <CardContent className="p-6">
                              <div className="prose prose-sm max-w-none dark:prose-invert">
                                <Markdown remarkPlugins={[remarkGfm]}>
                                  {draft.content}
                                </Markdown>
                              </div>
                            </CardContent>
                          </Card>
                        </ScrollArea>
                      </TabsContent>
                    ))}
                  </div>
                </Tabs>
              ) : (
                <div className="flex-1 flex items-center justify-center text-center">
                  <div className="space-y-4 max-w-sm mx-auto">
                    <div className="relative">
                      <div className="absolute -inset-4 bg-gradient-to-r from-blue-200/50 via-purple-200/50 to-pink-200/50 rounded-full blur-xl animate-pulse"></div>
                      <div className="relative p-4 bg-gradient-to-r from-blue-100 to-purple-100 dark:from-gray-800 dark:to-gray-700 rounded-full">
                        <Sparkles className="h-12 w-12 text-primary mx-auto" />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-lg font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">
                        Ready to Create?
                      </h3>
                      <p className="text-muted-foreground text-sm leading-relaxed">
                        Answer the reflection questions thoughtfully to generate
                        three personalized essay drafts tailored to your
                        experiences.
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
