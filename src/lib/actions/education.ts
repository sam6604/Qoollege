"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { env } from "@/env";
import { Client } from "@upstash/qstash";
import { RECOMMENDATION_ENGINE_URL } from "@/constants/recommendation";

interface UpdateEducationData {
  currentGrade?: number;
}

interface EducationRecord {
  id?: string;
  highschoolId: string;
  graduationYear?: number;
  cgpa?: number;
  currentlyStudying: boolean;
  act?: number;
  sat?: number;
}

export async function getEducations() {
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

      // Fetch education records for the user with highschool details
      const educations = await db
        .select({
          id: schema.education.id,
          graduationYear: schema.education.graduationYear,
          cgpa: schema.education.cgpa,
          sat: schema.education.sat,
          act: schema.education.act,
          currentlyStudying: schema.education.currentlyStudying,
          highschool: {
            id: schema.highschool.id,
            name: schema.highschool.name,
            city: schema.highschool.city,
            state: schema.highschool.state,
            website: schema.highschool.website,
            type: schema.highschool.type,
          },
        })
        .from(schema.education)
        .leftJoin(
          schema.highschool,
          eq(schema.education.highschoolId, schema.highschool.id)
        )
        .where(eq(schema.education.ownerId, session.user.id));

      return {
        success: true,
        data: educations.map((edu) => ({
          id: edu.id,
          school: {
            id: edu.highschool?.id || null,
            name: edu.highschool?.name || "Unknown School",
          },
          graduationYear: String(edu.graduationYear || ""),
          gpa: edu.cgpa !== null ? Number(edu.cgpa) : null,
          currentlyStudying: edu.currentlyStudying || false,
          act: edu.act !== null ? Number(edu.act) : null,
          sat: edu.sat !== null ? Number(edu.sat) : null,
        })),
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

export async function getHighschools() {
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

      // Fetch all highschools
      const highschools = await db.select().from(schema.highschool);

      return {
        success: true,
        data: highschools,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

export async function createEducation(data: Omit<EducationRecord, "id">) {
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

      // Insert new education record
      const newEducation = await db
        .insert(schema.education)
        .values({
          id: randomUUID(),
          ownerId: session.user.id,
          highschoolId: data.highschoolId,
          graduationYear: data.graduationYear,
          cgpa: data.cgpa,
          currentlyStudying: data.currentlyStudying,
          act: data.act,
          sat: data.sat,
        })
        .returning();

      return {
        success: true,
        message: "Education record added successfully",
        data: {
          id: newEducation[0].id,
        },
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

export async function updateEducation(data: EducationRecord) {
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

      if (!data.id) {
        throw new Error("Education ID is required for update");
      }

      // Update education record
      const updatedEducation = await db
        .update(schema.education)
        .set({
          highschoolId: data.highschoolId,
          graduationYear: data.graduationYear,
          cgpa: data.cgpa,
          currentlyStudying: data.currentlyStudying,
          act: data.act,
          sat: data.sat,
        })
        .where(eq(schema.education.id, data.id))
        .returning();

      if (updatedEducation.length === 0) {
        throw new Error("Education record not found or not owned by user");
      }

      return {
        success: true,
        message: "Education record updated successfully",
        userId: session.user.id,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Trigger recommendation generation using QStash
  // QStash handles retries and async processing
  if (result.data?.userId) {
    try {
      const qstashClient = new Client({
        token: env.QSTASH_TOKEN,
      });

      // Publish message to QStash - it will call our API endpoint
      const res = await qstashClient.publishJSON({
        url: RECOMMENDATION_ENGINE_URL,
        body: {
          userId: result.data.userId,
        },
        // Optional: Configure retries
        retries: 3,
      });
      console.log(res);

      console.log(
        "Recommendation generation queued successfully for user:",
        result.data.userId
      );
    } catch (error) {
      console.error("Failed to queue recommendation generation:", error);
      // Don't throw - education update already succeeded
      // The user can manually trigger recommendations later
    }
  }

  // Revalidate the settings page to show updated data
  revalidatePath("/settings");

  return result.data;
}

export async function deleteEducation(educationId: string) {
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

      // Delete education record (only if owned by user)
      const deletedEducation = await db
        .delete(schema.education)
        .where(eq(schema.education.id, educationId))
        .returning();

      if (deletedEducation.length === 0) {
        throw new Error("Education record not found or not owned by user");
      }

      return {
        success: true,
        message: "Education record deleted successfully",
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

export async function createHighschool(schoolName: string) {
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

      // Create new highschool
      const newSchool = await db
        .insert(schema.highschool)
        .values({
          id: randomUUID(),
          name: schoolName,
        })
        .returning();

      return {
        success: true,
        message: "School created successfully",
        data: {
          id: newSchool[0].id,
          name: newSchool[0].name,
          city: newSchool[0].city,
          state: newSchool[0].state,
          website: newSchool[0].website,
          type: newSchool[0].type,
        },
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

export async function updateEducationInfo(data: UpdateEducationData) {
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

      if (data.currentGrade !== undefined)
        updateData.currentGrade = data.currentGrade;

      // Add updatedAt timestamp
      updateData.updatedAt = new Date().toISOString();

      // Update the user's education information in the database
      await db
        .update(schema.user)
        .set(updateData)
        .where(eq(schema.user.id, session.user.id));

      return {
        success: true,
        message: "Education information updated successfully",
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

// Additional server actions for education-related operations can be added here
// For example: addEducationRecord, deleteEducationRecord, etc.
