import { tryCatch } from "@/lib/try-catch";
import { fetchWithAuth } from "@/lib/api";
import type {
  TestCreateRequest,
  TestPublic,
  TestSessionResponse,
  SingleQuestionResponse,
  SaveResponseResponse,
  TestSubmissionResponse,
  TestsWithUserDataPublic,
  Subject,
} from "@/types/test-prep";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:8000";
const API_VERSION = "/api/v1";

function extractErrorMessage(body: any, fallback: string): string {
  if (!body) return fallback;
  const detail = body.detail ?? body.message ?? body.error;
  if (!detail) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map((d) => {
        if (typeof d === "string") return d;
        if (d?.msg) return d.msg;
        if (d?.message) return d.message;
        try {
          return JSON.stringify(d);
        } catch {
          return String(d);
        }
      })
      .filter(Boolean);
    return parts.join("\n");
  }
  if (typeof detail === "object") {
    if (detail.msg) return detail.msg as string;
    if (detail.message) return detail.message as string;
    try {
      return JSON.stringify(detail);
    } catch {
      return String(detail);
    }
  }
  try {
    return JSON.stringify(detail);
  } catch {
    return String(detail);
  }
}

export async function createTest(payload: TestCreateRequest) {
  const { data: response, error } = await tryCatch(
    fetchWithAuth(`${API_BASE_URL}${API_VERSION}/tests/`, {
      method: "POST",
      body: JSON.stringify({ test_type: "sat", ...payload }),
    })
  );
  if (error) throw error;
  const json = await response.json();
  if (!response.ok)
    throw new Error(extractErrorMessage(json, "Failed to create test"));
  return json as TestPublic;
}

export async function getMyTests(params?: {
  skip?: number;
  limit?: number;
  test_type?: "sat" | "act" | "psat";
}) {
  const searchParams = new URLSearchParams({
    skip: String(params?.skip ?? 0),
    limit: String(params?.limit ?? 100),
    test_type: params?.test_type ?? "sat",
  });
  const { data: response, error } = await tryCatch(
    fetchWithAuth(
      `${API_BASE_URL}${API_VERSION}/tests/my-tests?${searchParams.toString()}`,
      { method: "GET" }
    )
  );
  if (error) throw error;
  const json = await response.json();
  console.log("my-tests");
  console.log(json);
  if (!response.ok)
    throw new Error(extractErrorMessage(json, "Failed to load tests"));
  return json as TestsWithUserDataPublic;
}

export async function getTestSession(testId: string) {
  const { data: response, error } = await tryCatch(
    fetchWithAuth(`${API_BASE_URL}${API_VERSION}/tests/${testId}/session`, {
      method: "GET",
    })
  );
  if (error) throw error;
  const json = await response.json();
  console.log("test-session");
  console.log(json);
  if (!response.ok)
    throw new Error(extractErrorMessage(json, "Failed to load test session"));
  return json as TestSessionResponse;
}

export async function getQuestion(testId: string, questionId: string) {
  const { data: response, error } = await tryCatch(
    fetchWithAuth(
      `${API_BASE_URL}${API_VERSION}/tests/${testId}/questions/${questionId}`,
      { method: "GET" }
    )
  );
  if (error) throw error;
  const json = await response.json();
  console.log("question");
  console.log(json);
  if (!response.ok)
    throw new Error(extractErrorMessage(json, "Failed to load question"));
  return json as SingleQuestionResponse;
}

export async function submitAnswer(
  testId: string,
  questionId: string,
  answer: number[],
  qType: "mcq" | "paragraph_mcq"
) {
  const { data: response, error } = await tryCatch(
    fetchWithAuth(
      `${API_BASE_URL}${API_VERSION}/tests/${testId}/questions/${questionId}/response`,
      {
        method: "POST",
        body: JSON.stringify({
          response: {
            qType,
            ans: answer,
          },
        }),
      }
    )
  );
  if (error) throw error;
  const json = await response.json();
  if (!response.ok)
    throw new Error(extractErrorMessage(json, "Failed to submit answer"));
  return json as SaveResponseResponse;
}

