export interface QuestionData {
    data: QuestionItem[];
    count: number;
}

export interface QuestionItem {
    content: QuestionContent;
    test_type: string;
    subject: string;
    category: string;
    difficulty: string;
    tags: QuestionTags;
    status: string;
    needs_cal: boolean;
    id: string;
    created_at: string; // ISO date string
    updated_at: string; // ISO date string
}

interface QuestionContent {
    visual_type: "mcq" | "paragraph_mcq";
    question_text: string;
    explanation: string;
    hint: string;
    options: string[];
    correct_answer: number[];
    paragraph?: string[]; // Only for paragraph_mcq
    line_references?: number[]; // Only for paragraph_mcq
}

interface QuestionTags {
    page_number: number | null; // integer, optional
    source_pdf: string | null; // string, optional
    pdf_hash: string | null; // string, optional
}

export interface SATAnalyticsFilters {
    search?: string; // string, optional
    skip?: number; // integer, minimum 0
    limit?: number; // integer, maximum 100
    test_type?: string | null;
    subject?: string | null;
    category?: string | null;
    difficulty?: string | null;
    status?: string | null;
    needs_cal?: boolean | null;
}


export type Question = QuestionItem
export type QuestionsResponse = QuestionData
export type QuestionResponse = QuestionItem