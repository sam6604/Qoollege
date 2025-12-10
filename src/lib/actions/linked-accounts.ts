"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { sendEmail } from "@/lib/email";
import { LinkedAccountInvitationEmail } from "@/emails/linked-account-invitation";
import { LinkedAccountLoginInvitationEmail } from "@/emails/linked-account-login-invitation";
import { randomBytes } from "crypto";
import { env } from "@/env";

/**
 * Invite parent account during signup (no session required)
 * This is called after a student creates their account
 */
export async function inviteParentAccount({
  studentUserId,
  parentEmail,
}: {
  studentUserId: string;
  parentEmail: string;
}) {
  const result = await tryCatch(
    (async () => {
      // Get student's info from the database
      const student = await db.query.user.findFirst({
        where: eq(schema.user.id, studentUserId),
        columns: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      });

      if (!student) {
        throw new Error("Student not found");
      }

      // Check if the parent already exists
      const existingUser = await db.query.user.findFirst({
        where: eq(schema.user.email, parentEmail),
      });

      const studentName =
        student.firstName && student.lastName
          ? `${student.firstName} ${student.lastName}`
          : student.email;

      const baseUrl = env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";

      // If parent exists, grant access immediately
      if (existingUser) {
        // Check if access already exists
        const existingAccess = await db.query.linkedAccountAccess.findFirst({
          where: and(
            eq(schema.linkedAccountAccess.linkedUserId, existingUser.id),
            eq(schema.linkedAccountAccess.studentUserId, student.id)
          ),
        });

        if (existingAccess) {
          // Access already exists, skip
          return {
            success: true,
            message: "Parent already has access to student account",
          };
        }

        // Create access directly
        await db.insert(schema.linkedAccountAccess).values({
          id: crypto.randomUUID(),
          linkedUserId: existingUser.id,
          studentUserId: student.id,
          createdAt: new Date().toISOString(),
        });

        // Assign LINKED role if they don't have it
        const existingRole = await db.query.userRoles.findFirst({
          where: and(
            eq(schema.userRoles.userId, existingUser.id),
            eq(schema.userRoles.role, "LINKED")
          ),
        });

        if (!existingRole) {
          await db.insert(schema.userRoles).values({
            id: crypto.randomUUID(),
            userId: existingUser.id,
            role: "LINKED",
          });
        }

        // Generate secure token for invitation record
        const token = randomBytes(32).toString("hex");
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7);

        // Create invitation record with ACCEPTED status
        await db.insert(schema.linkedAccountInvitations).values({
          id: crypto.randomUUID(),
          inviterId: student.id,
          inviteeEmail: parentEmail,
          inviteeName: "Parent",
          token,
          status: "ACCEPTED",
          expiresAt: expiresAt.toISOString(),
          acceptedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });

        // Send login-based invitation email
        const loginLink = `${baseUrl}/sign-in?from=invitation&inviter=${encodeURIComponent(studentName)}`;

        await sendEmail({
          to: parentEmail,
          subject: `${studentName} invited you to view their college application progress`,
          template: LinkedAccountLoginInvitationEmail({
            inviterName: studentName,
            inviteeName: "Parent",
            loginLink,
          }),
        });

        return {
          success: true,
          message:
            "Access granted successfully. Parent will receive a login notification.",
        };
      }

      // For new users, create a pending invitation
      // Check if invitation already exists and is pending
      const existingInvitation =
        await db.query.linkedAccountInvitations.findFirst({
          where: and(
            eq(schema.linkedAccountInvitations.inviterId, student.id),
            eq(schema.linkedAccountInvitations.inviteeEmail, parentEmail),
            eq(schema.linkedAccountInvitations.status, "PENDING")
          ),
        });

      if (existingInvitation) {
        // Invitation already exists, skip
        return {
          success: true,
          message: "Invitation already sent to parent",
        };
      }

      // Generate secure token
      const token = randomBytes(32).toString("hex");

      // Set expiration to 7 days from now
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      // Create invitation
      await db.insert(schema.linkedAccountInvitations).values({
        id: crypto.randomUUID(),
        inviterId: student.id,
        inviteeEmail: parentEmail,
        inviteeName: "Parent",
        token,
        status: "PENDING",
        expiresAt: expiresAt.toISOString(),
        createdAt: new Date().toISOString(),
      });

      // Generate invitation link
      const invitationLink = `${baseUrl}/sign-up/invited?token=${token}`;

      // Send invitation email
      await sendEmail({
        to: parentEmail,
        subject: `${studentName} invited you to access their Qoollege account`,
        template: LinkedAccountInvitationEmail({
          inviterName: studentName,
          inviteeName: "Parent",
          invitationLink,
        }),
      });

      return {
        success: true,
        message: "Parent invitation sent successfully",
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

/**
 * Invite a linked account (parent/guardian) to access the student's data
 */
export async function inviteLinkedAccount({
  inviteeEmail,
  inviteeName,
}: {
  inviteeEmail: string;
  inviteeName: string;
}) {
  const result = await tryCatch(
    (async () => {
      // Get the current session
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // Get inviter's info
      const inviter = await db.query.user.findFirst({
        where: eq(schema.user.id, session.user.id),
        columns: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      });

      if (!inviter) {
        throw new Error("User not found");
      }

      // Check if the invitee already exists
      const existingUser = await db.query.user.findFirst({
        where: eq(schema.user.email, inviteeEmail),
      });

      const inviterName =
        inviter.firstName && inviter.lastName
          ? `${inviter.firstName} ${inviter.lastName}`
          : inviter.email;

      const baseUrl = env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";

      // If user exists, grant access immediately
      if (existingUser) {
        // Check if access already exists
        const existingAccess = await db.query.linkedAccountAccess.findFirst({
          where: and(
            eq(schema.linkedAccountAccess.linkedUserId, existingUser.id),
            eq(schema.linkedAccountAccess.studentUserId, inviter.id)
          ),
        });

        if (existingAccess) {
          throw new Error("This user already has access to your account");
        }

        // Create access directly
        await db.insert(schema.linkedAccountAccess).values({
          id: crypto.randomUUID(),
          linkedUserId: existingUser.id,
          studentUserId: inviter.id,
          createdAt: new Date().toISOString(),
        });

        // Assign LINKED role if they don't have it
        const existingRole = await db.query.userRoles.findFirst({
          where: and(
            eq(schema.userRoles.userId, existingUser.id),
            eq(schema.userRoles.role, "LINKED")
          ),
        });

        if (!existingRole) {
          await db.insert(schema.userRoles).values({
            id: crypto.randomUUID(),
            userId: existingUser.id,
            role: "LINKED",
          });
        }

        // Generate secure token for invitation record
        const token = randomBytes(32).toString("hex");
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7);

        // Create invitation record with ACCEPTED status
        const [invitation] = await db
          .insert(schema.linkedAccountInvitations)
          .values({
            id: crypto.randomUUID(),
            inviterId: inviter.id,
            inviteeEmail,
            inviteeName,
            token,
            status: "ACCEPTED",
            expiresAt: expiresAt.toISOString(),
            acceptedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          })
          .returning();

        // Send login-based invitation email
        const loginLink = `${baseUrl}/sign-in?from=invitation&inviter=${encodeURIComponent(inviterName)}`;

        await sendEmail({
          to: inviteeEmail,
          subject: `${inviterName} invited you to view their college application progress`,
          template: LinkedAccountLoginInvitationEmail({
            inviterName,
            inviteeName,
            loginLink,
          }),
        });

        return {
          success: true,
          data: invitation,
          message:
            "Access granted successfully. User will receive a login notification.",
        };
      }

      // For new users, follow the original signup flow
      // Check if invitation already exists and is pending
      const existingInvitation =
        await db.query.linkedAccountInvitations.findFirst({
          where: and(
            eq(schema.linkedAccountInvitations.inviterId, inviter.id),
            eq(schema.linkedAccountInvitations.inviteeEmail, inviteeEmail),
            eq(schema.linkedAccountInvitations.status, "PENDING")
          ),
        });

      if (existingInvitation) {
        throw new Error(
          "An invitation for this email is already pending. Please wait for them to accept or resend the invitation."
        );
      }

      // Generate secure token
      const token = randomBytes(32).toString("hex");

      // Set expiration to 7 days from now
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      // Create invitation
      const [invitation] = await db
        .insert(schema.linkedAccountInvitations)
        .values({
          id: crypto.randomUUID(),
          inviterId: inviter.id,
          inviteeEmail,
          inviteeName,
          token,
          status: "PENDING",
          expiresAt: expiresAt.toISOString(),
          createdAt: new Date().toISOString(),
        })
        .returning();

      // Generate invitation link
      const invitationLink = `${baseUrl}/sign-up/invited?token=${token}`;

      // Send invitation email
      await sendEmail({
        to: inviteeEmail,
        subject: `${inviterName} invited you to access their Qoollege account`,
        template: LinkedAccountInvitationEmail({
          inviterName,
          inviteeName,
          invitationLink,
        }),
      });

      return {
        success: true,
        data: invitation,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

/**
 * Validate an invitation token
 */
export async function validateInvitationToken(token: string) {
  const result = await tryCatch(
    (async () => {
      const invitation = await db.query.linkedAccountInvitations.findFirst({
        where: eq(schema.linkedAccountInvitations.token, token),
      });

      if (!invitation) {
        throw new Error("Invalid invitation token");
      }

      // Check if already accepted
      if (invitation.status === "ACCEPTED") {
        throw new Error("This invitation has already been accepted");
      }

      // Check if expired
      const now = new Date();
      const expiresAt = new Date(invitation.expiresAt);
      if (now > expiresAt) {
        // Update status to expired
        await db
          .update(schema.linkedAccountInvitations)
          .set({ status: "EXPIRED" })
          .where(eq(schema.linkedAccountInvitations.id, invitation.id));

        throw new Error("This invitation has expired");
      }

      // Get inviter info separately
      const inviter = await db.query.user.findFirst({
        where: eq(schema.user.id, invitation.inviterId),
        columns: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      });

      const inviterName =
        inviter?.firstName && inviter?.lastName
          ? `${inviter.firstName} ${inviter.lastName}`
          : inviter?.email || "Unknown";

      return {
        success: true,
        data: {
          inviterId: invitation.inviterId,
          inviterName,
          inviteeEmail: invitation.inviteeEmail,
          inviteeName: invitation.inviteeName,
        },
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

/**
 * Accept an invitation and link accounts
 */
export async function acceptInvitation({
  token,
  userId,
}: {
  token: string;
  userId: string;
}) {
  const result = await tryCatch(
    (async () => {
      // Validate the token
      const invitation = await db.query.linkedAccountInvitations.findFirst({
        where: eq(schema.linkedAccountInvitations.token, token),
      });

      if (!invitation) {
        throw new Error("Invalid invitation token");
      }

      if (invitation.status === "ACCEPTED") {
        throw new Error("This invitation has already been accepted");
      }

      // Check if expired
      const now = new Date();
      const expiresAt = new Date(invitation.expiresAt);
      if (now > expiresAt) {
        await db
          .update(schema.linkedAccountInvitations)
          .set({ status: "EXPIRED" })
          .where(eq(schema.linkedAccountInvitations.id, invitation.id));
        throw new Error("This invitation has expired");
      }

      // Create linked account access
      await db.insert(schema.linkedAccountAccess).values({
        id: crypto.randomUUID(),
        linkedUserId: userId,
        studentUserId: invitation.inviterId,
        createdAt: new Date().toISOString(),
      });

      // Add LINKED role to user
      await db.insert(schema.userRoles).values({
        id: crypto.randomUUID(),
        userId: userId,
        role: "LINKED",
      });

      // Update invitation status
      await db
        .update(schema.linkedAccountInvitations)
        .set({
          status: "ACCEPTED",
          acceptedAt: new Date().toISOString(),
        })
        .where(eq(schema.linkedAccountInvitations.id, invitation.id));

      return {
        success: true,
        data: { message: "Invitation accepted successfully" },
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

/**
 * Get linked accounts for the current user (as student)
 */
export async function getLinkedAccounts() {
  const result = await tryCatch(
    (async () => {
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // Get active linked accounts
      const linkedAccountsData = await db.query.linkedAccountAccess.findMany({
        where: eq(schema.linkedAccountAccess.studentUserId, session.user.id),
        orderBy: desc(schema.linkedAccountAccess.createdAt),
      });

      // Get user info for each linked account
      const linkedAccountsWithUsers = await Promise.all(
        linkedAccountsData.map(async (access) => {
          const linkedUser = await db.query.user.findFirst({
            where: eq(schema.user.id, access.linkedUserId),
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          });

          return {
            id: access.id,
            linkedUserId: access.linkedUserId,
            linkageType: access.linkageType,
            name:
              linkedUser?.firstName && linkedUser?.lastName
                ? `${linkedUser.firstName} ${linkedUser.lastName}`
                : linkedUser?.email || "Unknown User",
            email: linkedUser?.email || "",
            createdAt: access.createdAt,
          };
        })
      );

      // Get pending invitations
      const invitations = await db.query.linkedAccountInvitations.findMany({
        where: and(
          eq(schema.linkedAccountInvitations.inviterId, session.user.id),
          eq(schema.linkedAccountInvitations.status, "PENDING")
        ),
        orderBy: desc(schema.linkedAccountInvitations.createdAt),
      });

      return {
        success: true,
        data: {
          linkedAccounts: linkedAccountsWithUsers,
          invitations: invitations.map((inv) => ({
            id: inv.id,
            email: inv.inviteeEmail,
            name: inv.inviteeName,
            status: inv.status,
            createdAt: inv.createdAt,
            expiresAt: inv.expiresAt,
            token: inv.token,
          })),
        },
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

/**
 * Get accessible students for the current linked user
 */
export async function getAccessibleStudents() {
  const result = await tryCatch(
    (async () => {
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const accessibleStudentsData =
        await db.query.linkedAccountAccess.findMany({
          where: eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
          orderBy: desc(schema.linkedAccountAccess.createdAt),
        });

      // Get student info for each access
      const studentsWithInfo = await Promise.all(
        accessibleStudentsData.map(async (access) => {
          const student = await db.query.user.findFirst({
            where: eq(schema.user.id, access.studentUserId),
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              image: true,
            },
          });

          return {
            id: access.studentUserId,
            name:
              student?.firstName && student?.lastName
                ? `${student.firstName} ${student.lastName}`
                : student?.email || "Unknown Student",
            email: student?.email || "",
            image: student?.image || null,
          };
        })
      );

      return {
        success: true,
        data: studentsWithInfo,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }


  return result.data;
}

/**
 * Revoke linked account access
 */
export async function revokeLinkedAccess({
  linkedAccountId,
}: {
  linkedAccountId: string;
}) {
  const result = await tryCatch(
    (async () => {
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // Verify the access belongs to the current user (as student)
      const access = await db.query.linkedAccountAccess.findFirst({
        where: and(
          eq(schema.linkedAccountAccess.id, linkedAccountId),
          eq(schema.linkedAccountAccess.studentUserId, session.user.id)
        ),
      });

      if (!access) {
        throw new Error("Linked account access not found or unauthorized");
      }

      // Delete the access
      await db
        .delete(schema.linkedAccountAccess)
        .where(eq(schema.linkedAccountAccess.id, linkedAccountId));

      return {
        success: true,
        data: { message: "Access revoked successfully" },
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

/**
 * Resend an invitation
 */
export async function resendInvitation({
  invitationId,
}: {
  invitationId: string;
}) {
  const result = await tryCatch(
    (async () => {
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // Get the invitation
      const invitation = await db.query.linkedAccountInvitations.findFirst({
        where: and(
          eq(schema.linkedAccountInvitations.id, invitationId),
          eq(schema.linkedAccountInvitations.inviterId, session.user.id)
        ),
      });

      if (!invitation) {
        throw new Error("Invitation not found");
      }

      // Get inviter info separately
      const inviter = await db.query.user.findFirst({
        where: eq(schema.user.id, invitation.inviterId),
        columns: {
          firstName: true,
          lastName: true,
          email: true,
        },
      });

      // Generate new token and extend expiration
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      // Update invitation
      await db
        .update(schema.linkedAccountInvitations)
        .set({
          token,
          expiresAt: expiresAt.toISOString(),
          status: "PENDING",
        })
        .where(eq(schema.linkedAccountInvitations.id, invitationId));

      // Generate invitation link
      const baseUrl = env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";
      const invitationLink = `${baseUrl}/sign-up/invited?token=${token}`;

      // Send invitation email
      const inviterName =
        inviter?.firstName && inviter?.lastName
          ? `${inviter.firstName} ${inviter.lastName}`
          : inviter?.email || "Unknown";

      await sendEmail({
        to: invitation.inviteeEmail,
        subject: `Reminder: ${inviterName} invited you to access their Qoollege account`,
        template: LinkedAccountInvitationEmail({
          inviterName,
          inviteeName: invitation.inviteeName || "there",
          invitationLink,
        }),
      });

      return {
        success: true,
        data: { message: "Invitation resent successfully" },
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

/**
 * Verify if current user has access to a specific student's data
 */
export async function verifyStudentAccess(studentId: string) {
  const result = await tryCatch(
    (async () => {
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // If user is accessing their own data
      if (session.user.id === studentId) {
        return {
          success: true,
          data: { hasAccess: true, isOwnData: true },
        };
      }

      // Check if user has linked access
      const access = await db.query.linkedAccountAccess.findFirst({
        where: and(
          eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
          eq(schema.linkedAccountAccess.studentUserId, studentId)
        ),
      });

      return {
        success: true,
        data: { hasAccess: !!access, isOwnData: false },
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}
