"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { TestSessionResponse } from "@/types/test-prep";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, parseBackendTimestamp } from "@/lib/utils";
import { format } from "date-fns";
import type React from "react";
import {
  Trophy,
  TrendingUp,
  CircleCheck,
  CircleX,
  HelpCircle,
  ClipboardList,
  Clock,
  Hourglass,
  ChevronLeft,
  Crown,
  Sparkles,
} from "lucide-react";
import { UpgradePopup } from "@/components/ui/upgrade-popup";

export default function ResultsContainer({
  testId,
  initialResultsData,
  isPaid = false,
}: {
  testId: string;
  initialResultsData: TestSessionResponse;
  isPaid?: boolean;
}) {
  const router = useRouter();
  const [session] = useState(initialResultsData);
  const [ready, setReady] = useState(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  useEffect(() => {
    if (
      session?.test_info.current_status === "completed" ||
      session?.test_info.current_status === "expired"
    )
      setReady(true);
    else setReady(false);
  }, [session]);

  const results = session?.results;
  const totalQuestions = session?.test_info.total_questions ?? 0;
  const correct = results?.questions_correct ?? 0;
  const incorrect = results?.questions_incorrect ?? 0;
  const unanswered =
    (session?.test_info.total_questions ?? 0) - correct - incorrect;
  const answered = correct + incorrect;
  const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  const percentile = results?.percentile;

  const finishedAt =
    results?.finished_at || results?.evaluation_timestamp
      ? format(
          parseBackendTimestamp(
            (results?.finished_at || results?.evaluation_timestamp) as string
          ),
          "PPp"
        )
      : null;
  const durationSeconds = results?.duration_seconds ?? null;

  const subjectEntries = results?.subject_breakdown
    ? Object.entries(results.subject_breakdown).map(([key, sb]) => {
        const breakdown = sb as any;
        return {
          key,
          correct: breakdown.correct,
          total: breakdown.total,
          percentage: breakdown.percentage,
        };
      })
    : Object.entries(results?.subject_scores || {}).map(([key, sc]) => {
        const legacy = sc as any;
        return {
          key,
          correct: legacy?.correct ?? 0,
          total: legacy?.total ?? 0,
          percentage: legacy?.percentage ?? 0,
        };
      });

  // In-progress state
  if (!ready) {
    return (
      <div className="max-w-3xl mx-auto space-y-3">
        <div>
          <Button variant="ghost" onClick={() => router.push("/test-prep")}>
            <ChevronLeft className="h-4 w-4 mr-1" /> Back to Tests
          </Button>
        </div>
        <Card>
          <CardContent className="pt-6 flex items-center justify-between gap-4">
            <div>
              <div className="text-xl font-semibold">
                Your test is still in progress
              </div>
              <div className="text-sm text-muted-foreground">
                Resume to finish and view your results.
              </div>
            </div>
            <Button onClick={() => router.push(`/test-prep/${testId}/test`)}>
              Resume Test
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!results)
    return <div className="max-w-3xl mx-auto">No results available.</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Top-left back button */}
      <div>
        <Button
          className="cursor-pointer"
          variant="ghost"
          onClick={() => router.push("/test-prep")}
        >
          <ChevronLeft className="h-4 w-4 mr-1" /> Back to Tests
        </Button>
      </div>

      {/* Score header */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-2xl font-bold inline-flex items-center gap-2">
                <Trophy className="h-6 w-6 text-yellow-500" /> Score:{" "}
                {results.final_score}
                {typeof percentile === "number" && (
                  <Badge
                    variant="secondary"
                    className="ml-2 inline-flex items-center gap-1"
                  >
                    <TrendingUp className="h-4 w-4" /> Top {percentile}%
                  </Badge>
                )}
              </div>
              <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-2">
                {session?.test_info?.test_type && (
                  <Badge variant="outline">
                    {String(session.test_info.test_type).toUpperCase()}
                  </Badge>
                )}
                {totalQuestions ? (
                  <span className="inline-flex items-center gap-1">
                    <ClipboardList className="h-4 w-4" /> {totalQuestions}{" "}
                    questions
                  </span>
                ) : null}
                {finishedAt && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4" /> Finished {finishedAt}
                  </span>
                )}
                {typeof durationSeconds === "number" && (
                  <span className="inline-flex items-center gap-1">
                    <Hourglass className="h-4 w-4" />{" "}
                    {formatDuration(durationSeconds)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              {/* Make review primary and remove start new test */}
              <Button
                className="cursor-pointer"
                onClick={() =>
                  router.push(`/test-prep/${testId}/review-answers`)
                }
              >
                Review Answers
              </Button>
            </div>
          </div>

          {/* KPI grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
            <KpiCard
              icon={<CircleCheck className="h-5 w-5 text-green-600" />}
              label="Correct"
              value={correct}
            />
            <KpiCard
              icon={<CircleX className="h-5 w-5 text-red-600" />}
              label="Incorrect"
              value={incorrect}
            />
            <KpiCard
              icon={<HelpCircle className="h-5 w-5 text-muted-foreground" />}
              label="Unanswered"
              value={unanswered}
            />
            <KpiCard
              icon={<TrendingUp className="h-5 w-5 text-blue-600" />}
              label="Accuracy"
              value={`${accuracy}%`}
            />
          </div>
        </CardContent>
      </Card>

      {/* Upgrade Banner for Free Users */}
      {!isPaid && (
        <Card
          className={`border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 dark:border-blue-800`}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 flex-1">
                <div className="flex-shrink-0 p-2 rounded-lg bg-blue-100 dark:bg-blue-900/50">
                  <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold mb-1 text-blue-900 dark:text-blue-100">
                    Ready for More?
                  </h3>
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    You've completed your free mini test! Upgrade to access full-length SAT tests and detailed answer reviews.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => setIsUpgradeOpen(true)}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-100 border border-slate-700 flex-shrink-0"
              >
                <Crown className="h-4 w-4 mr-2" />
                Upgrade
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Subject breakdown */}
      {subjectEntries.length > 0 && (
        <Card>
          <CardContent className="pt-6 space-y-3">
            <div className="text-base font-semibold">Subjectwise Accuracy</div>
            <div className="space-y-3">
              {subjectEntries.map((sb) => {
                const subjectLabel = String(sb.key).toUpperCase();
                return (
                  <div key={sb.key} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{subjectLabel}</Badge>
                      </div>
                      <div className="text-muted-foreground tabular-nums">
                        {sb.correct} correct out of {sb.total} •{" "}
                        {Math.round(sb.percentage)}%
                      </div>
                    </div>
                    <Progress value={sb.percentage} />
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Removed footer actions as requested */}

      <UpgradePopup
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className={cn("rounded-md border p-3")}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-center gap-2">
        {icon}
        <div className="text-xl font-semibold tabular-nums">{value}</div>
      </div>
    </div>
  );
}

function formatDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
