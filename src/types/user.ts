export interface User {
  email?: string;
  is_active?: boolean;
  first_name?: string;
  last_name?: string;
  google_id?: string | null;
  id?: string;
  parent_email?: string | null;
  about?: string;
  date_of_birth?: string; // Consider using Date if you plan to parse it
  phone_number?: string;
  gender?: "male" | "female" | "other"; // Assuming a fixed set of gender values
  state?: string; // If "state" has predefined values, consider using an enum
  current_grade?: number | null;
  submitted_at?: string; // Account submission timestamp
  recommendations_count?: number;
  ollie_conversations_count?: number;
  essay_submissions_count?: number;
}
