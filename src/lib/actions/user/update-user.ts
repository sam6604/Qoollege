"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";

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
