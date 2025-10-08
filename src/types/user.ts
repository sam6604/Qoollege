import { user } from "@/db/schema";

// Infer the User type directly from the Drizzle schema
export type User = typeof user.$inferSelect;

// Extended user type with additional computed fields (for compatibility)
export type UserWithExtras = User & {
  recommendationsCount?: number;
  ollieConversationsCount?: number;
  essaySubmissionsCount?: number;
};
