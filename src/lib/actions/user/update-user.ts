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

      // Fetch current user data before update to check for gender change and parent email
      const currentUser = await db.query.user.findFirst({
        where: eq(schema.user.id, session.user.id),
        columns: {
          id: true,
          parentEmail: true,
          email: true,
          gender: true,
          stripeSubscriptionStatus: true,
          preference: true,
        },
      });

      if (!currentUser) {
        throw new Error("User not found");
      }

      // Adding gender validation
      if (data.gender) {
        const VALID_GENDERS = ["male", "female", "other"] as const;
        if (!VALID_GENDERS.includes(data.gender.toLowerCase() as any)) {
          throw new Error(`Invalid gender parameter: ${data.gender}`);
        }
      }

      // check if gender is changing
      const isGenderChanging = 
      data.gender !== undefined && 
      data.gender !== currentUser.gender;

      // Check if gender is changing and conditions are met
      let popupFlag: { popup: string } | undefined = undefined;
      if (
        isGenderChanging &&
        currentUser.stripeSubscriptionStatus === "active"
      ) {
        // Parse preferences to check if athletics.collegiate has items
        if (currentUser.preference) {
          try {
            const parsed = JSON.parse(currentUser.preference);
            const collegiateSports = parsed?.athletics?.collegiate;
            if (Array.isArray(collegiateSports) && collegiateSports.length > 0) {
              popupFlag = { popup: "gender_reset" };
            }
          } catch (error) {
            // If preference parsing fails, ignore
          }
        }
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

      // If gender is changing, reset athletics to only include sports matching new gender
      if (isGenderChanging && currentUser.preference && data.gender?.toLowerCase()) {
        try {
          const parsed = JSON.parse(currentUser.preference);
          // const newGenderCapitalized = data.gender.charAt(0).toUpperCase() + data.gender.slice(1);
          
          // Filter athletics.collegiate to only include sports matching new gender
          if (parsed?.athletics?.collegiate && Array.isArray(parsed.athletics.collegiate)) {
            parsed.athletics.collegiate = parsed.athletics.collegiate.filter(
              (sport: { gender?: string }) => 
              sport.gender?.toLowerCase() === data.gender?.toLowerCase()
              
            );
          }
          
          // Update preference with filtered athletics
          updateData.preference = JSON.stringify(parsed);
        } catch (error) {
          // If preference parsing fails, ignore and continue with other updates
        }
      }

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
            const errorMessage = "error" in invitationResult ? invitationResult.error : "Unknown error";
            console.error(
              `Failed to send parent invitation: ${errorMessage}`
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
        ...(popupFlag && {popupFlag}),
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Revalidate the settings page and preferences page to show updated data
  revalidatePath("/settings");
  revalidatePath("/preferences");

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
