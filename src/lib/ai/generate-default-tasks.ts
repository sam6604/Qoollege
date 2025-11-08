"use server";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { env } from "@/env";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";

const google = createGoogleGenerativeAI({
  apiKey: env.GEMINI_API_KEY,
});

const model = google("gemini-2.0-flash-exp");

// Schema for generated tasks
const GeneratedTaskSchema = z.object({
  tasks: z.array(
    z.object({
      title: z
        .string()
        .min(1)
        .max(255)
        .describe("Clear, actionable task title"),
      description: z
        .string()
        .min(10)
        .describe("Detailed description explaining why this task is important for this student"),
      taskTypeName: z
        .string()
        .describe("The exact name of the task type from the provided list"),
      reasoning: z
        .string()
        .describe("Brief explanation of why this task is relevant to the student's profile"),
    })
  ).min(5).max(12).describe("List of personalized tasks for the student"),
});

interface UserProfile {
  grade: number;
  firstName?: string;
  lastName?: string;
  about?: string;
  interests: string[];
  education?: {
    gpa?: number;
    sat?: number;
    act?: number;
    graduationYear?: number;
  };
  preferences?: {
    majors?: string[];
    states?: string[];
    campusSetting?: string;
    schoolSize?: string;
    schoolType?: string;
    athletics?: any[];
  };
}

interface TaskTypeOption {
  name: string;
  categoryName: string;
  description: string;
}

/**
 * Generate personalized default tasks using AI based on user profile
 */
export async function generatePersonalizedTasks(
  userId: string
): Promise<{ tasks: Array<{ title: string; description: string; taskTypeName: string; reasoning: string }>; error?: string }> {
  try {
    // 1. Fetch user profile data
    const userProfile = await fetchUserProfile(userId);

    if (!userProfile) {
      return {
        tasks: [],
        error: "User profile not found",
      };
    }

    // 2. Fetch available task types
    const taskTypes = await fetchTaskTypes();

    if (taskTypes.length === 0) {
      return {
        tasks: [],
        error: "No task types available. Please ensure task categories and types are seeded in the database.",
      };
    }

    // 3. Build prompt context
    const prompt = buildPrompt(userProfile, taskTypes);

    // 4. Generate tasks using AI
    const result = await generateObject({
      model: model,
      schema: GeneratedTaskSchema,
      prompt: prompt,
      temperature: 0.7, // Some creativity but still focused
    });

    return { tasks: result.object.tasks };
  } catch (error) {
    console.error("Error generating personalized tasks:", error);
    return {
      tasks: [],
      error: error instanceof Error ? error.message : "Failed to generate tasks",
    };
  }
}

/**
 * Fetch user profile data from database
 */
async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  try {
    // Fetch user basic info
    const userData = await db
      .select({
        firstName: schema.user.firstName,
        lastName: schema.user.lastName,
        about: schema.user.about,
        currentGrade: schema.user.currentGrade,
        preference: schema.user.preference,
      })
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1);

    if (!userData || userData.length === 0) {
      return null;
    }

    const user = userData[0];

    // Fetch user interests
    const interestsData = await db
      .select({ name: schema.interest.name })
      .from(schema.userInterest)
      .innerJoin(
        schema.interest,
        eq(schema.userInterest.interestId, schema.interest.id)
      )
      .where(eq(schema.userInterest.userId, userId));

    const interests = interestsData.map((i) => i.name || "").filter(Boolean);

    // Fetch education data
    const educationData = await db
      .select({
        gpa: schema.education.cgpa,
        sat: schema.education.sat,
        act: schema.education.act,
        graduationYear: schema.education.graduationYear,
      })
      .from(schema.education)
      .where(eq(schema.education.ownerId, userId))
      .limit(1);

    const education = educationData.length > 0 
      ? {
          gpa: educationData[0].gpa ?? undefined,
          sat: educationData[0].sat ?? undefined,
          act: educationData[0].act ?? undefined,
          graduationYear: educationData[0].graduationYear ?? undefined,
        }
      : undefined;

    // Parse preferences if available
    let preferences: UserProfile["preferences"] = undefined;
    if (user.preference) {
      try {
        const parsed = JSON.parse(user.preference);
        preferences = {
          majors: parsed.academics?.major || [],
          states: parsed.geography?.state || [],
          campusSetting: parsed.geography?.campusSetting,
          schoolSize: parsed.geography?.schoolSize,
          schoolType: parsed.geography?.schoolType,
          athletics: parsed.athletics?.collegiate || [],
        };
      } catch (e) {
        console.warn("Failed to parse user preferences:", e);
      }
    }

    return {
      grade: user.currentGrade || 9,
      firstName: user.firstName || undefined,
      lastName: user.lastName || undefined,
      about: user.about || undefined,
      interests,
      education,
      preferences,
    };
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return null;
  }
}

/**
 * Fetch available task types from database
 */
