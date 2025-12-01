import { Suspense } from "react";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { and, eq, gte, sql, desc, inArray, isNotNull } from "drizzle-orm";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import StatsContent from "@/components/test-prep/StatsContent";
import type { AllStatsData, PracticeStatsData } from "@/types/test-stats";
import { isRedirectError } from "next/dist/client/components/redirect-error";

// ===== Shared Calculation Functions =====

function calculateImprovementTrend<T>(
  values: T[],
  valueExtractor: (item: T) => number | null
): "improving" | "declining" | "stable" {
  const validValues = values
    .map(valueExtractor)
    .filter((v): v is number => v !== null && v !== undefined);

  if (validValues.length < 3) {
    return "stable";
  }

  const recentAvg =
    (validValues[validValues.length - 1] + validValues[validValues.length - 2]) /
    2;
  const olderAvg = (validValues[0] + validValues[1]) / 2;

  if (recentAvg > olderAvg * 1.05) {
    return "improving";
  } else if (recentAvg < olderAvg * 0.95) {
    return "declining";
  }
  return "stable";
}

interface TrendDataPoint {
  date: string;
  accuracy_percentage: number;
  questions_answered: number;
  average_time_per_question?: number;
}

function calculateTrendsMetrics(
  trendsData: TrendDataPoint[]
): {
  overall_improvement: number;
  consistency_score: number;
} {
  let overallImprovement = 0;
  if (trendsData.length >= 2) {
    const firstAccuracy = trendsData[0].accuracy_percentage;
    const lastAccuracy = trendsData[trendsData.length - 1].accuracy_percentage;
    overallImprovement = lastAccuracy - firstAccuracy;
  }

  let consistencyScore = 100;
  if (trendsData.length > 1) {
    const accuracies = trendsData.map((t) => t.accuracy_percentage);
    const avgAccuracy =
      accuracies.reduce((a, b) => a + b, 0) / accuracies.length;
    const variance =
      accuracies.reduce(
        (sum, acc) => sum + Math.pow(acc - avgAccuracy, 2),
        0
      ) / accuracies.length;
    consistencyScore = Math.max(0, 100 - variance);
  }

  return {
    overall_improvement: Math.round(overallImprovement * 100) / 100,
    consistency_score: Math.round(consistencyScore * 100) / 100,
  };
}

interface SubjectResponse {
  isCorrect: boolean | null;
  isSkipped?: boolean;
  subject: string;
  category?: string | null;
}

function calculateSubjectMastery(
  responses: SubjectResponse[]
): {
  subjects: Array<{
    subject: string;
    accuracy_percentage: number;
    questions_attempted: number;
    questions_correct: number;
    questions_skipped?: number;
    mastery_level: "beginner" | "intermediate" | "advanced";
    confidence_score: number;
    areas_for_improvement: string[];
  }>;
  strongest_subject: string | null;
  weakest_subject: string | null;
  overall_mastery_level: "beginner" | "intermediate" | "advanced";
} {
  const subjectData: Record<
    string,
    { correct: number; total: number; skipped: number; categories: Set<string> }
  > = {};

  for (const response of responses) {
    const subjectStr = response.subject.toLowerCase();
    if (!subjectData[subjectStr]) {
      subjectData[subjectStr] = {
        correct: 0,
        total: 0,
        skipped: 0,
        categories: new Set(),
      };
    }

    if (response.isSkipped) {
      subjectData[subjectStr].skipped += 1;
    } else if (response.isCorrect !== null) {
      subjectData[subjectStr].total += 1;
      if (response.isCorrect === true) {
        subjectData[subjectStr].correct += 1;
      }
    }
    if (response.category) {
      subjectData[subjectStr].categories.add(response.category);
    }
  }

  const subjects = Object.entries(subjectData).map(([subjectName, data]) => {
    const accuracy = data.total > 0 ? (data.correct / data.total) * 100 : 0;

    let masteryLevel: "beginner" | "intermediate" | "advanced" = "beginner";
    let confidence = 0;

    if (accuracy >= 80) {
      masteryLevel = "advanced";
      confidence = Math.min(95, 70 + (accuracy - 80) * 1.25);
    } else if (accuracy >= 60) {
      masteryLevel = "intermediate";
      confidence = Math.min(75, 50 + (accuracy - 60) * 1.25);
    } else {
      confidence = Math.max(25, accuracy * 0.8);
    }

    const areasForImprovement: string[] = [];
    if (accuracy < 70) {
      areasForImprovement.push(...Array.from(data.categories).slice(0, 3));
    }

    return {
      subject: subjectName,
      accuracy_percentage: Math.round(accuracy * 100) / 100,
      questions_attempted: data.total,
      questions_correct: data.correct,
      ...(data.skipped > 0 && { questions_skipped: data.skipped }),
      mastery_level: masteryLevel,
      confidence_score: Math.round(confidence * 100) / 100,
      areas_for_improvement: areasForImprovement,
    };
  });

  const strongest =
    subjects.length > 0
      ? subjects.reduce((max, s) =>
          s.accuracy_percentage > max.accuracy_percentage ? s : max
        ).subject
      : null;
  const weakest =
    subjects.length > 0
      ? subjects.reduce((min, s) =>
          s.accuracy_percentage < min.accuracy_percentage ? s : min
        ).subject
      : null;

  const avgAccuracy =
    subjects.length > 0
      ? subjects.reduce((sum, s) => sum + s.accuracy_percentage, 0) /
        subjects.length
      : 0;

  let overallMasteryLevel: "beginner" | "intermediate" | "advanced" =
    "beginner";
  if (avgAccuracy >= 75) {
    overallMasteryLevel = "advanced";
  } else if (avgAccuracy >= 55) {
    overallMasteryLevel = "intermediate";
  }

  return {
    subjects,
    strongest_subject: strongest,
    weakest_subject: weakest,
    overall_mastery_level: overallMasteryLevel,
  };
}

