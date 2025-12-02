/**
 * Type definitions for Better Auth session data
 * These types provide type safety when working with auth session data,
 * especially for features like impersonation.
 */

/**
 * Extended session type that includes impersonation data from the admin plugin
 */
export interface ExtendedSession {
  id: string;
  expiresAt: Date;
  token: string;
  createdAt: Date;
  updatedAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  userId: string;
  /** User ID of the admin who initiated impersonation, if applicable */
  impersonatedBy: string | null;
}

/**
 * User data from better-auth session
 */
export interface SessionUser {
  id: string;
  email: string;
  emailVerified: boolean;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  image: string | null;
  firstName: string | null;
  lastName: string | null;
  dateOfBirth: string | null;
  parentEmail: string | null;
  state: string | null;
  isActive: boolean;
  currentGrade: number | null;
  phoneNumber: string | null;
  gender: string | null;
  about: string | null;
  preference: string | null;
  stripeSubscriptionStatus: string | null;
  role: string | null;
  banned: boolean | null;
  banReason: string | null;
  banExpires: Date | null;
}

/**
 * Full session response from authClient.getSession()
 */
export interface SessionResponse {
  session: ExtendedSession;
  user: SessionUser;
}

/**
 * Type guard to check if a session has impersonation data
 */
export function isImpersonatedSession(
  session: ExtendedSession | null | undefined
): session is ExtendedSession & { impersonatedBy: string } {
  return session !== null && session !== undefined && session.impersonatedBy !== null;
}

/**
 * Helper to safely get error message from unknown error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "An unexpected error occurred";
}

