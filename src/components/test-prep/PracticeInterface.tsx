"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { LaTeXRenderer } from "@/components/latex-renderer";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Keyboard,
  CheckCircle,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useSidebar } from "@/components/ui/sidebar";
import toast from "react-hot-toast";
import {
  getCurrentPracticeQuestion,
  getNextPracticeQuestion,
  submitPracticeAnswer,
  revealPracticeContent,
  completePracticeSession,
  markQuestionUnpublished,
} from "@/lib/actions/test-prep";
import { getUserInfo } from "@/lib/actions/user/get-user-info";
import { isPaidUser as checkIsPaidUser } from "@/lib/utils/subscription";
import { cn } from "@/lib/utils";

// Build-time constant - Next.js will replace this at build time and eliminate dead code in production
const IS_DEVELOPMENT = process.env.NODE_ENV === "development";

interface PracticeInterfaceProps {
  practiceSessionId: string;
}

export default function PracticeInterface({
  practiceSessionId,
}: PracticeInterfaceProps) {
  const router = useRouter();
  const { isMobile, setOpenMobile, setOpen } = useSidebar();

  const [currentQuestion, setCurrentQuestion] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isLastQuestion, setIsLastQuestion] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [feedback, setFeedback] = useState<any>(null);
  const [revealedHint, setRevealedHint] = useState<string | null>(null);
  const [revealedExplanation, setRevealedExplanation] = useState<string | null>(
    null
  );
  const [isMarkingUnpublished, setIsMarkingUnpublished] = useState(false);
  const [showUnpublishDialog, setShowUnpublishDialog] = useState(false);
  const [isPaidUser, setIsPaidUser] = useState<boolean | null>(null);

  // Track if initial question has been loaded to prevent double-loading in Strict Mode
  const initialLoadDone = useRef(false);

  // Close sidebar when practice interface loads for maximum focus during practice
  // Runs ONLY ONCE on mount, then sidebar is freely toggle-able
  useEffect(() => {
    if (isMobile) {
      setOpenMobile(false);
    } else {
      setOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty array = runs only once on mount

  const loadNextQuestion = useCallback(async () => {
    setLoading(true);
    setSelectedOption(null);
    setAnswered(false);
    setSkipped(false);
    setFeedback(null);
    setRevealedHint(null);
    setRevealedExplanation(null);

    const { data: result, error } =
      await getNextPracticeQuestion(practiceSessionId);

    if (error) {
      toast.error("Failed to load question");
      setLoading(false);
      return;
    }

    if (result?.done) {
      // Practice complete
      await completePracticeSession(practiceSessionId);
      router.push(`/test-prep/practice/${practiceSessionId}/results`);
      return;
    }

    setCurrentQuestion(result?.question);
    setProgress(result?.progress);
    setIsLastQuestion(result?.isLastQuestion || false);
    // Track subscription status for limit messages
    if (result?.isPaidUser !== undefined) {
      setIsPaidUser(result.isPaidUser);
    }
    setLoading(false);
  }, [practiceSessionId, router]);

  const loadCurrentQuestion = useCallback(async () => {
    setLoading(true);

    const { data: result, error } =
      await getCurrentPracticeQuestion(practiceSessionId);

    if (error) {
      toast.error("Failed to load question");
      setLoading(false);
      return;
    }

    // If no current question, load next one
    if (!result?.hasCurrent && result?.shouldLoadNext) {
      await loadNextQuestion();
      return;
    }

    // If practice is done
    if (result?.done) {
      // If already completed, just redirect (don't call completePracticeSession again)
      if (result.reason === "completed") {
        router.push(`/test-prep/practice/${practiceSessionId}/results`);
        return;
      }
      // Otherwise, complete it and redirect
      await completePracticeSession(practiceSessionId);
      router.push(`/test-prep/practice/${practiceSessionId}/results`);
      return;
    }

    // Restore current question and user state
    if (result?.hasCurrent && result?.question) {
      setCurrentQuestion(result.question);
      setProgress(result.progress);

      // Restore user state if available
      if (result.userState) {
        setSelectedOption(result.userState.selectedOption);
        setAnswered(result.userState.answered);
        setSkipped(result.userState.skipped);
        setFeedback(result.userState.feedback);
        setRevealedHint(result.userState.revealedHint);
        setRevealedExplanation(result.userState.revealedExplanation);
      }
    }

    setLoading(false);
  }, [practiceSessionId, router, loadNextQuestion]);

  // Fetch user subscription status on mount
  useEffect(() => {
    const fetchUserStatus = async () => {
      const result = await getUserInfo();
      if (result && "success" in result && result.success && "data" in result) {
        setIsPaidUser(checkIsPaidUser(result.data.stripeSubscriptionStatus));
      }
    };
    fetchUserStatus();
  }, []);

  // Load current question on mount/refresh (prevents Strict Mode double-loading)
  useEffect(() => {
    if (!initialLoadDone.current) {
      initialLoadDone.current = true;
      loadCurrentQuestion();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty dependency array - only run on mount

  const handleRevealHint = async () => {
    if (!currentQuestion) return;

    const { data: result, error } = await revealPracticeContent(
      practiceSessionId,
      currentQuestion.question_id,
      "hint"
    );

    if (error) {
      toast.error("Failed to reveal hint");
      return;
    }

    setRevealedHint(result?.content || null);
  };

  const handleRevealExplanation = async () => {
    if (!currentQuestion) return;

    const { data: result, error } = await revealPracticeContent(
      practiceSessionId,
      currentQuestion.question_id,
      "explanation"
    );

    if (error) {
      toast.error("Failed to reveal explanation");
      return;
    }

    setRevealedExplanation(result?.explanation || null);
    if (result?.correctAnswer) {
      setFeedback((prev: any) => ({
        ...(prev || {}),
        correctAnswer: result.correctAnswer,
        explanation: result.explanation || null,
      }));
    }

    // Only mark as skipped if NOT already answered
    if (!answered && result?.isSkipped) {
      setSkipped(true);

      setProgress((prev: any) => ({
        ...prev,
        skipped: (prev.skipped || 0) + 1,
      }));
    }
  };

  const handleSubmit = async () => {
    if (selectedOption === null || !currentQuestion) return;

    const { data: result, error } = await submitPracticeAnswer(
      practiceSessionId,
      currentQuestion.question_id,
      [selectedOption]
    );

    if (error) {
      toast.error("Failed to submit answer");
      return;
    }

    setFeedback(result);
    setAnswered(true);

    // Update progress immediately
    setProgress((prev: any) => ({
      ...prev,
      attempted: (prev.attempted || 0) + 1,
      correct: result.isCorrect ? (prev.correct || 0) + 1 : prev.correct || 0,
      incorrect: !result.isCorrect
        ? (prev.incorrect || 0) + 1
        : prev.incorrect || 0,
    }));
  };

  const handleMarkUnpublished = async () => {
    if (!currentQuestion || isMarkingUnpublished) return;

    setIsMarkingUnpublished(true);
    try {
      const { error } = await markQuestionUnpublished(
        currentQuestion.question_id
      );
      if (error) {
        toast.error("Failed to mark question as unpublished");
      } else {
        toast.success("Question marked as unpublished (DRAFT)");
      }
    } catch (error) {
      toast.error("Failed to mark question as unpublished");
    } finally {
      setIsMarkingUnpublished(false);
    }
  };

  const handleFinish = async () => {
    if (isFinishing) return; // Prevent double-clicks

    setIsFinishing(true);
    try {
      // completePracticeSession will mark all unanswered questions as skipped
      await completePracticeSession(practiceSessionId);
      router.push(`/test-prep/practice/${practiceSessionId}/results`);
    } catch (error) {
      toast.error("Failed to finish practice session");
      setIsFinishing(false);
    }
  };

  if (loading || !currentQuestion || !progress) {
    return (
      <div className="space-y-3">
        {/* Sticky Header Skeleton */}
        <div className="sticky top-16 z-10 bg-background p-3 rounded-md border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-6 w-16" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-32" />
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        </div>

        {/* Question Card Skeleton */}
        <Card>
          <CardContent className="pt-6 print:hidden">
            <div className="space-y-3">
              <Skeleton className="h-4 w-32" />

              {/* Non-paragraph question layout (most common) */}
              <div className="space-y-4">
                {/* Question text skeleton */}
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-3/4" />

                {/* Answer options skeleton */}
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full rounded-lg" />
                  <Skeleton className="h-12 w-full rounded-lg" />
                  <Skeleton className="h-12 w-full rounded-lg" />
                  <Skeleton className="h-12 w-full rounded-lg" />
                </div>
              </div>

              {/* Action buttons skeleton */}
              <div className="flex flex-wrap gap-2 pt-4">
                <Skeleton className="h-10 w-24" />
                <Skeleton className="h-10 w-36" />
                <Skeleton className="h-10 w-28" />
                <Skeleton className="h-10 w-32 ml-auto" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const content = currentQuestion.content;
  const options = content.options || [];
  const isParagraphQuestion = "paragraph" in content && content.paragraph;
  const promptText = content.question_text || content.question;

  // Calculate progress percentage
  const totalServed = progress.served || 0;
  const percent =
    totalServed > 0 ? Math.round((progress.current / totalServed) * 100) : 0;

  return (
    <div
      className="space-y-3 select-none"
      style={{
        userSelect: "none",
        WebkitUserSelect: "none",
        MozUserSelect: "none",
        msUserSelect: "none",
        WebkitTouchCallout: "none",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      {/* Sticky Header - Same as TestInterface */}
      <Card className="sticky top-16 z-10 p-3 rounded-md border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Badge variant="secondary">
            Question {currentQuestion.question_number}
          </Badge>
          {/* <Progress value={percent} className="w-48" />
          {currentQuestion.subject && (
            <Badge>{String(currentQuestion.subject).toUpperCase()}</Badge>
          )} */}
          <Badge variant="outline">Practice Mode</Badge>
        </div>
        <div className="flex items-center gap-3">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8">
                <Keyboard className="h-4 w-4 mr-2" />
                Shortcuts & Tips
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="space-y-3">
                <div className="text-sm font-medium">Keyboard Shortcuts</div>
                <ul className="text-sm space-y-2">
                  <li className="flex items-center justify-between">
                    <span>Select option</span>
                    <span className="inline-flex gap-1">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <kbd
                          key={i}
                          className="px-2 py-0.5 rounded border bg-muted"
                        >
                          {i + 1}
                        </kbd>
                      ))}
                    </span>
                  </li>
                </ul>
                <div className="text-xs text-muted-foreground">
                  Practice at your own pace. Answers are saved automatically.
                </div>
              </div>
            </PopoverContent>
          </Popover>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-green-600 dark:text-green-400">
              {progress.correct} Correct
            </span>
            <span className="text-red-600 dark:text-red-400">
              {progress.incorrect} Wrong
            </span>
            <span className="text-muted-foreground">
              {progress.skipped} Skipped
            </span>
          </div>
        </div>
      </Card>

      {/* Question Card - Same structure as TestInterface */}
      <Card>
        <CardContent className="pt-6 print:hidden">
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-sm text-muted-foreground">
                Question {currentQuestion.question_number}
              </div>

              {/* Check if this is a paragraph-based question */}
              {isParagraphQuestion ? (
                <div className="grid gap-6 lg:grid-cols-2">
                  {/* Left Column - Paragraph */}
                  <div className="space-y-3">
                    <div className="text-sm font-medium text-muted-foreground">
                      Reading Passage
                    </div>
                    <div
                      className="rounded-lg border bg-gradient-to-br from-blue-50/50 to-indigo-50/50 p-4 shadow-sm select-none"
                      style={{ userSelect: "none" }}
                    >
                      {Array.isArray(content.paragraph) ? (
                        <div className="text-sm leading-relaxed">
                          {content.paragraph.map(
                            (line: string, lineIndex: number) => (
                              <span key={lineIndex}>
                                <LaTeXRenderer
                                  content={line}
                                  className="inline"
                                />
                                {lineIndex < content.paragraph.length - 1 &&
                                  " "}
                              </span>
                            )
                          )}
                        </div>
                      ) : (
                        <LaTeXRenderer
                          content={content.paragraph}
                          className="text-sm leading-relaxed whitespace-pre-wrap"
                        />
                      )}
                    </div>
                  </div>

                  {/* Right Column - Question and Options */}
                  <div className="space-y-4">
                    <div className="space-y-3">
                      <div className="text-sm font-medium text-muted-foreground">
                        Question
                      </div>
                      <div
                        className="font-medium text-lg leading-relaxed select-none"
                        style={{ userSelect: "none" }}
                      >
                        <LaTeXRenderer content={promptText} />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="text-sm font-medium text-muted-foreground">
                        Answer Choices
                      </div>
                      <RadioGroup
                        value={selectedOption?.toString()}
                        onValueChange={(val) =>
                          !answered &&
                          !skipped &&
                          setSelectedOption(Number(val))
                        }
                        disabled={answered || skipped}
                        className="space-y-3"
                      >
                        {options.map((opt: string, i: number) => {
                          const isSelected = selectedOption === i;
                          const isCorrect =
                            feedback && feedback.correctAnswer?.includes(i);
                          const isIncorrect =
                            answered && feedback && isSelected && !isCorrect;
                          const showCorrect = feedback && isCorrect;

                          return (
                            <label
                              key={i}
                              htmlFor={`q-${currentQuestion.question_id}-${i}`}
                              className={cn(
                                "flex items-start gap-3 rounded-lg border-2 p-4 transition-all duration-200 hover:shadow-md",
                                answered || skipped
                                  ? "cursor-not-allowed"
                                  : "cursor-pointer hover:border-primary/30",
                                // Color coding after answer or when explanation revealed
                                isCorrect &&
                                  isSelected &&
                                  "border-green-500 bg-green-50 dark:bg-green-950/20",
                                answered &&
                                  isIncorrect &&
                                  "border-red-500 bg-red-50 dark:bg-red-950/20",
                                isCorrect &&
                                  !isSelected &&
                                  "border-green-500 bg-white dark:bg-gray-900",
                                // Default state
                                !answered &&
                                  !skipped &&
                                  !isCorrect &&
                                  isSelected &&
                                  "border-primary bg-primary/5 shadow-sm",
                                !answered &&
                                  !skipped &&
                                  !isCorrect &&
                                  !isSelected &&
                                  "border-border hover:bg-muted/50"
                              )}
                            >
                              <div className="flex items-center gap-3 w-full">
                                <span className="flex-shrink-0 w-8 h-8 rounded-full border-2 border-current flex items-center justify-center text-sm font-bold">
                                  {String.fromCharCode(65 + i)}
                                </span>
                                <LaTeXRenderer
                                  content={opt}
                                  className="text-sm leading-relaxed flex-1"
                                  compactSpacing={true}
                                />
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <RadioGroupItem
                                    value={String(i)}
                                    id={`q-${currentQuestion.question_id}-${i}`}
                                    disabled={answered || skipped}
                                  />
                                  {showCorrect && (
                                    <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                                  )}
                                  {isIncorrect && (
                                    <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                                  )}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </RadioGroup>
                    </div>
                  </div>
                </div>
              ) : (
                /* Non-paragraph questions */
                <div className="space-y-4">
                  <div
                    className="font-medium text-lg select-none"
                    style={{ userSelect: "none" }}
                  >
                    <LaTeXRenderer content={promptText} />
                  </div>
                  <div className="space-y-2">
                    <RadioGroup
                      value={selectedOption?.toString()}
                      onValueChange={(val) =>
                        !answered && !skipped && setSelectedOption(Number(val))
                      }
                      disabled={answered || skipped}
                    >
                      {options.map((opt: string, i: number) => {
                        const isSelected = selectedOption === i;
                        const isCorrect =
                          feedback && feedback.correctAnswer?.includes(i);
                        const isIncorrect =
                          answered && feedback && isSelected && !isCorrect;
                        const showCorrect = feedback && isCorrect;

                        return (
                          <label
                            key={i}
                            htmlFor={`q-${currentQuestion.question_id}-${i}`}
                            className={cn(
                              "flex items-center gap-2 rounded-lg border-2 p-3 transition-all duration-200",
                              answered || skipped
                                ? "cursor-not-allowed"
                                : "cursor-pointer hover:border-primary/30",
                              // Color coding after answer or when explanation revealed
                              isCorrect &&
                                isSelected &&
                                "border-green-500 bg-green-50 dark:bg-green-950/20",
                              answered &&
                                isIncorrect &&
                                "border-red-500 bg-red-50 dark:bg-red-950/20",
                              isCorrect &&
                                !isSelected &&
                                "border-green-500 bg-white dark:bg-gray-900",
                              // Default state
                              !answered &&
                                !skipped &&
                                !isCorrect &&
                                isSelected &&
                                "border-primary bg-primary/5",
                              !answered &&
                                !skipped &&
                                !isCorrect &&
                                !isSelected &&
                                "border-border hover:bg-muted/50"
                            )}
                          >
                            <RadioGroupItem
                              value={String(i)}
                              id={`q-${currentQuestion.question_id}-${i}`}
                              disabled={answered || skipped}
                            />
                            <LaTeXRenderer
                              content={opt}
                              className="text-sm flex-1"
                            />
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {showCorrect && (
                                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                              )}
                              {isIncorrect && (
                                <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </RadioGroup>
                  </div>
                </div>
              )}

              {/* Revealed Hint */}
              {revealedHint && (
                <Alert>
                  <AlertDescription>
                    <strong>Hint:</strong>{" "}
                    <LaTeXRenderer content={revealedHint} />
                  </AlertDescription>
                </Alert>
              )}

              {/* Skip Message */}
              {skipped && !answered && (
                <Alert className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20">
                  <AlertDescription>
                    Question skipped - you revealed the explanation before
                    attempting. This question will not count toward your score.
                  </AlertDescription>
                </Alert>
              )}

              {/* Revealed Explanation */}
              {revealedExplanation && (
                <Alert>
                  <AlertDescription>
                    <strong>Explanation:</strong>{" "}
                    <LaTeXRenderer content={revealedExplanation} />
                  </AlertDescription>
                </Alert>
              )}

              {/* Action Buttons - Similar to TestInterface */}
              <div className="flex flex-wrap gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={handleRevealHint}
                  disabled={!!revealedHint || answered || skipped}
                >
                  Show Hint
                </Button>

                <Button
                  variant="outline"
                  onClick={handleRevealExplanation}
                  disabled={!!revealedExplanation || skipped}
                >
                  Show Explanation
                </Button>

                <div className="flex gap-2">
                  <Button
                    onClick={handleSubmit}
                    disabled={selectedOption === null || answered || skipped}
                  >
                    Submit Answer
                  </Button>

                  {(answered || skipped) && !isLastQuestion && (
                    <Button onClick={loadNextQuestion}>
                      Next Question <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  )}

                  {(answered || skipped) && isLastQuestion && (
                    <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300">
                      <CheckCircle className="h-5 w-5 flex-shrink-0" />
                      <span className="text-sm font-medium">
                        {isPaidUser === false
                          ? "You've reached the maximum question limit for the free plan! Please submit for a complete session review!"
                          : isPaidUser === true
                            ? "You've reached the maximum question limit! Please submit for a complete session review, and feel free to start a new session again."
                            : 'All questions completed! Click "Finish Practice" to review.'}
                      </span>
                    </div>
                  )}
                </div>

                <Button
                  variant="outline"
                  onClick={handleFinish}
                  disabled={isFinishing}
                  className="ml-auto"
                >
                  {isFinishing ? "Finishing..." : "Finish Practice"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Development-only: Mark question as unpublished - Below question card */}
      {IS_DEVELOPMENT && (
        <AlertDialog
          open={showUnpublishDialog}
          onOpenChange={setShowUnpublishDialog}
        >
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              className="w-fit border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/20"
            >
              Mark Question as Unpublished
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Mark Question as Unpublished?</AlertDialogTitle>
              <AlertDialogDescription>
                This will mark the current question as DRAFT (unpublished) in
                the database. The question will no longer be served in practice
                sessions. This action is only available in development.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleMarkUnpublished}
                disabled={isMarkingUnpublished}
                className="bg-amber-600 hover:bg-amber-700"
              >
                {isMarkingUnpublished ? "Marking..." : "Mark as Unpublished"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
