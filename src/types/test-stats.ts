export type StatsImprovementTrend = "improving" | "declining" | "stable";

export interface StatsOverviewResponse {
  total_tests_taken: number;
  total_tests_completed: number;
  average_score: number;
  completion_rate: number; // percentage
  total_time_spent_hours: number;
  best_score: number | null;
  recent_score: number | null;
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

export interface AllStatsData {
  overview: StatsOverviewResponse;
  trends: PerformanceTrendsResponse;
  mastery: SubjectMasteryResponse;
  history: PerformanceHistoryResponse;
}
