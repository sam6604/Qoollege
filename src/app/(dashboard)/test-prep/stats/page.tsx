"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getPerformanceHistory,
  getPerformanceTrends,
  getStatsOverview,
  getSubjectMastery,
  type PerformanceHistoryResponse,
  type PerformanceTrendsResponse,
  type StatsOverviewResponse,
  type SubjectMasteryResponse,
  type TrendsPeriod,
} from "@/components/test-prep/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  BarChart3,
  Trophy,
  Activity,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { parseBackendTimestamp } from "@/lib/utils";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";

function StatCard({
  title,
  value,
  icon,
  subtitle,
}: {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {subtitle ? (
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function DeltaBadge({ delta }: { delta: number | null | undefined }) {
  if (delta === null || delta === undefined) {
    return (
      <Badge variant="outline" className="gap-1">
        <Minus className="h-3 w-3" /> N/A
      </Badge>
    );
  }
  if (delta > 0)
    return (
      <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
        <TrendingUp className="h-3 w-3" /> +{delta}
      </Badge>
    );
  if (delta < 0)
    return (
      <Badge className="gap-1 bg-rose-600 text-white hover:bg-rose-600">
        <TrendingDown className="h-3 w-3" /> {delta}
      </Badge>
    );
  return (
    <Badge variant="secondary" className="gap-1">
      <Minus className="h-3 w-3" /> {delta}
    </Badge>
  );
}

export default function SATStatsPage() {
  const [period, setPeriod] = useState<TrendsPeriod>("30d");
  const [historyLimit, setHistoryLimit] = useState<number>(10);

  const {
    data: overview,
    isLoading: overviewLoading,
    error: overviewError,
  } = useQuery<StatsOverviewResponse>({
    queryKey: ["sat-stats-overview"],
    queryFn: getStatsOverview,
  });

  const {
    data: trends,
    isLoading: trendsLoading,
    error: trendsError,
  } = useQuery<PerformanceTrendsResponse>({
    queryKey: ["sat-stats-trends", period],
    queryFn: () => getPerformanceTrends(period),
  });

  const {
    data: mastery,
    isLoading: masteryLoading,
    error: masteryError,
  } = useQuery<SubjectMasteryResponse>({
    queryKey: ["sat-stats-mastery"],
    queryFn: getSubjectMastery,
  });

  const {
    data: history,
    isLoading: historyLoading,
    error: historyError,
  } = useQuery<PerformanceHistoryResponse>({
    queryKey: ["sat-stats-history", historyLimit],
    queryFn: () => getPerformanceHistory(historyLimit),
  });

  const accuracySeries = useMemo(() => {
    return (trends?.trends ?? []).map((t) => ({
      date: t.date,
      dateLabel: format(parseBackendTimestamp(t.date), "MMM d"),
      accuracy: t.accuracy_percentage,
      questions: t.questions_answered,
    }));
  }, [trends]);

  const questionsSeries = accuracySeries;

  return (
    <div className="mx-auto space-y-6 pt-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            SAT Performance Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Your test activity, trends, and mastery overview.
          </p>
        </div>
      </div>

      {(overviewError || trendsError || masteryError || historyError) && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            {(overviewError as Error)?.message ||
              (trendsError as Error)?.message ||
              (masteryError as Error)?.message ||
              (historyError as Error)?.message ||
              "Failed to load stats. Please try again."}
          </AlertDescription>
        </Alert>
      )}

      {/* Overview cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {overviewLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))
        ) : overview ? (
          <>
            <StatCard
              title="Tests Taken"
              value={overview.total_tests_taken}
              icon={<Activity className="h-4 w-4 text-muted-foreground" />}
              subtitle={`${overview.total_tests_completed} completed`}
            />
            <StatCard
              title="Average Score"
              value={overview.average_score}
              icon={<BarChart3 className="h-4 w-4 text-muted-foreground" />}
              subtitle={`Completion: ${overview.completion_rate}%`}
            />
            <StatCard
              title="Total Time Spent"
              value={`${overview.total_time_spent_hours.toFixed(2)} hrs`}
              icon={<Clock className="h-4 w-4 text-muted-foreground" />}
              subtitle={`Best: ${overview.best_score}`}
            />
            <StatCard
              title="Recent Score"
              value={overview.recent_score}
              icon={<Trophy className="h-4 w-4 text-muted-foreground" />}
              subtitle={`Trend: ${String(overview.improvement_trend)}`}
            />
          </>
        ) : null}
      </div>

      {/* Trends */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            Performance Trends
            {trends?.overall_improvement !== undefined && (
              <DeltaBadge delta={trends?.overall_improvement} />
            )}
          </CardTitle>
          <div className="w-40">
            <Select
              value={period}
              onValueChange={(v) => setPeriod(v as TrendsPeriod)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select period (trends)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="90d">Last 90 days</SelectItem>
                <SelectItem value="1y">Last year</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {trendsLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : (
            <div className="grid gap-6 lg:grid-cols-5">
              <div className="lg:col-span-3 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={accuracySeries}
                    margin={{ left: 8, right: 8, top: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(val: number) => `${val}%`}
                      labelFormatter={(l) => `Date: ${l}`}
                    />
                    <Line
                      type="monotone"
                      dataKey="accuracy"
                      stroke="#2563eb"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="lg:col-span-2 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={questionsSeries}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip labelFormatter={(l) => `Date: ${l}`} />
                    <Bar
                      dataKey="questions"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
          {trends && (
            <div className="text-xs text-muted-foreground">
              Consistency score:{" "}
              <span className="font-medium text-foreground">
                {trends.consistency_score}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subject Mastery */}
      <Card>
        <CardHeader>
          <CardTitle>Subject Mastery</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {masteryLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-40 w-full" />
              ))}
            </div>
          ) : mastery ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>
                  Strongest:{" "}
                  {mastery.strongest_subject ? (
                    <Badge variant="secondary" className="ml-1 capitalize">
                      {mastery.strongest_subject}
                    </Badge>
                  ) : (
                    "N/A"
                  )}
                </span>
                <Separator orientation="vertical" className="h-4" />
                <span>
                  Weakest:{" "}
                  {mastery.weakest_subject ? (
                    <Badge variant="outline" className="ml-1 capitalize">
                      {mastery.weakest_subject}
                    </Badge>
                  ) : (
                    "N/A"
                  )}
                </span>
                <Separator orientation="vertical" className="h-4" />
                <span>Overall: {mastery.overall_mastery_level}</span>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {mastery.subjects.map((s) => (
                  <Card key={s.subject}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base capitalize">
                          {s.subject}
                        </CardTitle>
                        <Badge variant="secondary" className="capitalize">
                          {s.mastery_level}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="text-sm text-muted-foreground">
                        Accuracy:{" "}
                        <span className="font-medium text-foreground">
                          {s.accuracy_percentage}%
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Attempts:{" "}
                        <span className="font-medium text-foreground">
                          {s.questions_attempted}
                        </span>{" "}
                        · Correct: {s.questions_correct}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Confidence:{" "}
                        <span className="font-medium text-foreground">
                          {s.confidence_score}%
                        </span>
                      </div>
                      {s.areas_for_improvement?.length ? (
                        <div className="pt-2">
                          <div className="text-xs font-medium mb-1">
                            Areas for improvement
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {s.areas_for_improvement.map((a) => (
                              <Badge
                                key={a}
                                variant="outline"
                                className="text-xs"
                              >
                                {a}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      {/* Performance History */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Recent Test History</CardTitle>
          <div className="w-36">
            <Select
              value={String(historyLimit)}
              onValueChange={(v) => setHistoryLimit(Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="History limit (history)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">Last 5 tests</SelectItem>
                <SelectItem value="10">Last 10 tests</SelectItem>
                <SelectItem value="20">Last 20 tests</SelectItem>
                <SelectItem value="50">Last 50 tests</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : history ? (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Best Performance
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {history.best_performance ? (
                      <div className="text-sm">
                        <div className="font-medium">
                          Score: {history.best_performance.final_score}
                        </div>
                        <div className="text-muted-foreground">
                          {format(
                            parseBackendTimestamp(
                              history.best_performance.test_date
                            ),
                            "MMM d, yyyy p"
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm text-muted-foreground">
                        No data
                      </div>
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Most Recent</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {history.most_recent ? (
                      <div className="text-sm">
                        <div className="font-medium">
                          Score: {history.most_recent.final_score}
                        </div>
                        <div className="text-muted-foreground">
                          {format(
                            parseBackendTimestamp(
                              history.most_recent.test_date
                            ),
                            "MMM d, yyyy p"
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm text-muted-foreground">
                        No data
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Improvement</TableHead>
                    <TableHead>Percentile</TableHead>
                    <TableHead>Subjects</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(history.tests ?? []).map((t) => (
                    <TableRow key={t.test_id}>
                      <TableCell className="whitespace-nowrap">
                        {format(
                          parseBackendTimestamp(t.test_date),
                          "MMM d, yyyy p"
                        )}
                      </TableCell>
                      <TableCell>{t.final_score}</TableCell>
                      <TableCell>
                        <DeltaBadge delta={t.improvement_from_previous} />
                      </TableCell>
                      <TableCell>{t.percentile_rank ?? "-"}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(t.subject_breakdown || {}).length ? (
                            Object.entries(t.subject_breakdown).map(
                              ([k, v]) => (
                                <Badge
                                  key={k}
                                  variant="outline"
                                  className="capitalize"
                                >
                                  {k}: {v}
                                </Badge>
                              )
                            )
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
