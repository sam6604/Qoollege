"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { sendEmail } from "@/lib/email";
import { WelcomeEmail } from "@/emails/welcome";
import { randomUUID } from "crypto";
import { inviteParentAccount } from "@/lib/actions/linked-accounts";

/**
 * Handle post-signup actions: assign STUDENT role, send welcome email, and invite parent
 * Should be called after user creation (email/password or OAuth)
 */
export async function handlePostSignup({
  userId,
  email,
  firstName,
  name,
  parentEmail,
}: {
  userId: string;
  email: string;
  firstName?: string;
  name?: string;
  parentEmail?: string;
}) {
  try {
    // Check if this email has a pending linked account invitation
    const pendingInvitation = await db.query.linkedAccountInvitations.findFirst(
      {
        where: and(
          eq(schema.linkedAccountInvitations.inviteeEmail, email),
          eq(schema.linkedAccountInvitations.status, "PENDING")
        ),
      }
    );

    // Skip welcome email and STUDENT role for invited signups
    // The acceptInvitation function will handle LINKED role assignment
    if (pendingInvitation) {
      console.log(`Skipping post-signup for invited user: ${email}`);
      return { success: true, invited: true };
    }

    // Check if user already has a role (to avoid duplicates)
    const existingRole = await db.query.userRoles.findFirst({
      where: eq(schema.userRoles.userId, userId),
    });

    if (!existingRole) {
      // Assign STUDENT role for regular signups
      const roleId = randomUUID();
      await db.insert(schema.userRoles).values({
        id: roleId,
        userId: userId,
        role: "STUDENT",
      });

      console.log(`Assigned STUDENT role to user: ${email}`);
    } else {
      console.log(`User ${email} already has role: ${existingRole.role}`);
    }

    // Send welcome email
    try {
      const userFirstname =
        firstName || name?.split(" ")[0] || email.split("@")[0];

      await sendEmail({
        to: email,
        subject: "Welcome to Qoollege - Your College Journey Starts Here!",
        template: WelcomeEmail({
          userFirstname,
        }),
      });

      console.log(`Sent welcome email to: ${email}`);
    } catch (emailError) {
      // Log error but don't fail the signup
      console.error("Failed to send welcome email:", emailError);
    }

    // Send parent invitation if parent email is provided
    if (parentEmail && parentEmail.trim()) {
      try {
        const result = await inviteParentAccount({
          studentUserId: userId,
          parentEmail: parentEmail.trim(),
        });

        if (result.success) {
          console.log(`Parent invitation sent to: ${parentEmail}`);
        } else {
          const errorMessage = "error" in result ? result.error : "Unknown error";
          console.error(
            `Failed to send parent invitation: ${errorMessage}`
          );
        }
      } catch (parentInviteError) {
        // Log error but don't fail the signup
        console.error("Failed to invite parent:", parentInviteError);
      }
    }

    return { success: true, invited: false };
  } catch (error) {
    console.error("Error in handlePostSignup:", error);
    // Don't throw - we don't want to break the signup flow
    return { success: false, error: String(error) };
  }
}