function calculateHistoryStats<T extends { improvement_from_previous: number | null }>(
  items: T[]
): {
  most_recent: T | null;
  average_improvement: number | null;
} {
  const mostRecent = items.length > 0 ? items[0] : null;

  const improvements = items
    .filter((item) => item.improvement_from_previous !== null)
    .map((item) => item.improvement_from_previous!);
  const averageImprovement =
    improvements.length > 0
      ? Math.round(
          (improvements.reduce((a, b) => a + b, 0) / improvements.length) * 100
        ) / 100
      : null;

  return {
    most_recent: mostRecent,
    average_improvement: averageImprovement,
  };
}

function StatsLoadingSkeleton() {
  return (
    <div className="mx-auto space-y-6 pt-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
      </div>

      {/* Overview cards skeleton */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>

      {/* Trends skeleton */}
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-72 w-full" />
        </CardContent>
      </Card>

      {/* Mastery skeleton */}
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

async function getAllStatsData(
  userId: string,
  period: string = "30d",
  historyLimit: number = 10
): Promise<AllStatsData> {
  // 1. Get all user tests
  const userTests = await db
    .select()
    .from(schema.userTests)
    .where(eq(schema.userTests.userId, userId));

  const completedTests = userTests.filter((t) => t.status === "COMPLETED");

  // 2. Calculate Overview
  const totalTests = userTests.length;
  const totalCompleted = completedTests.length;

  const scores = completedTests
    .filter((t) => t.finalScore !== null)
    .map((t) => t.finalScore as number);

  const averageScore =
    scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  const bestScore = scores.length > 0 ? Math.max(...scores) : null;

  // Get most recent score
  const recentTests = [...userTests].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  let recentScore = null;
  for (const test of recentTests) {
    if (test.finalScore !== null) {
      recentScore = test.finalScore;
      break;
    }
  }

  // Calculate total time spent
  const durations = completedTests
    .filter((t) => t.duration !== null)
    .map((t) => t.duration as number);
  const totalTimeHours =
    durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / 3600 : 0;

  // Calculate improvement trend
  const improvementTrend = calculateImprovementTrend(
    completedTests,
    (t) => t.finalScore
  );

  const overview = {
    total_tests_taken: totalTests,
    total_tests_completed: totalCompleted,
    average_score: Math.round(averageScore * 100) / 100,
    completion_rate:
      totalTests > 0
        ? Math.round((totalCompleted / totalTests) * 100 * 100) / 100
        : 0,
    total_time_spent_hours: Math.round(totalTimeHours * 100) / 100,
    best_score: bestScore,
    recent_score: recentScore,
    improvement_trend: improvementTrend,
  };

  // 3. Calculate Performance Trends
  const daysMap: Record<string, number> = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
    "1y": 365,
  };
  const days = daysMap[period] || 30;
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const trendsTests = completedTests
    .filter(
      (t) =>
        t.finishedAt && new Date(t.finishedAt).getTime() >= startDate.getTime()
    )
    .sort(
      (a, b) =>
        new Date(a.finishedAt!).getTime() - new Date(b.finishedAt!).getTime()
    );

  // Batch query all responses for trends tests
  const trendsTestIds = trendsTests.map((t) => t.testId);
  const allTrendsResponses =
    trendsTestIds.length > 0
      ? await db
          .select()
          .from(schema.testResponses)
          .where(
            and(
              eq(schema.testResponses.userId, userId),
              inArray(schema.testResponses.testId, trendsTestIds)
            )
          )
      : [];

  // Group responses by testId
  const responsesByTestId = allTrendsResponses.reduce(
    (acc, response) => {
      if (!acc[response.testId]) {
        acc[response.testId] = [];
      }
      acc[response.testId].push(response);
      return acc;
    },
    {} as Record<string, typeof allTrendsResponses>
  );

  const trendsData = [];
  for (const test of trendsTests) {
    const responses = responsesByTestId[test.testId] || [];

    if (responses.length > 0) {
      const correctCount = responses.filter((r) => r.isCorrect === true).length;
      const accuracy = (correctCount / responses.length) * 100;

      const times = responses
        .filter((r) => r.timeSpent !== null)
        .map((r) => r.timeSpent as number);
      const avgTime =
        times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : 0;

      trendsData.push({
        date: test.finishedAt!,
        accuracy_percentage: Math.round(accuracy * 100) / 100,
        questions_answered: responses.length,
        average_time_per_question: Math.round(avgTime * 100) / 100,
      });
    }
  }

  const { overall_improvement, consistency_score } =
    calculateTrendsMetrics(trendsData);

  const trends = {
    period,
    trends: trendsData,
    overall_improvement,
    consistency_score,
  };

  // 4. Calculate Subject Mastery
  const allResponses = await db
    .select({
      isCorrect: schema.testResponses.isCorrect,
      subject: schema.questions.subject,
      category: schema.questions.category,
    })
    .from(schema.testResponses)
    .innerJoin(
      schema.questions,
      eq(schema.testResponses.questionId, schema.questions.id)
    )
    .where(
      and(
        eq(schema.testResponses.userId, userId),
        isNotNull(schema.testResponses.isCorrect)
      )
    );

  const mastery = calculateSubjectMastery(
    allResponses.map((r) => ({
      isCorrect: r.isCorrect,
      subject: r.subject,
      category: r.category,
    }))
  );

  // 5. Calculate Performance History
  const historyTests = completedTests
    .filter((t) => t.finalScore !== null)
    .sort(
      (a, b) =>
        new Date(b.finishedAt!).getTime() - new Date(a.finishedAt!).getTime()
    )
    .slice(0, historyLimit);

  // Batch query all responses for history tests
  const historyTestIds = historyTests.map((t) => t.testId);
  const allHistoryResponses =
    historyTestIds.length > 0
      ? await db
          .select({
            testId: schema.testResponses.testId,
            isCorrect: schema.testResponses.isCorrect,
            subject: schema.questions.subject,
          })
          .from(schema.testResponses)
          .innerJoin(
            schema.questions,
            eq(schema.testResponses.questionId, schema.questions.id)
          )
          .where(
            and(
              eq(schema.testResponses.userId, userId),
              inArray(schema.testResponses.testId, historyTestIds)
            )
          )
      : [];

  // Group responses by testId
  const historyResponsesByTestId = allHistoryResponses.reduce(
    (acc, response) => {
      if (!acc[response.testId]) {
        acc[response.testId] = [];
      }
      acc[response.testId].push(response);
      return acc;
    },
    {} as Record<string, typeof allHistoryResponses>
  );

  const tests = [];
  let previousScore: number | null = null;

  for (const test of historyTests.reverse()) {
    // Get subject breakdown for this test from batched data
    const testResponses = historyResponsesByTestId[test.testId] || [];

    const subjectBreakdown: Record<string, { correct: number; total: number }> =
      {};
    for (const response of testResponses) {
      const subject = response.subject.toLowerCase();
      if (!subjectBreakdown[subject]) {
        subjectBreakdown[subject] = { correct: 0, total: 0 };
      }
      subjectBreakdown[subject].total += 1;
      if (response.isCorrect) {
        subjectBreakdown[subject].correct += 1;
      }
    }

    const subjectPercentages: Record<string, number> = {};
    for (const [subject, data] of Object.entries(subjectBreakdown)) {
      subjectPercentages[subject] =
        data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0;
    }

    const improvement =
      previousScore !== null ? test.finalScore! - previousScore : null;

    // Calculate percentile (simplified - compare against all scores)
    const allScores = await db
      .select({ finalScore: schema.userTests.finalScore })
      .from(schema.userTests)
      .where(
        and(
          eq(schema.userTests.status, "COMPLETED"),
          isNotNull(schema.userTests.finalScore)
        )
      );

    const lowerScores = allScores.filter(
      (s) => s.finalScore! < test.finalScore!
    ).length;
    const totalScores = allScores.length;
    const percentile =
      totalScores > 0 ? (lowerScores / totalScores) * 100 : null;

    tests.push({
      test_id: test.testId,
      test_date: test.finishedAt!,
      final_score: test.finalScore!,
      subject_breakdown: subjectPercentages,
      improvement_from_previous: improvement,
      percentile_rank:
        percentile !== null ? Math.round(percentile * 100) / 100 : null,
    });

    previousScore = test.finalScore!;
  }

  tests.reverse(); // Most recent first

  const bestPerformance =
    tests.length > 0
      ? tests.reduce((max, t) => (t.final_score > max.final_score ? t : max))
      : null;
  const { most_recent, average_improvement } = calculateHistoryStats(tests);

  const history = {
    tests,
    best_performance: bestPerformance,
    most_recent,
    average_improvement,
  };

  return {
    overview,
    trends,
    mastery,
    history,
  };
}

async function getAllPracticeStatsData(
  userId: string,
  period: string = "30d",
  historyLimit: number = 10
): Promise<PracticeStatsData> {
  // 1. Get all practice sessions
  const practiceSessions = await db
    .select()
    .from(schema.practiceSessions)
    .where(eq(schema.practiceSessions.userId, userId));

  // Get completed sessions (those with completedAt set)
  const completedSessions = await db
    .select()
    .from(schema.practiceSessions)
    .where(
      and(
        eq(schema.practiceSessions.userId, userId),
        isNotNull(schema.practiceSessions.completedAt)
      )
    );

  // 2. Calculate Overview
  const totalSessions = practiceSessions.length;
  const totalCompleted = completedSessions.length;

  const accuracies = completedSessions
    .filter((s) => s.questionsAttempted > 0)
    .map((s) => (s.questionsCorrect / s.questionsAttempted) * 100);

  const averageAccuracy =
    accuracies.length > 0
      ? accuracies.reduce((a, b) => a + b, 0) / accuracies.length
      : 0;
  const bestAccuracy =
    accuracies.length > 0 ? Math.max(...accuracies) : null;

  // Get most recent accuracy
  const recentSessions = [...completedSessions].sort(
    (a, b) =>
      new Date(b.completedAt!).getTime() -
      new Date(a.completedAt!).getTime()
  );
  let recentAccuracy = null;
  for (const session of recentSessions) {
    if (session.questionsAttempted > 0) {
      recentAccuracy =
        (session.questionsCorrect / session.questionsAttempted) * 100;
      break;
    }
  }

  // Calculate total questions answered and skipped
  const totalQuestionsAnswered = completedSessions.reduce(
    (sum, s) => sum + s.questionsAttempted,
    0
  );
  const totalQuestionsSkipped = completedSessions.reduce(
    (sum, s) => sum + s.questionsSkipped,
    0
  );

  // Calculate improvement trend
  const improvementTrend = calculateImprovementTrend(
    completedSessions,
    (s) => (s.questionsAttempted > 0 ? (s.questionsCorrect / s.questionsAttempted) * 100 : null)
  );

  const overview = {
    total_sessions_taken: totalSessions,
    total_sessions_completed: totalCompleted,
    average_accuracy: Math.round(averageAccuracy * 100) / 100,
    completion_rate:
      totalSessions > 0
        ? Math.round((totalCompleted / totalSessions) * 100 * 100) / 100
        : 0,
    total_questions_answered: totalQuestionsAnswered,
    best_accuracy: bestAccuracy ? Math.round(bestAccuracy * 100) / 100 : null,
    recent_accuracy: recentAccuracy
      ? Math.round(recentAccuracy * 100) / 100
      : null,
    total_questions_skipped: totalQuestionsSkipped,
    improvement_trend: improvementTrend,
  };

  // 3. Calculate Performance Trends
  const daysMap: Record<string, number> = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
    "1y": 365,
  };
  const days = daysMap[period] || 30;
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const trendsSessions = completedSessions
    .filter(
      (s) =>
        s.completedAt &&
        new Date(s.completedAt).getTime() >= startDate.getTime()
    )
    .sort(
      (a, b) =>
        new Date(a.completedAt!).getTime() -
        new Date(b.completedAt!).getTime()
    );

  const trendsData = [];
  for (const session of trendsSessions) {
    if (session.questionsAttempted > 0) {
      const accuracy =
        (session.questionsCorrect / session.questionsAttempted) * 100;
      trendsData.push({
        date: session.completedAt!,
        accuracy_percentage: Math.round(accuracy * 100) / 100,
        questions_answered: session.questionsAttempted,
      });
    }
  }

  const { overall_improvement, consistency_score } =
    calculateTrendsMetrics(trendsData);

  const trends = {
    period,
    trends: trendsData,
    overall_improvement,
    consistency_score,
  };

  // 4. Calculate Subject Mastery
  const sessionIds = completedSessions.map((s) => s.id);
  const allPracticeResponses =
    sessionIds.length > 0
      ? await db
          .select({
            isCorrect: schema.practiceQuestionDetails.isCorrect,
            isSkipped: schema.practiceQuestionDetails.isSkipped,
            subject: schema.questions.subject,
            category: schema.questions.category,
          })
          .from(schema.practiceQuestionDetails)
          .innerJoin(
            schema.questions,
            eq(
              schema.practiceQuestionDetails.questionId,
              schema.questions.id
            )
          )
          .where(
            inArray(
              schema.practiceQuestionDetails.practiceSessionId,
              sessionIds
            )
          )
      : [];

  const mastery = calculateSubjectMastery(
    allPracticeResponses.map((r) => ({
      isCorrect: r.isCorrect,
      isSkipped: r.isSkipped,
      subject: r.subject,
      category: r.category,
    }))
  );

  // 5. Calculate Performance History
  const historySessions = completedSessions
    .filter((s) => s.questionsAttempted > 0)
    .sort(
      (a, b) =>
        new Date(b.completedAt!).getTime() -
        new Date(a.completedAt!).getTime()
    )
    .slice(0, historyLimit);

  // Batch query all question details for history sessions
  const historySessionIds = historySessions.map((s) => s.id);
  const allHistoryQuestionDetails =
    historySessionIds.length > 0
      ? await db
          .select({
            practiceSessionId: schema.practiceQuestionDetails.practiceSessionId,
            isCorrect: schema.practiceQuestionDetails.isCorrect,
            isSkipped: schema.practiceQuestionDetails.isSkipped,
            subject: schema.questions.subject,
          })
          .from(schema.practiceQuestionDetails)
          .innerJoin(
            schema.questions,
            eq(
              schema.practiceQuestionDetails.questionId,
              schema.questions.id
            )
          )
          .where(
            inArray(
              schema.practiceQuestionDetails.practiceSessionId,
              historySessionIds
            )
          )
      : [];

  // Group question details by practiceSessionId
  const questionDetailsBySessionId = allHistoryQuestionDetails.reduce(
    (acc, detail) => {
      if (!acc[detail.practiceSessionId]) {
        acc[detail.practiceSessionId] = [];
      }
      acc[detail.practiceSessionId].push(detail);
      return acc;
    },
    {} as Record<string, typeof allHistoryQuestionDetails>
  );

  const sessions = [];
  let previousAccuracy: number | null = null;

  for (const session of historySessions.reverse()) {
    const sessionAccuracy =
      (session.questionsCorrect / session.questionsAttempted) * 100;

    // Get subject breakdown for this session from batched data
    const sessionQuestionDetails =
      questionDetailsBySessionId[session.id] || [];

    const subjectBreakdown: Record<
      string,
      { correct: number; total: number }
    > = {};
    for (const detail of sessionQuestionDetails) {
      // Only count non-skipped questions in subject breakdown
      if (!detail.isSkipped && detail.isCorrect !== null) {
        const subject = detail.subject.toLowerCase();
        if (!subjectBreakdown[subject]) {
          subjectBreakdown[subject] = { correct: 0, total: 0 };
        }
        subjectBreakdown[subject].total += 1;
        if (detail.isCorrect === true) {
          subjectBreakdown[subject].correct += 1;
        }
      }
    }

    const subjectPercentages: Record<string, number> = {};
    for (const [subject, data] of Object.entries(subjectBreakdown)) {
      subjectPercentages[subject] =
        data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0;
    }

    const improvement =
      previousAccuracy !== null
        ? Math.round((sessionAccuracy - previousAccuracy) * 100) / 100
        : null;

    sessions.push({
      session_id: session.id,
      session_date: session.completedAt!,
      accuracy_percentage: Math.round(sessionAccuracy * 100) / 100,
      subject_breakdown: subjectPercentages,
      improvement_from_previous: improvement,
      questions_attempted: session.questionsAttempted,
      questions_correct: session.questionsCorrect,
      questions_skipped: session.questionsSkipped,
    });

    previousAccuracy = sessionAccuracy;
  }

  sessions.reverse(); // Most recent first

  const bestPerformance =
    sessions.length > 0
      ? sessions.reduce((max, s) =>
          s.accuracy_percentage > max.accuracy_percentage ? s : max
        )
      : null;
  const { most_recent, average_improvement } = calculateHistoryStats(sessions);

  const history = {
    sessions,
    best_performance: bestPerformance,
    most_recent,
    average_improvement,
  };

  return {
    overview,
    trends,
    mastery,
    history,
  };
}

async function StatsData({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string; mode?: "timed" | "untimed" }>;
}) {
  try {
    const params = await searchParams;
    // Validate mode parameter to prevent invalid values
    const validModes = ["timed", "untimed"] as const;
    const mode = validModes.includes(
      params.mode as typeof validModes[number]
    )
      ? (params.mode as typeof validModes[number])
      : "timed";

    // Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      return (
        <div className="mx-auto space-y-6 pt-6">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center space-y-2">
                <div className="text-lg font-semibold text-destructive">
                  Unauthorized
                </div>
                <div className="text-sm text-muted-foreground">
                  Please sign in to view your stats
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    // Get user roles
    const userRoles = await db.query.userRoles.findMany({
      where: eq(schema.userRoles.userId, session.user.id),
    });

    const roles = userRoles.map((role) => role.role);
    const isLinked = roles.includes("LINKED");

    // Determine which user's data to fetch
    let effectiveUserId = session.user.id;

    // If LINKED user but no studentId, handle redirect
    if (isLinked && !params.studentId) {
      // Get the first accessible student
      const accessibleStudents = await db.query.linkedAccountAccess.findMany({
        where: eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
        limit: 1,
      });

      if (accessibleStudents.length === 0) {
        return (
          <div className="mx-auto space-y-6 pt-6">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <div className="text-lg font-semibold text-destructive">
                    No Access
                  </div>
                  <div className="text-sm text-muted-foreground">
                    You don't have access to any student accounts
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );
      }

      // Return a client-side redirect component
      const { AutoRedirect } = await import(
        "@/components/linked-accounts/auto-redirect"
      );
      const modeParam = mode === "untimed" ? "&mode=untimed" : "";
      return (
        <AutoRedirect
          to={`/test-prep/stats?studentId=${accessibleStudents[0].studentUserId}${modeParam}`}
        />
      );
    }

    if (isLinked && params.studentId) {
      // Verify the linked user has access to this student
      const access = await db.query.linkedAccountAccess.findFirst({
        where: and(
          eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
          eq(schema.linkedAccountAccess.studentUserId, params.studentId)
        ),
      });

      if (!access) {
        return (
          <div className="mx-auto space-y-6 pt-6">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <div className="text-lg font-semibold text-destructive">
                    Unauthorized
                  </div>
                  <div className="text-sm text-muted-foreground">
                    You don't have access to this student's data
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );
      }

      effectiveUserId = params.studentId;
    }

    // Fetch stats data based on mode
    if (mode === "untimed") {
      const practiceStatsData = await getAllPracticeStatsData(effectiveUserId);
      return (
        <StatsContent
          key={`${effectiveUserId}-untimed`}
          initialData={practiceStatsData}
          mode="untimed"
        />
      );
    } else {
      const statsData = await getAllStatsData(effectiveUserId);
      return (
        <StatsContent
          key={`${effectiveUserId}-timed`}
          initialData={statsData}
          mode="timed"
        />
      );
    }
  } catch (error: any) {
    // Re-throw redirect errors
    if (isRedirectError(error)) {
      throw error;
    }

    return (
      <div className="mx-auto space-y-6 pt-6">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center space-y-2">
              <div className="text-lg font-semibold text-destructive">
                Error Loading Stats
              </div>
              <div className="text-sm text-muted-foreground">
                {error?.message || "Failed to load stats data"}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
}

export default async function SATStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string; mode?: "timed" | "untimed" }>;
}) {
  return (
    <Suspense fallback={<StatsLoadingSkeleton />}>
      <StatsData searchParams={searchParams} />
    </Suspense>
  );
}
