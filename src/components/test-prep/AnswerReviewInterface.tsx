"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { getTestSession, getQuestion } from "./api";
import type { SingleQuestionResponse } from "@/types/test-prep";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import { LaTeXRenderer } from "@/components/latex-renderer";
import { cn } from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import { useSidebar } from "@/components/ui/sidebar";
import { useRouter } from "next/navigation";

const HINTS_PREF_KEY = "testPrep.review.showHints";
const EXPL_PREF_KEY = "testPrep.review.showExplanations";

export default function AnswerReviewInterface({ testId }: { testId: string }) {
  const { isMobile, setOpenMobile, setOpen } = useSidebar();
  const router = useRouter();

  // Close sidebar when review interface loads for better focus
  useEffect(() => {
    if (isMobile) {
      setOpenMobile(false);
    } else {
      setOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty dependency array - only run once on mount

  const { data: session } = useQuery({
    queryKey: ["test-session", testId],
    queryFn: () => getTestSession(testId),
  });

  const ids = useMemo(() => {
    const arr: string[] = [];
    if (!session) return arr;
    Object.values(session.questions_by_subject).forEach((a) => arr.push(...a));
    return arr;
  }, [session]);

  const [index, setIndex] = useState(0);
  const qid = ids[index];
  const { data: q } = useQuery<SingleQuestionResponse>({
    queryKey: ["review-question", testId, qid],
    queryFn: () => getQuestion(testId, qid),
    enabled: Boolean(qid),
  });

  const total = session?.test_info.total_questions ?? 0;
  const answered = session?.test_info.answered_questions ?? 0;
  const progress = total ? Math.round((answered / total) * 100) : 0;

  const content = q?.question_data.content as any | undefined;
  const isMCQ = q?.question_data.visual_type
    ?.toString()
    .toLowerCase()
    .includes("mcq");
  const promptText = content?.question_text ?? content?.question ?? "";
  const options: string[] = Array.isArray(content?.options)
    ? content.options
    : [];
  const correct =
    (q?.question_data?.correct_answer as number[] | undefined) ??
    (content?.correct_answer as number[] | undefined) ??
    (content?.correctAns as number[] | undefined) ??
    [];
  const userAns: number[] = q?.question_data.user_response?.ans ?? [];
  const isUnanswered = !q?.question_data.user_response;

  // User preferences (persisted)
  const [showHintsDefault, setShowHintsDefault] = useState<boolean>(true);
  const [showExplanationsDefault, setShowExplanationsDefault] =
    useState<boolean>(false);

  // Load preferences from localStorage on mount
  useEffect(() => {
    try {
      const h = localStorage.getItem(HINTS_PREF_KEY);
      const e = localStorage.getItem(EXPL_PREF_KEY);
      if (h !== null) setShowHintsDefault(h === "true");
      if (e !== null) setShowExplanationsDefault(e === "true");
    } catch (error) {
      console.warn("Failed to load preferences from localStorage:", error);
    }
  }, []);

  // Save preferences to localStorage when they change
  useEffect(() => {
    try {
      localStorage.setItem(HINTS_PREF_KEY, String(showHintsDefault));
    } catch (error) {
      console.warn("Failed to save hints preference:", error);
    }
  }, [showHintsDefault]);

  useEffect(() => {
    try {
      localStorage.setItem(EXPL_PREF_KEY, String(showExplanationsDefault));
    } catch (error) {
      console.warn("Failed to save explanations preference:", error);
    }
  }, [showExplanationsDefault]);

  // Per-question visibility state
  const [isHintOpen, setIsHintOpen] = useState(false);
  const [isExplanationOpen, setIsExplanationOpen] = useState(false);

  // Update visibility when question changes OR when preferences change
  useEffect(() => {
    const hasHint = Boolean(content?.hint);
    const hasExplanation = Boolean(content?.explanation);

    // Set visibility based on content availability and user preferences
    setIsHintOpen(hasHint && showHintsDefault);
    setIsExplanationOpen(hasExplanation && showExplanationsDefault);
  }, [
    qid,
    content?.hint,
    content?.explanation,
    showHintsDefault,
    showExplanationsDefault,
  ]);

  // Handlers for preference changes with immediate effect
  const handleHintsDefaultChange = useCallback(
    (checked: boolean) => {
      setShowHintsDefault(checked);
      // Immediately apply to current question if it has a hint
      if (content?.hint) {
        setIsHintOpen(checked);
      }
    },
    [content?.hint]
  );

  const handleExplanationsDefaultChange = useCallback(
    (checked: boolean) => {
      setShowExplanationsDefault(checked);
      // Immediately apply to current question if it has an explanation
      if (content?.explanation) {
        setIsExplanationOpen(checked);
      }
    },
    [content?.explanation]
  );

  // Navigation handlers
  const handlePrevious = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleNext = useCallback(() => {
    setIndex((i) => Math.min(ids.length - 1, i + 1));
  }, [ids.length]);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="sticky top-16 z-10 bg-background p-3 rounded-md border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="h-8"
            aria-label="Go back"
          >
            <ChevronLeft className="h-4 w-4 mr-1" /> Back
          </Button>
          <Badge variant="secondary">
            {q?.question_data.question_number ?? index + 1}/
            {q?.question_data.total_questions ?? total}
          </Badge>
          <Progress value={progress} className="w-48" />
          {q?.question_data.subject && (
            <Badge>{String(q?.question_data.subject).toUpperCase()}</Badge>
          )}
          {q?.question_data.difficulty && (
            <Badge variant="outline">
              {String(q?.question_data.difficulty).toUpperCase()}
            </Badge>
          )}
          {typeof q?.question_data?.is_correct === "boolean" && (
            <Badge
              variant={q.question_data.is_correct ? "default" : "destructive"}
              className="ml-1"
            >
              {q.question_data.is_correct ? "Correct" : "Incorrect"}
            </Badge>
          )}
          {isUnanswered && (
            <Badge variant="secondary" className="ml-1">
              Unanswered
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="text-xs text-muted-foreground">
                  {answered}/{total} answered
                </div>
              </TooltipTrigger>
              <TooltipContent>Overall progress</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Preferences Controls */}
      <div className="rounded-md border p-3 bg-muted/20 flex flex-wrap items-center gap-4">
        <div className="text-sm font-medium">Reveal by default:</div>
        <div className="flex items-center gap-2">
          <Switch
            checked={showHintsDefault}
            onCheckedChange={handleHintsDefaultChange}
            id="pref-hints"
          />
          <label htmlFor="pref-hints" className="text-sm cursor-pointer">
            Hints
          </label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label="Hints preference info"
                >
                  <Lightbulb className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Always show hints when available</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            checked={showExplanationsDefault}
            onCheckedChange={handleExplanationsDefaultChange}
            id="pref-explanations"
          />
          <label htmlFor="pref-explanations" className="text-sm cursor-pointer">
            Explanations
          </label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label="Explanations preference info"
                >
                  <ShieldCheck className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Always show explanations when available
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-4">
          {!q ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-muted-foreground">Loading question...</div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-sm text-muted-foreground mb-4">
                Question {q.question_data.question_number} of{" "}
                {q.question_data.total_questions}
              </div>

              {/* Check if this is a paragraph-based question */}
              {"paragraph" in (content ?? {}) && content?.paragraph ? (
                <div className="grid gap-6 lg:grid-cols-2">
                  {/* Left Column - Paragraph */}
                  <div className="space-y-3">
                    <div className="text-sm font-medium text-muted-foreground">
                      Reading Passage
                    </div>
                    <div className="rounded-lg border bg-gradient-to-br from-blue-50/50 to-indigo-50/50 p-4 shadow-sm">
                      {Array.isArray(content.paragraph) ? (
                        <div className="text-sm leading-relaxed">
                          {content.paragraph.map(
                            (line: string, lineIndex: number) => {
                              const lineNumber = lineIndex + 1;
                              const isHighlighted =
                                content.line_references?.includes(lineNumber);
                              return (
                                <span
                                  key={lineIndex}
                                  className={cn(
                                    isHighlighted &&
                                      "bg-yellow-200/60 px-1 rounded"
                                  )}
                                >
                                  <LaTeXRenderer
                                    content={line}
                                    className="inline"
                                  />
                                  {lineIndex < content.paragraph.length - 1 &&
                                    " "}
                                </span>
                              );
                            }
                          )}
                        </div>
                      ) : (
                        <LaTeXRenderer
                          content={content.paragraph}
                          className="text-sm leading-relaxed whitespace-pre-wrap"
                        />
                      )}
                    </div>
                    {content.line_references &&
                      content.line_references.length > 0 && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <div className="w-3 h-3 bg-yellow-200/60 rounded"></div>
                          <span>
                            Highlighted text is referenced in the question
                          </span>
                        </div>
                      )}
                  </div>

                  {/* Right Column - Question and Options */}
                  <div className="space-y-4">
                    <div className="space-y-3">
                      <div className="text-sm font-medium text-muted-foreground">
                        Question
                      </div>
                      <div className="font-medium text-lg leading-relaxed">
                        <LaTeXRenderer content={promptText} />
                      </div>
                    </div>

                    {isMCQ && (
                      <div className="space-y-3">
                        <div className="text-sm font-medium text-muted-foreground">
                          Answer Choices
                        </div>
                        <div className="space-y-3">
                          {options.map((opt, i) => {
                            const isSelected = userAns.includes(i);
                            const isCorrect = correct.includes(i);
                            const bgClass = isCorrect
                              ? "bg-green-50 border-green-300 text-green-900 shadow-sm"
                              : isSelected
                                ? "bg-red-50 border-red-300 text-red-900 shadow-sm"
                                : "bg-background border-border hover:bg-muted/50";

                            return (
                              <div
                                key={i}
                                className={`rounded-lg border-2 p-4 transition-all duration-200 ${bgClass}`}
                              >
                                <div className="flex items-start gap-3">
                                  <span className="flex-shrink-0 w-8 h-8 rounded-full border-2 border-current flex items-center justify-center text-sm font-bold">
                                    {String.fromCharCode(65 + i)}
                                  </span>
                                  <LaTeXRenderer
                                    content={opt}
                                    className="text-sm leading-relaxed flex-1"
                                  />
                                  <div className="flex flex-col gap-1">
                                    {isSelected && !isCorrect && (
                                      <span className="text-xs font-medium bg-red-100 text-red-800 px-2 py-1 rounded">
                                        Your answer
                                      </span>
                                    )}
                                    {isCorrect && (
                                      <span className="text-xs font-medium bg-green-100 text-green-800 px-2 py-1 rounded">
                                        Correct
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Non-paragraph questions - original layout */
                <div className="space-y-4">
                  <div className="font-medium text-lg">
                    <LaTeXRenderer content={promptText} />
                  </div>

                  {isMCQ && (
                    <ul className="space-y-2">
                      {options.map((opt, i) => {
                        const isSelected = userAns.includes(i);
                        const isCorrect = correct.includes(i);
                        const bg = isCorrect
                          ? "bg-green-50 border-green-200 text-green-900"
                          : isSelected
                            ? "bg-red-50 border-red-200 text-red-900"
                            : "bg-background border-border";
                        return (
                          <li
                            key={i}
                            className={`text-sm p-3 rounded-md border transition-colors ${bg}`}
                          >
                            <div className="flex items-start gap-2">
                              <span className="font-medium text-xs mt-0.5 min-w-[1.5rem]">
                                {String.fromCharCode(65 + i)}.
                              </span>
                              <LaTeXRenderer
                                content={opt}
                                className="flex-1"
                                compactSpacing={true}
                              />
                              {isSelected && !isCorrect && (
                                <span className="text-xs font-medium bg-red-100 text-red-800 px-2 py-1 rounded">
                                  Your answer
                                </span>
                              )}
                              {isCorrect && (
                                <span className="text-xs font-medium bg-green-100 text-green-800 px-2 py-1 rounded">
                                  Correct
                                </span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {(content?.hint || content?.explanation) && (
                <Separator className="my-4" />
              )}

              {/* Hint Section */}
              {content?.hint && (
                <div className="rounded-md border border-yellow-200 bg-yellow-50">
                  <div className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-2 font-medium text-yellow-800">
                      <Lightbulb className="h-4 w-4" /> Hint
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setIsHintOpen((v) => !v)}
                      className="h-7 px-2 text-yellow-800 hover:bg-yellow-100"
                    >
                      {isHintOpen ? (
                        <span className="inline-flex items-center gap-1">
                          <EyeOff className="h-4 w-4" /> Hide
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-4 w-4" /> Show
                        </span>
                      )}
                    </Button>
                  </div>
                  {isHintOpen ? (
                    <div className="px-3 pb-3">
                      <LaTeXRenderer
                        content={content.hint}
                        className="text-sm text-yellow-900 whitespace-pre-wrap leading-relaxed"
                      />
                    </div>
                  ) : (
                    <div className="px-3 pb-3">
                      <p className="text-xs text-yellow-700 italic">
                        Click "Show" to reveal the hint
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Explanation Section */}
              {content?.explanation && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50">
                  <div className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-2 font-medium text-emerald-800">
                      <ShieldCheck className="h-4 w-4" /> Explanation
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setIsExplanationOpen((v) => !v)}
                      className="h-7 px-2 text-emerald-800 hover:bg-emerald-100"
                    >
                      {isExplanationOpen ? (
                        <span className="inline-flex items-center gap-1">
                          <EyeOff className="h-4 w-4" /> Hide
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-4 w-4" /> Show
                        </span>
                      )}
                    </Button>
                  </div>
                  {isExplanationOpen ? (
                    <div className="px-3 pb-3">
                      <LaTeXRenderer
                        content={content.explanation}
                        className="text-sm text-emerald-900 whitespace-pre-wrap leading-relaxed"
                      />
                    </div>
                  ) : (
                    <div className="px-3 pb-3">
                      <p className="text-xs text-emerald-700 italic">
                        Click "Show" to reveal the explanation
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button
          variant="outline"
          onClick={handlePrevious}
          disabled={index === 0}
        >
          <ChevronLeft className="h-4 w-4 mr-1" /> Previous
        </Button>
        <Button onClick={handleNext} disabled={index >= ids.length - 1}>
          Next <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}
