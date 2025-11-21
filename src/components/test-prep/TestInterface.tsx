"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { getQuestion, submitAnswer, submitTest, markQuestionUnpublished } from "@/lib/actions/test-prep";
import type {
  SingleQuestionResponse,
  TestSessionResponse,
} from "@/types/test-prep";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { LaTeXRenderer } from "@/components/latex-renderer";
import { cn } from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Timer as TimerIcon,
  Keyboard,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useSidebar } from "@/components/ui/sidebar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";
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

// Build-time constant - Next.js will replace this at build time and eliminate dead code in production
const IS_DEVELOPMENT = process.env.NODE_ENV === "development";

function useTestTimer(remainingSeconds: number | null, onExpire: () => void) {
  const [timeLeft, setTimeLeft] = useState<number | null>(remainingSeconds);

  useEffect(() => {
    if (remainingSeconds == null) {
      setTimeLeft(null);
      return;
    }

    if (remainingSeconds <= 0) {
      setTimeLeft(0);
      onExpire();
      return;
    }

    // Record the start time when timer begins
    const startTime = Date.now();
    const initialTimeLeft = remainingSeconds;

    setTimeLeft(initialTimeLeft);

    const updateTimer = () => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const newTimeLeft = Math.max(0, initialTimeLeft - elapsed);
      setTimeLeft(newTimeLeft);

      if (newTimeLeft <= 0) {
        onExpire();
        return false; // Stop timer
      }
      return true; // Continue timer
    };

    const timer = setInterval(() => {
      if (!updateTimer()) {
        clearInterval(timer);
      }
    }, 1000);

    // Handle visibility change to recalculate time when tab becomes visible
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        updateTimer();
      }
    };

    // Handle focus event as additional safeguard
    const handleFocus = () => {
      updateTimer();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [remainingSeconds, onExpire]);

  return timeLeft;
}