async function fetchTaskTypes(): Promise<TaskTypeOption[]> {
  try {
    const taskTypesData = await db
      .select({
        taskTypeName: schema.taskTypes.name,
        taskTypeDescription: schema.taskTypes.description,
        categoryName: schema.taskCategories.name,
      })
      .from(schema.taskTypes)
      .innerJoin(
        schema.taskCategories,
        eq(schema.taskTypes.categoryId, schema.taskCategories.id)
      )
      .orderBy(schema.taskCategories.name, schema.taskTypes.name);

    return taskTypesData.map((tt) => ({
      name: tt.taskTypeName || "",
      categoryName: tt.categoryName || "",
      description: tt.taskTypeDescription || "",
    }));
  } catch (error) {
    console.error("Error fetching task types:", error);
    return [];
  }
}

/**
 * Build the AI prompt with user context and task type options
 */
function buildPrompt(userProfile: UserProfile, taskTypes: TaskTypeOption[]): string {
  const currentDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
  });

  // Build student context
  const studentName = userProfile.firstName
    ? `${userProfile.firstName}${userProfile.lastName ? " " + userProfile.lastName : ""}`
    : "the student";

  const gradeContext = `Currently in Grade ${userProfile.grade}`;

  const interestsContext =
    userProfile.interests.length > 0
      ? `Interests: ${userProfile.interests.join(", ")}`
      : "No specific interests recorded";

  const academicContext = userProfile.education
    ? [
        userProfile.education.gpa ? `GPA: ${userProfile.education.gpa}` : null,
        userProfile.education.sat ? `SAT: ${userProfile.education.sat}` : null,
        userProfile.education.act ? `ACT: ${userProfile.education.act}` : null,
        userProfile.education.graduationYear
          ? `Expected Graduation: ${userProfile.education.graduationYear}`
          : null,
      ]
        .filter(Boolean)
        .join(", ")
    : "No academic data available";

  const preferencesContext = userProfile.preferences
    ? [
        userProfile.preferences.majors && userProfile.preferences.majors.length > 0
          ? `Interested in majoring in: ${userProfile.preferences.majors.join(", ")}`
          : null,
        userProfile.preferences.states && userProfile.preferences.states.length > 0
          ? `Prefers colleges in: ${userProfile.preferences.states.join(", ")}`
          : null,
        userProfile.preferences.campusSetting
          ? `Campus Setting: ${userProfile.preferences.campusSetting}`
          : null,
        userProfile.preferences.schoolSize
          ? `School Size: ${userProfile.preferences.schoolSize}`
          : null,
        userProfile.preferences.athletics && userProfile.preferences.athletics.length > 0
          ? `Interested in collegiate athletics`
          : null,
      ]
        .filter(Boolean)
        .join("\n")
    : "No college preferences set yet";

  const aboutContext = userProfile.about
    ? `About: ${userProfile.about}`
    : "";

  // Build task types list - now simplified with categories matching types
  const taskTypesList = taskTypes
    .map(
      (tt) =>
        `- "${tt.name}": ${tt.description}`
    )
    .join("\n");

  return `You are a college admissions counselor AI assistant helping high school students prepare for college.

Current Date: ${currentDate}

STUDENT PROFILE:
Name: ${studentName}
${gradeContext}
${academicContext}
${interestsContext}
${aboutContext}

COLLEGE PREFERENCES:
${preferencesContext}

AVAILABLE TASK CATEGORIES:
${taskTypesList}

TASK:
Generate 5-12 personalized, actionable tasks for ${studentName} to help them prepare for college admission.


REQUIREMENTS:
1. Tasks MUST be specific to the student's grade level and timeline
2. Each task MUST use one of the exact category names from the AVAILABLE TASK CATEGORIES list above
3. Consider the student's interests, academic profile, and college preferences
4. Distribute tasks across different categories:
   - "Applications & Essays" - Application forms, personal statements, supplemental essays
   - "Testing & Academics" - SAT/ACT prep, AP exams, transcript requests, grade tracking
   - "Financial Aid & Scholarships" - FAFSA/CSS Profile, scholarship applications
   - "Recommendations & Supporting Materials" - Letters of rec, portfolios, activity lists
   - "Miscellaneous" - College visits, interviews, enrollment decisions
5. Make task descriptions sound more natural and conversational, using a first-person tone without emphasizing ownership too directly.


GRADE-SPECIFIC GUIDELINES:
- Grade 9: Focus on "Testing & Academics" and "Miscellaneous" (exploring colleges, building foundation)
- Grade 10: Mix of "Testing & Academics" and "Miscellaneous" (test prep planning, college research)
- Grade 11: Emphasize "Testing & Academics", "Applications & Essays", "Recommendations & Supporting Materials" (SAT/ACT, essay drafts, college list)
- Grade 12: Focus on "Applications & Essays", "Financial Aid & Scholarships", "Recommendations & Supporting Materials" (applications, FAFSA, final decisions)

IMPORTANT:
- Make descriptions personal and specific to ${studentName}'s profile
- Explain WHY each task matters for their college journey
- Use ONLY the exact category names from the list above (case-sensitive)
- Prioritize tasks that align with their stated interests and preferences
- Ensure tasks are appropriate for current date (${currentDate}) and student's grade

Generate the personalized task list now.`;
}
