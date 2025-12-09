"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import { userRoles } from "@/db/schema";
import { inviteParentAccount } from "@/lib/actions/linked-accounts";


interface UpdateUserData {
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  date_of_birth?: string;
  gender?: "male" | "female" | "other";
  about?: string;
  parent_email?: string;
  current_grade?: number;
  state?: string;
}

export async function updateUserInfo(data: UpdateUserData) {
  const result = await tryCatch(
    (async () => {
      // Get the current session using Better Auth
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      // Check if user is authenticated
      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // Get current user data to check if parent email is new or changed
      const currentUser = await db.query.user.findFirst({
        where: eq(schema.user.id, session.user.id),
        columns: {
          id: true,
          parentEmail: true,
          email: true,
        },
      });

      if (!currentUser) {
        throw new Error("User not found");
      }

      // Prepare update data, filtering out undefined values
      const updateData: Record<string, any> = {};

      if (data.first_name !== undefined) updateData.firstName = data.first_name;
      if (data.last_name !== undefined) updateData.lastName = data.last_name;
      if (data.phone_number !== undefined)
        updateData.phoneNumber = data.phone_number || null;
      if (data.date_of_birth !== undefined)
        updateData.dateOfBirth = data.date_of_birth;
      if (data.gender !== undefined) updateData.gender = data.gender;
      if (data.about !== undefined) updateData.about = data.about;
      if (data.parent_email !== undefined)
        updateData.parentEmail = data.parent_email || null;
      if (data.current_grade !== undefined)
        updateData.currentGrade = data.current_grade;
      if (data.state !== undefined) updateData.state = data.state;

      // Add updatedAt timestamp
      updateData.updatedAt = new Date().toISOString();

      // Update the user in the database
      await db
        .update(schema.user)
        .set(updateData)
        .where(eq(schema.user.id, session.user.id));

      // Check if parent email is new or changed and send invitation
      const newParentEmail = data.parent_email?.trim();
      const oldParentEmail = currentUser.parentEmail?.trim();

      if (
        newParentEmail &&
        newParentEmail !== "" &&
        newParentEmail !== oldParentEmail
      ) {
        // Parent email is new or changed, send invitation
        try {
          const invitationResult = await inviteParentAccount({
            studentUserId: currentUser.id,
            parentEmail: newParentEmail,
          });

          if (invitationResult.success) {
            console.log(`Parent invitation sent to: ${newParentEmail}`);
          } else {
            console.error(
              `Failed to send parent invitation: ${invitationResult.error}`
            );
          }
        } catch (parentInviteError) {
          // Log error but don't fail the update
          console.error("Failed to invite parent:", parentInviteError);
        }
      }

      return {
        success: true,
        message: "User information updated successfully",
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Revalidate the settings page to show updated data
  revalidatePath("/settings");

  return result.data;
}

export async function updateUserSubscriptionStatus(status: string, userId: string) {
  const ALLOWED_SUBSCRIPTION_STATUSES = ['active', 'canceled', 'inactive'] as const;
type SubscriptionStatus = typeof ALLOWED_SUBSCRIPTION_STATUSES[number];

if (!ALLOWED_SUBSCRIPTION_STATUSES.includes(status as SubscriptionStatus)) {
  throw new Error("Invalid subscription status provided");
}
  const result = await tryCatch(
    (async () => {
      const headersList = await headers();
      const session = await auth.api.getSession({ headers: headersList });
      if (!session?.user?.id) {
        throw new Error("Unauthorized - Please sign in again");
      }

      const userRoles = await db.select().from(schema.userRoles).where(eq(schema.userRoles.userId, session?.user?.id));

      const isAuthorized = userRoles?.some(
        (role) => role.role === "STAFF" || role.role === "SUPERUSER"
      );
      
      if (!isAuthorized) {
        throw new Error(
          "Unauthorized — Only STAFF or SUPERUSER roles can update the subscription status."
        );
      }

      const updateData: Record<string, any> = { stripeSubscriptionStatus: status, updatedAt: new Date().toISOString() };

      const updatedRows = await db
        .update(schema.user)
        .set(updateData)
        .where(eq(schema.user.id, userId));
        
      if (updatedRows.rowCount === 0) {
        throw new Error("No rows updated - invalid user ID?");
      }

        // Optional: Revalidate user settings or dashboard pages
        revalidatePath("/admin/user-management");

      return {
        success: true,
        stripeSubscriptionStatus: status,
      };
    })()
  );

  if (result.error) {
    return { success: false, data: { error: result.error.message } };
  }

  return result.data;
}