export default function TestInterface({
  testId,
  initialSessionData,
}: {
  testId: string;
  initialSessionData: TestSessionResponse;
}) {
  const router = useRouter();
  const { isMobile, setOpenMobile, setOpen } = useSidebar(); 

  // Local state for test responses - single source of truth
  const [responses, setResponses] = useState<Record<string, number[]>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [flaggedQuestions, setFlaggedQuestions] = useState<
    Record<string, boolean>
  >({});
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [isMarkingUnpublished, setIsMarkingUnpublished] = useState(false);
  const [showUnpublishDialog, setShowUnpublishDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Close sidebar when test interface loads for maximum focus during tests
  // Runs ONLY ONCE on mount, then sidebar is freely toggle-able
  useEffect(() => {
    if (isMobile) {
      setOpenMobile(false);
    } else {
      setOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty array = runs only once on mount

  // Use initial session data
  const [session, setSession] =
    useState<TestSessionResponse>(initialSessionData);

  // Initialize responses from session data if available
  useEffect(() => {
    if (session?.answered_questions_data) {
      // Initialize responses for answered questions from session data
      const initialResponses: Record<string, number[]> = {};
      for (const [questionId, responseData] of Object.entries(
        session.answered_questions_data
      )) {
        initialResponses[questionId] = responseData.ans;
      }
      setResponses(initialResponses);
    }
  }, [session]);

  // Note: Redirect for completed/expired tests is handled server-side in page.tsx
  // Only client-side redirects needed are for real-time timer expiry

  // Get all question IDs in order
  const allQuestionIds = useMemo(() => {
    const ids: string[] = [];
    if (!session) return ids;
    Object.values(session.questions_by_subject).forEach((arr) =>
      ids.push(...arr)
    );
    return ids;
  }, [session]);

  const currentQuestionId = allQuestionIds[currentQuestionIndex];

  // Get current question data
  const [currentQ, setCurrentQ] = useState<SingleQuestionResponse | null>(null);
  const [loadingQ, setLoadingQ] = useState(false);

  // Load current question when question ID changes
  useEffect(() => {
    if (!currentQuestionId) return;

    const loadQuestion = async () => {
      setLoadingQ(true);
      try {
        const questionData = await getQuestion(testId, currentQuestionId);
        setCurrentQ(questionData);
      } catch (error) {
        console.error("Failed to load question:", error);
        toast.error("Failed to load question. Please refresh and try again.");
        setCurrentQ(null);
      } finally {
        setLoadingQ(false);
      }
    };

    loadQuestion();
  }, [testId, currentQuestionId]);

  // Initialize responses from server data when question loads
  useEffect(() => {
    if (!currentQ?.question_data?.question_id) return;

    const qid = currentQ.question_data.question_id;
    const serverResponse = currentQ.question_data.user_response?.ans ?? [];

    // Only initialize if we don't have local data for this question
    setResponses((prev) => {
      if (prev[qid] !== undefined) {
        return prev; // Already have data
      }

      return {
        ...prev,
        [qid]: [...serverResponse], // Initialize with server data or empty array
      };
    });
  }, [
    currentQ?.question_data?.question_id,
    currentQ?.question_data?.user_response?.ans,
  ]);

  // Submit test handler
  const handleSubmitTest = useCallback(async () => {
    if (isSubmitting) return; // Prevent duplicate submissions
    
    setIsSubmitting(true);
    try {
      const res = await submitTest(testId);
      router.push(`/test-prep/${testId}/results`);
      return res;
    } catch (error) {
      console.error("Error submitting test:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to submit test. Please try again.";
      toast.error(errorMessage);
      throw error;
    } finally {
      // Don't reset isSubmitting on error - we want to prevent retries
    }
  }, [router, testId, isSubmitting]);

  // Timer handler - auto-submit when time runs out
  const handleTimerExpire = useCallback(() => {
    // Safety check: Don't submit if already submitting (prevents race conditions)
    if (isSubmitting) {
      return;
    }
    
    // Show notification that time is up
    toast.error("Time's up! Submitting your test automatically...", {
      duration: 3000,
    });
    
    // When timer expires, submit test and redirect to results
    handleSubmitTest()
      .then(() => {
        toast.success("Test submitted successfully!");
      })
      .catch((error) => {
        console.error("Failed to submit test on timer expiry:", error);
        toast.error("Failed to submit test. Redirecting to results...");
        // Even if submission fails, redirect to results page
        setTimeout(() => {
          router.replace(`/test-prep/${testId}/results`);
        }, 1000);
      });
  }, [handleSubmitTest, router, testId, isSubmitting]);

  // Mark question as unpublished (development only)
  const handleMarkUnpublished = async () => {
    if (!currentQ || isMarkingUnpublished) return;
    
    setIsMarkingUnpublished(true);
    try {
      const { error } = await markQuestionUnpublished(currentQ.question_data.question_id);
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

  // Calculate remaining time
  const baseRemaining = useMemo(() => {
    const info = session?.test_info;
    if (!info) return null;
    const tr = info.time_remaining_seconds;
    if (typeof tr === "number" && tr > 0) return tr;
    const total = Number(info.total_duration ?? 0);
    const startedAt = info.started_at ? Date.parse(info.started_at) : null;
    if (startedAt && Number.isFinite(startedAt)) {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      return Math.max(0, total - elapsed);
    }
    return total || null;
  }, [session?.test_info]);

  const timeLeft = useTestTimer(baseRemaining, handleTimerExpire);
  const lowTime = timeLeft != null && timeLeft <= 5 * 60; // 5 minutes
  const criticalTime = timeLeft != null && timeLeft <= 2 * 60; // 2 minutes
  const timeExpired = timeLeft === 0; // Time has run out

  // Redirect if time has run out and test hasn't been submitted yet
  useEffect(() => {
    if (timeLeft === 0 && session?.test_info.current_status === "in_progress" && !isSubmitting) {
      // The handleTimerExpire callback will handle submission
      // This effect is just a safety net for redirect
      const timer = setTimeout(() => {
        router.replace(`/test-prep/${testId}/results`);
      }, 2000); // Give time for submission to complete
      
      return () => clearTimeout(timer);
    }
  }, [timeLeft, session?.test_info.current_status, router, testId, isSubmitting]);

  // Answer submission state
  const [saving, setSaving] = useState(false);

  const saveAnswer = useCallback(
    async (payload: {
      qid: string;
      answer: number[];
      qType: "mcq" | "paragraph_mcq";
    }) => {
      setSaving(true);
      try {
        const result = await submitAnswer(
          testId,
          payload.qid,
          payload.answer,
          payload.qType
        );
        return result;
      } catch (error) {
        console.error("Save answer error:", error);
        throw error; // Re-throw to be handled by the caller
      } finally {
        setSaving(false);
      }
    },
    [testId]
  );

  // Handle option selection
  const handleSelectOption = useCallback(
    async (idx: number) => {
      if (!currentQ) return;
      if (!currentQ.can_modify_response) return;
      if (timeExpired || isSubmitting) return; // Prevent changes when time is up

      const q = currentQ.question_data;
      const qid = q.question_id;
      const currentResponse = responses[qid] ?? [];

      // Check if this option is already selected
      const isAlreadySelected =
        currentResponse.length > 0 && currentResponse[0] === idx;

      // Toggle selection: if already selected, clear the response; otherwise set new response
      const newAnswer = isAlreadySelected ? [] : [idx];

      // Update local state immediately
      setResponses((prev) => ({
        ...prev,
        [qid]: [...newAnswer],
      }));

      // Save to server if we have an actual answer
      if (newAnswer.length > 0) {
        const vt = String(q.visual_type ?? "").toLowerCase();
        const normalized =
          vt === "paragraph_mcq"
            ? ("paragraph_mcq" as const)
            : ("mcq" as const);
        try {
          await saveAnswer({ qid, answer: [...newAnswer], qType: normalized });
        } catch (error: any) {
          console.error("Failed to save answer:", error);

          // Check if test has expired (handle both Error objects and string messages)
          const errorMessage =
            error?.message || error?.toString() || String(error);
          if (errorMessage.toLowerCase().includes("expired")) {
            toast.error("Test time has expired. Redirecting to results...");
            setTimeout(() => {
              router.replace(`/test-prep/${testId}/results`);
            }, 1500);
            return;
          }

          // Revert the local state on error for other errors
          setResponses((prev) => ({
            ...prev,
            [qid]: currentResponse,
          }));

          // Show user-friendly error message
          toast.error("Failed to save your answer. Please try again.");
        }
      }
    },
    [currentQ, responses, saveAnswer, timeExpired, isSubmitting]
  );

  // Navigation functions
  const goPrev = useCallback(() => {
    const newIndex = Math.max(0, currentQuestionIndex - 1);

    setCurrentQuestionIndex(newIndex);
  }, [currentQuestionIndex]);

  const goNext = useCallback(() => {
    const newIndex = Math.min(
      allQuestionIds.length - 1,
      currentQuestionIndex + 1
    );

    setCurrentQuestionIndex(newIndex);
  }, [currentQuestionIndex, allQuestionIds.length]);

  // Toggle flag for current question
  const toggleFlagCurrent = useCallback(() => {
    const qid = currentQ?.question_data?.question_id;
    if (!qid) return;
    setFlaggedQuestions((prev) => ({
      ...prev,
      [qid]: !prev[qid],
    }));
  }, [currentQ?.question_data?.question_id]);

  // Copy protection measures
  useEffect(() => {
    // Disable right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      setShowWarning(true);
      setTimeout(() => setShowWarning(false), 3000);
      return false;
    };

    // Disable text selection
    const handleSelectStart = (e: Event) => {
      e.preventDefault();
      return false;
    };

    // Disable drag and drop
    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
      return false;
    };

    // DevTools detection (basic)
    const detectDevTools = () => {
      const threshold = 160;
      if (
        window.outerHeight - window.innerHeight > threshold ||
        window.outerWidth - window.innerWidth > threshold
      ) {
        setShowWarning(true);
        setTimeout(() => setShowWarning(false), 5000);
      }
    };

    // Add event listeners
    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("selectstart", handleSelectStart);
    document.addEventListener("dragstart", handleDragStart);

    // Check for DevTools on resize
    window.addEventListener("resize", detectDevTools);

    // Initial check
    detectDevTools();

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("selectstart", handleSelectStart);
      document.removeEventListener("dragstart", handleDragStart);
      window.removeEventListener("resize", detectDevTools);
    };
  }, []);

  // Keyboard shortcuts and copy protection
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target && (e.target as HTMLElement).tagName === "INPUT") return;

      // Block common copy shortcuts
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "c" || e.key === "a" || e.key === "s" || e.key === "p")
      ) {
        e.preventDefault();
        setShowWarning(true);
        setTimeout(() => setShowWarning(false), 3000);
        return false;
      }

      // Block F12 (Developer Tools)
      if (e.key === "F12") {
        e.preventDefault();
        return false;
      }

      // Block Ctrl+Shift+I (Developer Tools)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "I") {
        e.preventDefault();
        return false;
      }

      // Block Ctrl+U (View Source)
      if ((e.ctrlKey || e.metaKey) && e.key === "u") {
        e.preventDefault();
        return false;
      }

      // Navigation shortcuts
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFlagCurrent();
      } else if (/^[1-9]$/.test(e.key)) {
        if (!currentQ || !currentQ.can_modify_response) return;
        const idx = Number(e.key) - 1;
        const content = currentQ?.question_data.content as any | undefined;
        const options: string[] = Array.isArray(content?.options)
          ? content.options
          : [];
        if (idx >= 0 && idx < options.length) {
          void handleSelectOption(idx);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentQ, handleSelectOption, goNext, goPrev, toggleFlagCurrent]);

  // Calculate answered count
  const answeredCount = useMemo(() => {
    return Object.values(responses).filter((response) => response.length > 0)
      .length;
  }, [responses]);

  const total = session?.test_info.total_questions ?? 0;
  const percent = total ? Math.round((answeredCount / total) * 100) : 0;

  // Current question details
  const currentSubject = currentQ?.question_data.subject;
  const currentDifficulty = currentQ?.question_data.difficulty;
  const isCurrentFlagged = currentQ?.question_data?.question_id
    ? Boolean(flaggedQuestions[currentQ.question_data.question_id])
    : false;

  // Content helpers
  const content = currentQ?.question_data.content as any | undefined;
  const isMCQ = currentQ?.question_data.visual_type
    ?.toString()
    .toLowerCase()
    .includes("mcq");
  const promptText = content?.question_text ?? content?.question ?? "";
  const options: string[] = Array.isArray(content?.options)
    ? content.options
    : [];

  // Check if a question is answered
  const isQuestionAnswered = useCallback(
    (questionId: string) => {
      const response = responses[questionId] ?? [];
      return response.length > 0;
    },
    [responses]
  );

  return (
    <div
      className="grid gap-4 lg:grid-cols-[1fr_320px] select-none"
      style={{
        userSelect: "none",
        WebkitUserSelect: "none",
        MozUserSelect: "none",
        msUserSelect: "none",
        WebkitTouchCallout: "none",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      <div className="space-y-3">
        <div className="sticky top-16 z-10 bg-background p-3 rounded-md border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Badge variant="secondary">
              {answeredCount}/{total}
            </Badge>
            <Progress value={percent} className="w-48" />
            {currentSubject && (
              <Badge>{String(currentSubject).toUpperCase()}</Badge>
            )}
            {/* {currentDifficulty && (
              <Badge variant="outline">
                {String(currentDifficulty).toUpperCase()}
              </Badge>
            )} */}
            {/* {session?.test_info?.test_type && (
              <Badge variant="secondary">
                {String(session.test_info.test_type).toUpperCase()}
              </Badge>
            )} */}
            {isCurrentFlagged && <Flag className="h-4 w-4 text-yellow-500" />}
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
                      <span>Previous question</span>
                      <span className="inline-flex gap-1">
                        <kbd className="px-2 py-0.5 rounded border bg-muted">
                          ←
                        </kbd>
                      </span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>Next question</span>
                      <span className="inline-flex gap-1">
                        <kbd className="px-2 py-0.5 rounded border bg-muted">
                          →
                        </kbd>
                      </span>
                    </li>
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
                    <li className="flex items-center justify-between">
                      <span>Flag / Unflag</span>
                      <kbd className="px-2 py-0.5 rounded border bg-muted">
                        F
                      </kbd>
                    </li>
                  </ul>
                  <div className="text-xs text-muted-foreground">
                    Answers are saved automatically. Time expiry will
                    auto-submit your test.
                  </div>
                </div>
              </PopoverContent>
            </Popover>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <TimerIcon
                className={`h-4 w-4 ${lowTime ? "text-red-600" : ""}`}
              />
              {timeLeft != null
                ? `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, "0")}`
                : "--:--"}
            </div>
          </div>
        </div>

        {/* Critical Time Warning */}
        {criticalTime && timeLeft !== null && timeLeft > 0 && (
          <Alert className="border-amber-200 bg-amber-50 text-amber-800">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Warning:</strong> Less than 2 minutes remaining! The test
              will auto-submit with your current answers when time runs out.
            </AlertDescription>
          </Alert>
        )}

        {/* Time Expired Message */}
        {timeExpired && (
          <Alert className="border-red-200 bg-red-50 text-red-800">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Time's up!</strong> Your test is being submitted automatically. Please wait...
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardContent className="pt-6 print:hidden">
            {loadingQ || !currentQ ? (
              <div className="space-y-3">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-sm text-muted-foreground">
                  Question {currentQ.question_data.question_number} of{" "}
                  {currentQ.question_data.total_questions}
                </div>
                {/* Check if this is a paragraph-based question */}
                {"paragraph" in (content ?? {}) && content?.paragraph ? (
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
                          key={currentQ.question_data.question_id}
                          value={(() => {
                            const qid = currentQ.question_data.question_id;
                            const sel = responses[qid] ?? [];
                            const value =
                              sel.length > 0 ? String(sel[0]) : undefined;
                            return value;
                          })()}
                          onValueChange={(val) =>
                            void handleSelectOption(Number(val))
                          }
                          className="space-y-3"
                        >
                          {options.map((opt, i) => {
                            const qid = currentQ.question_data.question_id;
                            const selectedResponse = responses[qid] ?? [];
                            const isSelected =
                              selectedResponse.length > 0 &&
                              selectedResponse[0] === i;
                            return (
                              <label
                                key={`${qid}-${i}`}
                                htmlFor={`q-${qid}-${i}`}
                                className={cn(
                                  "flex items-start gap-3 cursor-pointer rounded-lg border-2 p-4 transition-all duration-200 hover:shadow-md",
                                  isSelected
                                    ? "border-primary bg-primary/5 shadow-sm"
                                    : "border-border hover:border-primary/30 hover:bg-muted/50"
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
                                  <RadioGroupItem
                                    key={`${qid}-${i}`}
                                    value={String(i)}
                                    id={`q-${qid}-${i}`}
                                    disabled={!currentQ.can_modify_response}
                                    className="flex-shrink-0"
                                  />
                                </div>
                              </label>
                            );
                          })}
                        </RadioGroup>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Non-paragraph questions - original layout */
                  <div className="space-y-4">
                    <div
                      className="font-medium text-lg select-none"
                      style={{ userSelect: "none" }}
                    >
                      <LaTeXRenderer content={promptText} />
                    </div>
                    <div className="space-y-2">
                      <RadioGroup
                        key={currentQ.question_data.question_id}
                        value={(() => {
                          const qid = currentQ.question_data.question_id;
                          const sel = responses[qid] ?? [];
                          const value =
                            sel.length > 0 ? String(sel[0]) : undefined;
                          return value;
                        })()}
                        onValueChange={(val) =>
                          void handleSelectOption(Number(val))
                        }
                      >
                        {options.map((opt, i) => {
                          const qid = currentQ.question_data.question_id;
                          const selectedResponse = responses[qid] ?? [];
                          const isSelected =
                            selectedResponse.length > 0 &&
                            selectedResponse[0] === i;
                          return (
                            <label
                              key={`${qid}-${i}`}
                              htmlFor={`q-${qid}-${i}`}
                              className={cn(
                                "flex items-center gap-2 cursor-pointer rounded px-2 py-1",
                                isSelected ? "bg-primary/5" : "hover:bg-muted"
                              )}
                            >
                              <RadioGroupItem
                                key={`${qid}-${i}`}
                                value={String(i)}
                                id={`q-${qid}-${i}`}
                                disabled={!currentQ.can_modify_response}
                              />
                              <LaTeXRenderer
                                content={opt}
                                className="text-sm flex-1"
                              />
                            </label>
                          );
                        })}
                      </RadioGroup>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-4">
                  <Button
                    variant="outline"
                    onClick={goPrev}
                    disabled={currentQuestionIndex === 0 || timeExpired || isSubmitting}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                  </Button>
                  <Button
                    onClick={goNext}
                    disabled={currentQuestionIndex >= allQuestionIds.length - 1 || timeExpired || isSubmitting}
                  >
                    Next <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={toggleFlagCurrent}
                    className={cn(
                      "ml-auto mr-2",
                      isCurrentFlagged && "bg-yellow-50 border-yellow-300"
                    )}
                    disabled={timeExpired || isSubmitting}
                  >
                    <Flag className="h-4 w-4 mr-1" />
                    {isCurrentFlagged ? "Unflag" : "Flag"}
                  </Button>
                  <Button
                    onClick={() => setConfirmSubmitOpen(true)}
                    disabled={saving || timeExpired || isSubmitting}
                  >
                    Submit Test
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        
        {/* Development-only: Mark question as unpublished - Below question card */}
        {IS_DEVELOPMENT && (
          <AlertDialog open={showUnpublishDialog} onOpenChange={setShowUnpublishDialog}>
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
                  This will mark the current question as DRAFT (unpublished) in the database. 
                  The question will no longer be served in tests or practice sessions. This action is only available in development.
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

      <aside className="hidden lg:block sticky top-16 space-y-3">
        <Card>
          <CardContent className="pt-6 space-y-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded bg-primary/20 border border-primary/40" />{" "}
                Answered
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded bg-yellow-100 border border-yellow-300" />{" "}
                Flagged
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded bg-muted border" />{" "}
                Unanswered
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {allQuestionIds.map((id, idx) => {
                const isCurrent = idx === currentQuestionIndex;
                const isAnswered = isQuestionAnswered(id);
                const isFlagged = Boolean(flaggedQuestions[id]);
                return (
                  <button
                    key={id}
                    className={cn(
                      "h-8 text-xs rounded border flex items-center justify-center",
                      isCurrent && "ring-2 ring-primary",
                      isAnswered
                        ? "bg-primary/20 border-primary/40"
                        : "bg-background",
                      isFlagged && !isAnswered
                        ? "bg-yellow-100 border-yellow-300"
                        : "",
                      isFlagged && isAnswered
                        ? "outline-1 outline-yellow-400"
                        : ""
                    )}
                    onClick={() => setCurrentQuestionIndex(idx)}
                    title={
                      isFlagged
                        ? "Flagged"
                        : isAnswered
                          ? "Answered"
                          : "Unanswered"
                    }
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {session?.test_info?.subject_progress?.length ? (
              <div className="space-y-2 text-xs">
                {session.test_info.subject_progress.map((sp) => (
                  <div
                    key={String(sp.subject)}
                    className="flex items-center gap-2"
                  >
                    <div className="w-12">
                      <Badge variant="outline">
                        {String(sp.subject).toUpperCase()}
                      </Badge>
                    </div>
                    <Progress value={sp.progress_percentage} className="w-40" />
                    <div className="tabular-nums">
                      {sp.answered_questions}/{sp.total_questions}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </aside>

      <ConfirmationDialog
        isOpen={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        onConfirm={() => {
          void handleSubmitTest();
        }}
        title="Submit test?"
        description="You won't be able to change your answers after submitting."
        confirmText="Submit"
      />

      {/* Copy Protection Warning */}
      {showWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-red-600 text-white p-6 rounded-lg shadow-lg max-w-md mx-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                ⚠️
              </div>
              <div>
                <h3 className="font-semibold text-lg">Security Warning</h3>
                <p className="text-sm opacity-90">
                  Copying test content is prohibited. This action has been
                  logged.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
