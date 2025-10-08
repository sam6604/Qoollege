"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";

interface WorkExperienceData {
  id?: string;
  jobTitle: string;
  employer: string;
  jobDescription: string;
  currentlyWorking: boolean;
  yearsOfExperience: string;
}

export async function getWorkExperiences() {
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

      // Fetch work experiences for the user
      const workExperiences = await db
        .select()
        .from(schema.work)
        .where(eq(schema.work.ownerId, session.user.id));

      return {
        success: true,
        data: workExperiences.map((work) => ({
          id: work.id,
          job_title: work.jobTitle,
          employer: work.employer,
          job_description: work.jobDescription || "",
          currently_working: work.currentlyWorking,
          years_of_experience: work.yearsOfExperience || "",
        })),
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}

export async function createWorkExperience(
  data: Omit<WorkExperienceData, "id">
) {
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

      // Insert new work experience
      const newWork = await db
        .insert(schema.work)
        .values({
          id: randomUUID(),
          ownerId: session.user.id,
          jobTitle: data.jobTitle,
          employer: data.employer,
          jobDescription: data.jobDescription,
          currentlyWorking: data.currentlyWorking,
          yearsOfExperience: data.yearsOfExperience,
        })
        .returning();

      return {
        success: true,
        message: "Work experience added successfully",
        data: {
          id: newWork[0].id,
          job_title: newWork[0].jobTitle,
          employer: newWork[0].employer,
          job_description: newWork[0].jobDescription || "",
          currently_working: newWork[0].currentlyWorking,
          years_of_experience: newWork[0].yearsOfExperience || "",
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

export async function updateWorkExperience(data: WorkExperienceData) {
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
        throw new Error("Work experience ID is required for update");
      }

      // Update work experience
      const updatedWork = await db
        .update(schema.work)
        .set({
          jobTitle: data.jobTitle,
          employer: data.employer,
          jobDescription: data.jobDescription,
          currentlyWorking: data.currentlyWorking,
          yearsOfExperience: data.yearsOfExperience,
        })
        .where(eq(schema.work.id, data.id))
        .returning();

      if (updatedWork.length === 0) {
        throw new Error("Work experience not found or not owned by user");
      }

      return {
        success: true,
        message: "Work experience updated successfully",
        data: {
          id: updatedWork[0].id,
          job_title: updatedWork[0].jobTitle,
          employer: updatedWork[0].employer,
          job_description: updatedWork[0].jobDescription || "",
          currently_working: updatedWork[0].currentlyWorking,
          years_of_experience: updatedWork[0].yearsOfExperience || "",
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

export async function deleteWorkExperience(workId: string) {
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

      // Delete work experience (only if owned by user)
      const deletedWork = await db
        .delete(schema.work)
        .where(eq(schema.work.id, workId))
        .returning();

      if (deletedWork.length === 0) {
        throw new Error("Work experience not found or not owned by user");
      }

      return { success: true, message: "Work experience deleted successfully" };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Revalidate the settings page to show updated data
  revalidatePath("/settings");

  return result.data;
}
