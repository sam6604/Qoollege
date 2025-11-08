"use server";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { env } from "@/env";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { task } from "better-auth/client";

// Validate API key at module load
if (!env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is not configured in environment variables");
}

const google = createGoogleGenerativeAI({
  apiKey: env.GEMINI_API_KEY,
});

const model = google("gemini-2.0-flash-exp");

// Constants
const MIN_TASKS = 5;
const MAX_TASKS = 12;
const MIN_GRADE = 9;
const MAX_GRADE = 12;
const AI_RETRY_ATTEMPTS = 3;
const AI_RETRY_DELAY_MS = 1000;

// Cache for task types (refreshed every hour)
let taskTypesCache: { data: TaskTypeOption[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

// Schema for generated tasks
const GeneratedTaskSchema = z.object({
  tasks: z
    .array(
      z.object({
        title: z
          .string()
          .min(1)
          .max(255)
          .describe("Clear, actionable task title"),
        description: z
          .string()
          .min(10)
          .describe(
            "Detailed description explaining why this task is important for this student"
          ),
        taskTypeName: z
          .string()
          .describe("The exact name of the task type from the provided list"),
        reasoning: z
          .string()
          .describe(
            "Brief explanation of why this task is relevant to the student's profile"
          ),
      })
    )
    .min(MIN_TASKS)
    .max(MAX_TASKS)
    .describe("List of personalized tasks for the student"),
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
): Promise<{
  tasks: Array<{
    title: string;
    description: string;
    taskTypeName: string;
    reasoning: string;
  }>;
  error?: string;
}> {
  try {
    // 1. Fetch user profile data
    const userProfile = await fetchUserProfile(userId);

    if (!userProfile) {
      return {
        tasks: [],
        error: "User profile not found",
      };
    }

    // Validate grade
    if (
      userProfile.grade < MIN_GRADE ||
      userProfile.grade > MAX_GRADE
    ) {
      return {
        tasks: [],
        error: `Grade must be between ${MIN_GRADE} and ${MAX_GRADE}`,
      };
    }

    // 2. Fetch available task types (with caching)
    const taskTypes = await fetchTaskTypes();

    if (taskTypes.length === 0) {
      return {
        tasks: [],
        error:
          "No task types available. Please ensure task categories and types are seeded in the database.",
      };
    }

    // 3. Build prompt context
    const prompt = buildPrompt(userProfile, taskTypes);

    // 4. Generate tasks using AI with retry logic
    const result = await generateTasksWithRetry(prompt);

    if (!result || !result.object) {
      // Fallback to basic default tasks if AI completely fails
      return generateFallbackTasks(userProfile, taskTypes);
    }

    // Type assertion for the generated object
    const generatedData = result.object as z.infer<typeof GeneratedTaskSchema>;
    return { tasks: generatedData.tasks };
  } catch (error) {
    console.error("Error generating personalized tasks:", error);
    
    // Attempt fallback
    try {
      const taskTypes = await fetchTaskTypes();
      const userProfile = await fetchUserProfile(userId);
      if (userProfile && taskTypes.length > 0) {
        return generateFallbackTasks(userProfile, taskTypes);
      }
    } catch (fallbackError) {
      console.error("Fallback task generation also failed:", fallbackError);
    }

    return {
      tasks: [],
      error:
        error instanceof Error ? error.message : "Failed to generate tasks",
    };
  }
}

/**
 * Retry AI generation with exponential backoff
 */
async function generateTasksWithRetry(
  prompt: string,
  attempt: number = 1
): Promise<Awaited<ReturnType<typeof generateObject>> | null> {
  try {
    const result = await generateObject({
      model: model,
      schema: GeneratedTaskSchema,
      prompt: prompt,
      temperature: 0.7,
    });
    return result;
  } catch (error) {
    if (attempt >= AI_RETRY_ATTEMPTS) {
      console.error(
        `AI generation failed after ${AI_RETRY_ATTEMPTS} attempts:`,
        error
      );
      return null;
    }

    const delay = AI_RETRY_DELAY_MS * Math.pow(2, attempt - 1);
    console.warn(
      `AI generation attempt ${attempt} failed, retrying in ${delay}ms...`
    );
    await new Promise((resolve) => setTimeout(resolve, delay));
    return generateTasksWithRetry(prompt, attempt + 1);
  }
}

/**
 * Generate fallback tasks when AI fails
 */
function generateFallbackTasks(
  userProfile: UserProfile,
  taskTypes: TaskTypeOption[]
): {
  tasks: Array<{
    title: string;
    description: string;
    taskTypeName: string;
    reasoning: string;
  }>;
  error?: string;
} {
  const fallbackTasks = [];
  const studentName = userProfile.firstName || "Student";

  // Create grade-appropriate fallback tasks
  const gradeMap: Record<
    number,
    Array<{ category: string; title: string; description: string }>
  > = {
    9: [
      {
        category: "Testing & Academics",
        title: "Build Strong Academic Foundation",
        description:
          "Focus on maintaining good grades and taking challenging courses to prepare for college admissions.",
      },
      {
        category: "Miscellaneous",
        title: "Explore College Options",
        description:
          "Start researching different colleges and their programs to understand what you're looking for.",
      },
    ],
    10: [
      {
        category: "Testing & Academics",
        title: "Plan for Standardized Tests",
        description:
          "Create a study plan for SAT/ACT and consider taking PSAT for practice.",
      },
      {
        category: "Miscellaneous",
        title: "Research College Requirements",
        description:
          "Review admission requirements for colleges you're interested in.",
      },
    ],
    11: [
      {
        category: "Testing & Academics",
        title: "Take SAT/ACT Tests",
        description:
          "Register for and take standardized tests to meet college admission requirements.",
      },
      {
        category: "Applications & Essays",
        title: "Start Essay Brainstorming",
        description:
          "Begin thinking about potential topics for your college application essays.",
      },
      {
        category: "Recommendations & Supporting Materials",
        title: "Identify Recommenders",
        description:
          "Approach teachers for letters of recommendation for your college applications.",
      },
    ],
    12: [
      {
        category: "Applications & Essays",
        title: "Complete College Applications",
        description:
          "Finalize and submit your college applications before deadlines.",
      },
      {
        category: "Financial Aid & Scholarships",
        title: "Submit FAFSA",
        description:
          "Complete the Free Application for Federal Student Aid to qualify for financial aid.",
      },
      {
        category: "Financial Aid & Scholarships",
        title: "Apply for Scholarships",
        description:
          "Research and apply for scholarships to help fund your college education.",
      },
    ],
  };

  const gradeTasks =
    gradeMap[userProfile.grade as keyof typeof gradeMap] || gradeMap[9];

  for (const task of gradeTasks) {
    const matchingType = taskTypes.find((t) => t.name === task.category);
    if (matchingType) {
      fallbackTasks.push({
        title: task.title,
        description: task.description,
        taskTypeName: matchingType.name,
        reasoning: `Standard task for Grade ${userProfile.grade} students`,
      });
    }
  }

  return {
    tasks: fallbackTasks,
    error:
      "AI task generation unavailable. Using default tasks for your grade level.",
  };
}

/**
 * Fetch user profile data from database
 * Optimized with joins to reduce query count
 */
async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  try {
    // Single optimized query with all joins
    const userData = await db
      .select({
        // User data
        firstName: schema.user.firstName,
        lastName: schema.user.lastName,
        about: schema.user.about,
        currentGrade: schema.user.currentGrade,
        preference: schema.user.preference,
        // Education data
        gpa: schema.education.cgpa,
        sat: schema.education.sat,
        act: schema.education.act,
        graduationYear: schema.education.graduationYear,
        // Interest data
        interestName: schema.interest.name,
      })
      .from(schema.user)
      .leftJoin(schema.education, eq(schema.user.id, schema.education.ownerId))
      .leftJoin(
        schema.userInterest,
        eq(schema.user.id, schema.userInterest.userId)
      )
      .leftJoin(
        schema.interest,
        eq(schema.userInterest.interestId, schema.interest.id)
      )
      .where(eq(schema.user.id, userId))
      .limit(50); // Limit interests to prevent excessive data

    if (!userData || userData.length === 0) {
      return null;
    }

    const user = userData[0];

    // Extract unique interests
    const interests = [
      ...new Set(
        userData
          .map((row) => row.interestName)
          .filter((name): name is string => name !== null)
      ),
    ];

    // Build education object
    const education =
      user.gpa !== null ||
      user.sat !== null ||
      user.act !== null ||
      user.graduationYear !== null
        ? {
            gpa: user.gpa ?? undefined,
            sat: user.sat ?? undefined,
            act: user.act ?? undefined,
            graduationYear: user.graduationYear ?? undefined,
          }
        : undefined;

    // Parse preferences with better error handling
    let preferences: UserProfile["preferences"] = undefined;
    if (user.preference) {
      try {
        const parsed = JSON.parse(user.preference);
        preferences = {
          majors: Array.isArray(parsed.academics?.major)
            ? parsed.academics.major
            : [],
          states: Array.isArray(parsed.geography?.state)
            ? parsed.geography.state
            : [],
          campusSetting: parsed.geography?.campusSetting || undefined,
          schoolSize: parsed.geography?.schoolSize || undefined,
          schoolType: parsed.geography?.schoolType || undefined,
          athletics: Array.isArray(parsed.athletics?.collegiate)
            ? parsed.athletics.collegiate
            : [],
        };
      } catch (e) {
        console.warn(
          `Failed to parse preferences for user ${userId}:`,
          e instanceof Error ? e.message : "Unknown error"
        );
        // Continue with undefined preferences rather than failing
      }
    }

    return {
      grade: user.currentGrade || MIN_GRADE,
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
 * Implements caching to reduce database load
 */
async function fetchTaskTypes(): Promise<TaskTypeOption[]> {
  // Check cache first
  if (
    taskTypesCache && taskTypesCache.data.length > 0 &&
    Date.now() - taskTypesCache.timestamp < CACHE_TTL_MS
  ) {
    return taskTypesCache.data;
  }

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

    const result = taskTypesData.map((tt) => ({
      name: tt.taskTypeName || "",
      categoryName: tt.categoryName || "",
      description: tt.taskTypeDescription || "",
    }));

    // Update cache
    taskTypesCache = {
      data: result,
      timestamp: Date.now(),
    };

    return result;
  } catch (error) {
    console.error("Error fetching task types:", error);
    // Return cached data if available, even if expired
    if (taskTypesCache) {
      console.warn("Using expired cache due to database error");
      return taskTypesCache.data;
    }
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
