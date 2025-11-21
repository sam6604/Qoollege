export type TestType = "sat" | "act" | "psat";
export type Subject = "ebrw" | "math";
export type VisualType = "mcq" | "paragraph_mcq";
export type TestVisibility = "PUBLIC" | "PRIVATE";
export type UserTestStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "expired";
export type Difficulty = "easy" | "medium" | "hard";

export interface TestCreateRequest {
  test_type?: TestType;
  subjects?: Subject[] | null;
  isPracticeMode?: boolean;
}

export type RevealType = "hint" | "explanation" | "answer";

export interface TestPublic {
  id: string;
  created_by: string;
  test_type: TestType;
  visibility: TestVisibility;
  subjects: Subject[];
  number_of_questions: number;
  total_duration: number;
  created_at: string;
  updated_at: string;
}

export interface TestProgressInfo {
  test_id: string;
  answered_questions: number;
  current_status: UserTestStatus;
  progress_percentage: number;
  started_at: string | null;
  subject_progress: {
    subject: Subject;
    answered_questions: number;
    total_questions: number;
    progress_percentage: number;
  }[];
  subjects: Subject[];
  test_type: TestType;
  time_remaining_seconds: number;
  total_duration: number;
  total_questions: number;
}

export interface SubjectScore {
  subject: Subject | string;
  correct: number;
  total: number;
  percentage: number;
}

export interface TestResultsSummary {
  final_score: number;
  questions_correct: number;
  questions_incorrect: number;
  // Legacy shape
  subject_scores?: Record<string, SubjectScore>;
  // New shape
  subject_breakdown?: Record<string, SubjectBreakdown>;
  percentile?: number;
  // Legacy timestamp
  evaluation_timestamp?: string;
  // New timestamp
  finished_at?: string;
  // New duration field
  duration_seconds?: number;
}

export interface TestSessionResponse {
  test_info: TestProgressInfo;
  questions_by_subject: Record<string, string[]>;
  answered_question_ids: string[];
  answered_questions_data?: Record<
    string,
    { ans: number[]; timestamp: string }
  >;
  results?: TestResultsSummary | null;
}

// Updated to support both legacy and new API content shapes
export interface MCQContent {
  // Legacy discriminator
  qType?: "mcq";
  // New discriminator
  visual_type?: "mcq";
  // Legacy field
  question?: string;
  // New field
  question_text?: string;
  // New optional fields from API
  hint?: string | null;
  explanation?: string | null;
  // Options remain the same
  options: string[];
  // Legacy correct answer field
  correctAns?: number[];
  // New correct answer field
  correct_answer?: number[] | null;
}

export interface ParagraphMCQContent {
  // Legacy discriminator
  qType?: "paragraph_mcq";
  // New discriminator
  visual_type?: "paragraph_mcq";
  // Paragraph/passage text (new + legacy)
  paragraph: string;
  // Legacy field
  question?: string;
  // New field
  question_text?: string;
  // New optional fields from API
  hint?: string | null;
  explanation?: string | null;
  // Options remain the same
  options: string[];
  // Legacy correct answer field
  correctAns?: number[];
  // New correct answer field
  correct_answer?: number[] | null;
}

export type QuestionContent = MCQContent | ParagraphMCQContent;

export interface UserResponse {
  // Accept both legacy and new qType values
  qType: VisualType;
  ans: number[];
  timestamp: string;
}

export interface QuestionWithResponse {
  question_id: string;
  question_number: number;
  total_questions: number;
  content: QuestionContent;
  // Accept both legacy and new visual types
  visual_type: VisualType;
  subject: Subject | string;
  difficulty: Difficulty | null;
  user_response?: UserResponse | null;
  is_correct?: boolean | null;
  // Some payloads put correct answers at this level; others nest in content
  correct_answer?: any;
  time_spent?: number | null;
}

export interface SingleQuestionResponse {
  question_data: QuestionWithResponse;
  test_status: string;
  can_modify_response: boolean;
}

export interface SaveResponseResponse {
  success: boolean;
  message: string;
  response_id?: string;
}

export interface SubjectBreakdown {
  total: number;
  correct: number;
  // Optional to support payloads that omit explicit incorrect count
  incorrect?: number;
  percentage: number;
}

export interface TestEvaluationSummary {
  total_questions: number;
  questions_answered: number;
  questions_correct: number;
  questions_incorrect: number;
  questions_unanswered: number;
  score_percentage: number;
  subject_breakdown: Record<string, SubjectBreakdown>;
  evaluation_completed_at: string;
}

export interface TestSubmissionResponse {
  success: boolean;
  message: string;
  test_id: string;
  final_score: number;
  evaluation_summary: TestEvaluationSummary;
  submitted_at: string;
  duration_seconds: number;
}

export interface TestsWithUserDataPublic {
  data: TestWithUserData[];
  count: number;
}

export interface UserTestData {
  status: UserTestStatus;
  started_at?: string;
  completed_at?: string;
  final_score?: number;
  time_spent?: number;
  questions_answered?: number;
  questions_correct?: number;
}

export interface TestWithUserData {
  id: string;
  created_by: string;
  test_type: TestType;
  visibility: TestVisibility;
  subjects: Subject[];
  total_questions: number;
  answered_questions: number;
  total_duration: number;
  created_at: string;
  updated_at: string;
  user_status: UserTestStatus;
  started_at: string;
  is_practice_mode?: boolean; // Indicates if this is a practice test
  practice_status?: "not_started" | "in_progress" | "completed"; // Practice-specific status
}

// ===== Practice Mode Types (Auto-inferred from Drizzle) =====

import type * as schema from "@/db/schema";

// Drizzle automatically infers types from schema
export type PracticeQuestionDetail = typeof schema.practiceQuestionDetails.$inferSelect;
export type PracticeSession = typeof schema.practiceSessions.$inferSelect;

export type NewPracticeQuestionDetail = typeof schema.practiceQuestionDetails.$inferInsert;
export type NewPracticeSession = typeof schema.practiceSessions.$inferInsert;

// Server action response types will be inferred after actions are created
// Uncomment these after implementing the server actions:
/*
import type { getNextPracticeQuestion } from "@/lib/actions/test-prep/get-next-practice-question";
import type { submitPracticeAnswer } from "@/lib/actions/test-prep/submit-practice-answer";
import type { revealPracticeContent } from "@/lib/actions/test-prep/reveal-practice-content";
import type { getPracticeReview } from "@/lib/actions/test-prep/get-practice-review";

export type PracticeQuestionResponse = Awaited<ReturnType<typeof getNextPracticeQuestion>>;
export type PracticeSubmitResponse = Awaited<ReturnType<typeof submitPracticeAnswer>>;
export type PracticeRevealResponse = Awaited<ReturnType<typeof revealPracticeContent>>;
export type PracticeReviewData = Awaited<ReturnType<typeof getPracticeReview>>;
*/
