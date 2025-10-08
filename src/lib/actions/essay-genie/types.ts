// Essay Genie Module Types

export interface PIQRequest {
  university_id: string;
  program_id: string;
  word_limit: number;
}

export interface PIQCreateRequest {
  university_id: string;
  program_id: string;
  question: string;
  word_limit?: number;
  is_active: boolean;
}

export interface PIQRequestforUCQ {
  piq_id: string;
}

export interface UCQAnswersRequest {
  submission_id: string;
  answers: Array<{
    question_id: string;
    answer: string;
  }>;
}

export interface PIQObject {
  id: string;
  university_id?: string;
  program_id?: string;
  question: string;
  word_limit?: number;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  extra_data?: Record<string, any>;
  ucq_generated: boolean;
}

export interface UCQObject {
  id: string;
  question: string;
  answer?: string;
  is_answered: boolean;
  created_at: string;
  updated_at?: string;
}

export interface DraftObject {
  id: string;
  content: string;
  created_at: string;
  word_count: number;
}

export interface SubmissionStatus {
  piq_id: string;
  submission_id: string;
  question: string;
  word_limit?: number;
  status:
    | "not_started"
    | "ucqs_generated"
    | "in_progress"
    | "ready_for_draft"
    | "completed";
  generation_status?: "processing" | "complete" | "error";
  ucqs: UCQObject[];
  drafts: DraftObject[];
  stats: {
    total_ucqs: number;
    answered_ucqs: number;
    total_drafts: number;
  };
}

export interface DashboardGroup {
  university_id: string;
  university_name: string;
  program_id: string;
  program_name: string;
  piqs: SubmissionStatus[];
}

export interface DashboardOverview {
  university_id: string;
  university_name: string;
  program_id: string;
  program_name: string;
  total_piq_submissions: number;
  total_ucqs_generated: number;
  total_ucqs_answered: number;
}

export enum PIQSubmissionStatus {
  NOT_STARTED = "NOT_STARTED",
  PROCESSING = "PROCESSING",
  COMPLETE = "COMPLETE",
  ERROR = "ERROR",
}

export interface UserEducation {
  graduation_year?: number;
  act_score?: number;
  currently_studying: boolean;
  sat_score?: number;
  cgpa?: number;
}

export interface GeneratePIQResponse {
  university_name: string;
  program_name: string;
  piq_objects: PIQObject[];
}

export interface GenerateUCQResponse {
  submission_id: string;
  main_piq_question: string;
  word_limit?: number;
  ucqs: Array<{
    id: string;
    question: string;
    answer?: string;
  }>;
  piq_drafts: DraftObject[];
}

export interface SubmitAnswersResponse {
  message: string;
  drafts: string[];
}

export interface DeletePIQResponse {
  message: string;
  deleted_piq_id: string;
  deleted_counts: {
    submissions: number;
    ucqs: number;
    drafts: number;
  };
  piq_question: string;
}
