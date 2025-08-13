"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { getTestSession, getQuestion, submitAnswer, submitTest } from "./api";
import type {
  SingleQuestionResponse,
  TestSessionResponse,
} from "@/types/test-prep";
import { useTestPrepStore } from "@/store/testPrepStore";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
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

function useTestTimer(remainingSeconds: number | null, onExpire: () => void) {
  const [timeLeft, setTimeLeft] = useState<number | null>(remainingSeconds);
  useEffect(() => {
    setTimeLeft(remainingSeconds);
    if (remainingSeconds == null) return;
    if (remainingSeconds <= 0) {
      onExpire();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev == null) return prev;
        if (prev <= 1) {
          clearInterval(timer);
          onExpire();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [remainingSeconds, onExpire]);

  return timeLeft;
}

export default function TestInterface({ testId }: { testId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isMobile, setOpenMobile, setOpen } = useSidebar();
  const {
    sessionInfo,
    setSessionInfo,
    questions,
    setQuestionsIndex,
    responses,
    setResponse,
    setFlagged,
    clearResponse,
  } = useTestPrepStore();

  // Close sidebar when test interface loads for maximum focus during tests (only once on mount)
  useEffect(() => {
    if (isMobile) {
      setOpenMobile(false);
    } else {
      // Also close desktop sidebar to provide full screen focus for test-taking
      setOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty dependency array - only run once on mount

  const { data: session } = useQuery<TestSessionResponse>({
    queryKey: ["test-session", testId],
    queryFn: () => getTestSession(testId),
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    // Sync time with server every 30s while test is active
    refetchInterval: (query) => {
      const data = query.state.data as TestSessionResponse | undefined;
      if (!data) return 30000;
      if (data.test_info.current_status === "completed") return false;
      return 30000;
    },
    refetchIntervalInBackground: true,
  });

  useEffect(() => {
    if (!session) return;
    const prev = useTestPrepStore.getState().sessionInfo;
    const prevKey =
      prev && prev.test_info
        ? `${prev.test_info.test_id}:${prev.test_info.started_at ?? "null"}`
        : null;
    const newKey = `${session.test_info.test_id}:${session.test_info.started_at ?? "null"}`;
    const hasPrev = Boolean(prevKey);
    const isNewAttempt = hasPrev && prevKey !== newKey;
    const hasLocalResponses =
      Object.keys(useTestPrepStore.getState().responses).length > 0;
    const serverHasNoAnswers =
      (session.answered_question_ids ?? []).length === 0;

    if (isNewAttempt || (serverHasNoAnswers && hasLocalResponses)) {
      useTestPrepStore.getState().reset();
    }

    setSessionInfo(session);
  }, [session, setSessionInfo]);

  // Redirect to results if test already completed
  useEffect(() => {
    if (session?.test_info.current_status === "completed") {
      router.replace(`/test-prep/${testId}/results`);
    }
  }, [session?.test_info.current_status, router, testId]);

  const allQuestionIds = useMemo(() => {
    const ids: string[] = [];
    if (!session) return ids;
    Object.values(session.questions_by_subject).forEach((arr) =>
      ids.push(...arr)
    );
    return ids;
  }, [session]);

  const currentQuestionId = allQuestionIds[questions.currentIndex];

  const { data: currentQ, isLoading: loadingQ } =
    useQuery<SingleQuestionResponse>({
      queryKey: ["question", testId, currentQuestionId],
      queryFn: () => getQuestion(testId, currentQuestionId),
      enabled: Boolean(currentQuestionId),
    });

  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const handleSubmitTest = useCallback(async () => {
    const res = await submitTest(testId);
    queryClient.invalidateQueries({ queryKey: ["test-session", testId] });
    router.push(`/test-prep/${testId}/results`);
    return res;
  }, [queryClient, router, testId]);

  const handleTimerExpire = useCallback(() => {
    void handleSubmitTest();
  }, [handleSubmitTest]);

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
  }, [
    session?.test_info?.time_remaining_seconds,
    session?.test_info?.started_at,
    session?.test_info?.total_duration,
  ]);

  const timeLeft = useTestTimer(baseRemaining, handleTimerExpire);

  const lowTime = timeLeft != null && timeLeft <= 5 * 60; // 5 minutes

  // Sync local responses with server answered questions on session load
  useEffect(() => {
    if (!session?.answered_question_ids) return;

    const serverAnsweredIds = new Set(session.answered_question_ids);
    const currentResponses = useTestPrepStore.getState().responses;

    // For each server-answered question, ensure we have a local response
    // For each local response not on server, clear it if it's empty
    Object.keys(currentResponses).forEach((qid) => {
      const localResponse = currentResponses[qid] ?? [];
      const hasLocalAnswer = localResponse.length > 0;
      const hasServerAnswer = serverAnsweredIds.has(qid);

      // If we have a local answer but server doesn't have it, this is fine (pending save)
      // If we don't have a local answer but server has it, we should clear local state
      if (!hasLocalAnswer && !hasServerAnswer) {
        clearResponse(qid);
      }
    });
  }, [session?.answered_question_ids, clearResponse]);

  // Initialize response for current question if needed
  useEffect(() => {
    if (!currentQ?.question_data?.question_id) return;

    const qid = currentQ.question_data.question_id;
    const existing = responses[qid];

    // Only initialize if no response exists at all
    if (existing === undefined) {
      setResponse(qid, []);
    }
  }, [currentQ, responses, setResponse]);

  const { mutateAsync: saveAnswer, isPending: saving } = useMutation({
    mutationFn: async (payload: {
      qid: string;
      answer: number[];
      qType: "mcq" | "paragraph_mcq";
    }) => {
      return submitAnswer(testId, payload.qid, payload.answer, payload.qType);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["test-session", testId] });
    },
  });

  const handleSelectOption = useCallback(
    async (idx: number) => {
      if (!currentQ) return;
      if (!currentQ.can_modify_response) return;

      const q = currentQ.question_data;
      const qid = q.question_id;
      const currentResponse = responses[qid] ?? [];

      // Check if this option is already selected
      const isAlreadySelected =
        currentResponse.length > 0 && currentResponse[0] === idx;

      // Toggle selection: if already selected, clear the response; otherwise set new response
      const newAnswer = isAlreadySelected ? [] : [idx];

      setResponse(qid, newAnswer);

      // Only save to server if we have an actual answer
      if (newAnswer.length > 0) {
        const vt = String(q.visual_type ?? "").toLowerCase();
        const normalized =
          vt === "paragraph_mcq"
            ? ("paragraph_mcq" as const)
            : ("mcq" as const);
        await saveAnswer({ qid, answer: newAnswer, qType: normalized });
      }
    },
    [currentQ, responses, saveAnswer, setResponse]
  );

  const goPrev = () => {
    setQuestionsIndex(Math.max(0, questions.currentIndex - 1));
  };

  const goNext = () => {
    setQuestionsIndex(
      Math.min(allQuestionIds.length - 1, questions.currentIndex + 1)
    );
  };

  const toggleFlagCurrent = () => {
    const qid = currentQ?.question_data?.question_id;
    if (!qid) return;
    const currentlyFlagged = Boolean(
      useTestPrepStore.getState().questions.flaggedIds[qid]
    );
    setFlagged(qid, !currentlyFlagged);
  };

  // Derived content helpers (compat with new/legacy shapes)
  const content = currentQ?.question_data.content as any | undefined;
  const isMCQ = currentQ?.question_data.visual_type
    ?.toString()
    .toLowerCase()
    .includes("mcq");
  const promptText = content?.question_text ?? content?.question ?? "";
  const options: string[] = Array.isArray(content?.options)
    ? content.options
    : [];

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target && (e.target as HTMLElement).tagName === "INPUT") return;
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
        if (idx >= 0 && idx < options.length) {
          void handleSelectOption(idx);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentQ, options.length, handleSelectOption]);

  // Calculate answered count using consistent logic
  const answeredCount = useMemo(() => {
    return Object.values(responses).filter((response) => response.length > 0)
      .length;
  }, [responses]);

  const total = session?.test_info.total_questions ?? 0;
  const percent = total ? Math.round((answeredCount / total) * 100) : 0;

  const currentSubject = currentQ?.question_data.subject;
  const currentDifficulty = currentQ?.question_data.difficulty;
  const isCurrentFlagged = currentQ?.question_data?.question_id
    ? Boolean(questions.flaggedIds[currentQ.question_data.question_id])
    : false;

  // Helper function to check if a question is answered
  const isQuestionAnswered = useCallback(
    (questionId: string) => {
      const response = responses[questionId] ?? [];
      return response.length > 0;
    },
    [responses]
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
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
            {currentDifficulty && (
              <Badge variant="outline">
                {String(currentDifficulty).toUpperCase()}
              </Badge>
            )}
            {session?.test_info?.test_type && (
              <Badge variant="secondary">
                {String(session.test_info.test_type).toUpperCase()}
              </Badge>
            )}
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
                        {/* <span className="text-xs text-muted-foreground ml-1">
                          (1-9)
                        </span> */}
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

        <Card>
          <CardContent className="pt-6">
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
                {"paragraph" in (content ?? {}) && content?.paragraph && (
                  <div className="max-h-64 overflow-auto rounded border p-3 bg-muted/30">
                    <p className="text-sm whitespace-pre-wrap">
                      {content.paragraph}
                    </p>
                  </div>
                )}
                <div className="font-medium">{promptText}</div>
                <div className="space-y-2">
                  <RadioGroup
                    value={(() => {
                      const sel =
                        responses[currentQ.question_data.question_id] ?? [];
                      return sel.length > 0 ? String(sel[0]) : undefined;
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
                          key={i}
                          htmlFor={`q-${qid}-${i}`}
                          className={cn(
                            "flex items-center gap-2 cursor-pointer rounded px-2 py-1",
                            isSelected ? "bg-primary/5" : "hover:bg-muted"
                          )}
                        >
                          <RadioGroupItem
                            value={String(i)}
                            id={`q-${qid}-${i}`}
                            disabled={!currentQ.can_modify_response}
                          />
                          <span className="text-sm">{opt}</span>
                        </label>
                      );
                    })}
                  </RadioGroup>
                </div>

                <div className="flex flex-wrap gap-2 pt-4">
                  <Button
                    variant="outline"
                    onClick={goPrev}
                    disabled={questions.currentIndex === 0}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                  </Button>
                  <Button
                    onClick={goNext}
                    disabled={
                      questions.currentIndex >= allQuestionIds.length - 1
                    }
                  >
                    Next <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                  <Button
                    onClick={() => setConfirmSubmitOpen(true)}
                    disabled={saving}
                    className="ml-auto"
                  >
                    Submit Test
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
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
                const isCurrent = idx === questions.currentIndex;
                const isAnswered = isQuestionAnswered(id);
                const isFlagged = Boolean(questions.flaggedIds[id]);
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
                        ? "outline outline-1 outline-yellow-400"
                        : ""
                    )}
                    onClick={() => setQuestionsIndex(idx)}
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
    </div>
  );
}
