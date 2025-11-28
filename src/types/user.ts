import { user } from "@/db/schema";

// Infer the User type directly from the Drizzle schema
export type User = typeof user.$inferSelect;

// Extended user type with additional computed fields (for compatibility)
export type UserWithExtras = User & {
  recommendationsCount?: number;
  ollieConversationsCount?: number;
  essaySubmissionsCount?: number;
};

// Admin User interface for consistent typing across admin components
export interface UserForAdmin {
  id: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
  roles: string[];
  isActive: boolean;
  isAffiliate: boolean;
  createdAt: string;
  updatedAt: string;
  // Optional fields commonly used in admin components
  submittedAt?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  phoneNumber?: string | null;
  parentEmail?: string | null;
  currentGrade?: number | null;
  stripeSubscriptionStatus?: string | null;
  // Computed fields for admin dashboard
  recommendationsCount?: number;
  ollieConversationsCount?: number;
  essaySubmissionsCount?: number;
}

export interface metadataType  {
    surveys: {
      surveyId: string;
      mailSent: boolean;
      firstSurveySentAt: string | null;
    }[];
  };