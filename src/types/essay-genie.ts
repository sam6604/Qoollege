export interface University {
    id: string;
    name: string;
    state: string;
    contact_phone: string;
    contact_email: string;
    created_at: string;
    updated_at: string | null;
    status: string;
    university_group: string | null;
    created_by: string | null;
    assigned_to: string | null;
    approved_by: string | null;
}

export interface ApiResponse {
    count: number;
    total_count: number;
    total_pages: number;
    results: University[];
}

export interface TransformedUniversity {
    id: string;
    name: string;
    state: string;
    contact: {
        phone: string;
        email: string;
    };
    created_at: string;
    updated_at: string | null;
    status: string;
    university_group: string | null;
    created_by: string | null;
    assigned_to: string | null;
    // AI Data Completion fields (stored in extra_data)
    ai_completion_status?: 'pending' | 'complete';
    ai_last_processed?: string | null;
    has_ai_exceptions?: boolean;
}

export interface TransformedUniversityWithRecommendations {
    id: string;
    name: string,
    state: string;
}

export interface essayPiq {
    id: number;
    universityId: string | null;
    programId: string | null;
    question: string;
    wordLimit: number;
    ucq_generated: boolean;
    universityName?: string | null;
    programName?: string | null;
}

export interface Ucqs {
    id: string;
    question: string;
    answer: string
}

export interface PiqDrafts {
    id: string;
    content: string;
}

export interface PiqDetails {
    submission_id: string;
    main_piq_question: string;
    word_limit?: number;
    ucqs: Ucqs[];
    piq_drafts: PiqDrafts[]
}


export interface UniversityProgramStats {
    university_id: string;
    university_name: string;
    program_id: string;
    program_name: string;
    total_piq_submissions: number;
    total_ucqs_generated: number;
    total_ucqs_answered: number;
  }
