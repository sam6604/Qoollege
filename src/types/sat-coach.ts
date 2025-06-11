
export interface SATQuestion {
    id: string;
    grade: string; // e.g., "Below 10th"
    difficulty: string; // you can extend if needed
    question_text: string;
    question_type: string; // e.g., "math", "reading", etc.
    options: string[]; // answer options
    correct_options: number[]; // array of indices (e.g., [1] means options[1] is correct)
    created_at: string; // ISO date string
    updated_at: string; // ISO date string
  }

export interface UserProgress {
    avg_time_per_question: number;
    current_streak: number;
    difficulty_breakdown: any[]; // TODO: Define a more specific type if the structure is known
    longest_streak: number;
    overall_accuracy: number;
    time_of_day_performance: any[]; // TODO: Define a more specific type if the structure is known
    total_attempted: number;
    total_correct: number;
    weekly_accuracy: number;
    weekly_attempted: number;
    weekly_correct: number;
  }