export async function submitTest(testId: string) {
  const { data: response, error } = await tryCatch(
    fetchWithAuth(`${API_BASE_URL}${API_VERSION}/tests/${testId}/submit`, {
      method: "POST",
      body: JSON.stringify({}),
    })
  );
  if (error) throw error;
  const json = await response.json();
  if (!response.ok)
    throw new Error(extractErrorMessage(json, "Failed to submit test"));
  return json as TestSubmissionResponse;
}

// ===== SAT Stats =====

export type StatsImprovementTrend = "improving" | "declining" | "stable";

export interface StatsOverviewResponse {
  total_tests_taken: number;
  total_tests_completed: number;
  average_score: number;
  completion_rate: number; // percentage
  total_time_spent_hours: number;
  best_score: number;
  recent_score: number;
  improvement_trend: StatsImprovementTrend | string;
}

export type TrendsPeriod = "7d" | "30d" | "90d" | "1y";

export interface PerformanceTrendPoint {
  date: string; // ISO string
  accuracy_percentage: number;
  questions_answered: number;
  average_time_per_question: number;
}

export interface PerformanceTrendsResponse {
  period: TrendsPeriod | string;
  trends: PerformanceTrendPoint[];
  overall_improvement: number; // percentage delta
  consistency_score: number; // 0-100
}

export interface SubjectMasteryItem {
  subject: string; // "math" | "ebrw" etc.
  accuracy_percentage: number;
  questions_attempted: number;
  questions_correct: number;
  mastery_level: "beginner" | "intermediate" | "advanced" | string;
  confidence_score: number;
  areas_for_improvement: string[];
}

export interface SubjectMasteryResponse {
  subjects: SubjectMasteryItem[];
  strongest_subject: string | null;
  weakest_subject: string | null;
  overall_mastery_level: "beginner" | "intermediate" | "advanced" | string;
}

export interface PerformanceHistoryTestItem {
  test_id: string;
  test_date: string; // ISO
  final_score: number;
  subject_breakdown: Record<string, number>;
  improvement_from_previous: number | null;
  percentile_rank: number | null;
}

export interface PerformanceHistoryResponse {
  tests: PerformanceHistoryTestItem[];
  best_performance: PerformanceHistoryTestItem | null;
  most_recent: PerformanceHistoryTestItem | null;
  average_improvement: number | null;
}

export async function getStatsOverview() {
  const { data: response, error } = await tryCatch(
    fetchWithAuth(`${API_BASE_URL}${API_VERSION}/test-stats/overview`, {
      method: "GET",
    })
  );
  if (error) throw error;
  const json = await response.json();
  if (!response.ok)
    throw new Error(
      extractErrorMessage(json, "Failed to load SAT stats overview")
    );
  return json as StatsOverviewResponse;
}

export async function getPerformanceTrends(period: TrendsPeriod = "30d") {
  const searchParams = new URLSearchParams({ period });
  const { data: response, error } = await tryCatch(
    fetchWithAuth(
      `${API_BASE_URL}${API_VERSION}/test-stats/performance-trends?${searchParams.toString()}`,
      { method: "GET" }
    )
  );
  if (error) throw error;
  const json = await response.json();
  if (!response.ok)
    throw new Error(
      extractErrorMessage(json, "Failed to load performance trends")
    );
  return json as PerformanceTrendsResponse;
}

export async function getSubjectMastery() {
  const { data: response, error } = await tryCatch(
    fetchWithAuth(`${API_BASE_URL}${API_VERSION}/test-stats/subject-mastery`, {
      method: "GET",
    })
  );
  if (error) throw error;
  const json = await response.json();
  if (!response.ok)
    throw new Error(
      extractErrorMessage(json, "Failed to load subject mastery")
    );
  return json as SubjectMasteryResponse;
}

export async function getPerformanceHistory(limit = 10) {
  const safeLimit = Math.min(50, Math.max(1, limit));
  const searchParams = new URLSearchParams({ limit: String(safeLimit) });
  const { data: response, error } = await tryCatch(
    fetchWithAuth(
      `${API_BASE_URL}${API_VERSION}/test-stats/performance-history?${searchParams.toString()}`,
      { method: "GET" }
    )
  );
  if (error) throw error;
  const json = await response.json();
  if (!response.ok)
    throw new Error(
      extractErrorMessage(json, "Failed to load performance history")
    );
  return json as PerformanceHistoryResponse;
}
