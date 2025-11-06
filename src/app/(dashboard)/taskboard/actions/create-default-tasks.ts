"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import type { CreateDefaultTasksResult } from "../types";

// Default tasks data - this would ideally come from a JSON file or database
const DEFAULT_TASKS_DATA = {
  task_categories: [
    {
      name: "Academic Planning",
      description: "Tasks related to academic preparation and course selection",
      config: { priority: "high", color: "blue" },
    },
    {
      name: "Testing & Assessments",
      description: "Standardized tests and academic assessments",
      config: { priority: "high", color: "green" },
    },
    {
      name: "Application Process",
      description: "College application related tasks",
      config: { priority: "critical", color: "purple" },
    },
    {
      name: "Financial Planning",
      description: "Financial aid and scholarship related tasks",
      config: { priority: "medium", color: "orange" },
    },
    {
      name: "Extracurriculars",
      description: "Activities and experiences outside of academics",
      config: { priority: "medium", color: "pink" },
    },
    {
      name: "Research & Exploration",
      description: "College and career research activities",
      config: { priority: "medium", color: "indigo" },
    },
  ],
  task_types: [
    // Academic Planning
    {
      name: "Course Selection",
      description: "Choose appropriate courses for college preparation",
      category_name: "Academic Planning",
      config: {},
    },
    {
      name: "GPA Tracking",
      description: "Monitor and improve academic performance",
      category_name: "Academic Planning",
      config: {},
    },
    {
      name: "Academic Goal Setting",
      description: "Set and track academic objectives",
      category_name: "Academic Planning",
      config: {},
    },

    // Testing & Assessments
    {
      name: "SAT Preparation",
      description: "Prepare for SAT standardized test",
      category_name: "Testing & Assessments",
      config: {},
    },
    {
      name: "ACT Preparation",
      description: "Prepare for ACT standardized test",
      category_name: "Testing & Assessments",
      config: {},
    },
    {
      name: "AP Exam Preparation",
      description: "Prepare for Advanced Placement exams",
      category_name: "Testing & Assessments",
      config: {},
    },

    // Application Process
    {
      name: "Essay Writing",
      description: "Write compelling college application essays",
      category_name: "Application Process",
      config: {},
    },
    {
      name: "Application Submission",
      description: "Complete and submit college applications",
      category_name: "Application Process",
      config: {},
    },
    {
      name: "Recommendation Letters",
      description: "Request and manage recommendation letters",
      category_name: "Application Process",
      config: {},
    },

    // Financial Planning
    {
      name: "FAFSA Completion",
      description: "Complete Free Application for Federal Student Aid",
      category_name: "Financial Planning",
      config: {},
    },
    {
      name: "Scholarship Research",
      description: "Research and apply for scholarships",
      category_name: "Financial Planning",
      config: {},
    },
    {
      name: "Financial Aid Planning",
      description: "Plan for college financing",
      category_name: "Financial Planning",
      config: {},
    },

    // Extracurriculars
    {
      name: "Leadership Activities",
      description: "Participate in leadership opportunities",
      category_name: "Extracurriculars",
      config: {},
    },
    {
      name: "Community Service",
      description: "Engage in volunteer and service activities",
      category_name: "Extracurriculars",
      config: {},
    },
    {
      name: "Sports & Activities",
      description: "Participate in sports and extracurricular activities",
      category_name: "Extracurriculars",
      config: {},
    },

    // Research & Exploration
    {
      name: "College Research",
      description: "Research potential colleges and universities",
      category_name: "Research & Exploration",
      config: {},
    },
    {
      name: "Career Exploration",
      description: "Explore career paths and opportunities",
      category_name: "Research & Exploration",
      config: {},
    },
    {
      name: "Campus Visits",
      description: "Visit and tour college campuses",
      category_name: "Research & Exploration",
      config: {},
    },
  ],
  default_tasks: [
    // Grade-specific tasks will be added based on user's grade
    {
      title: "Create Academic Plan",
      description:
        "Develop a comprehensive academic plan for college preparation",
      task_type_name: "Academic Goal Setting",
      status: "pending",
    },
    {
      title: "Research College Requirements",
      description: "Research admission requirements for target colleges",
      task_type_name: "College Research",
      status: "pending",
    },
    {
      title: "Plan Standardized Test Schedule",
      description: "Create a timeline for taking SAT/ACT tests",
      task_type_name: "SAT Preparation",
      status: "pending",
    },
    {
      title: "Start Building Activity List",
      description:
        "Begin documenting extracurricular activities and achievements",
      task_type_name: "Leadership Activities",
      status: "pending",
    },
    {
      title: "Explore Financial Aid Options",
      description: "Research financial aid and scholarship opportunities",
      task_type_name: "Financial Aid Planning",
      status: "pending",
    },
  ],
};

export async function createDefaultTasks(
  grade?: number
): Promise<CreateDefaultTasksResult> {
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

      // Check if user has LINKED role - linked users cannot create tasks
      const userRoles = await db.query.userRoles.findMany({
        where: eq(schema.userRoles.userId, session.user.id),
      });

      const roles = userRoles.map((role) => role.role);
      if (roles.includes("LINKED")) {
        throw new Error(
          "Linked accounts have read-only access and cannot create tasks"
        );
      }

      // Get user's current grade if not provided
      if (!grade) {
        const user = await db
          .select({ currentGrade: schema.user.currentGrade })
          .from(schema.user)
          .where(eq(schema.user.id, session.user.id))
          .limit(1);

        if (user.length > 0 && user[0].currentGrade) {
          grade = user[0].currentGrade;
        }
      }

      // Validate grade
      if (!grade || grade < 9 || grade > 12) {
        throw new Error("Grade must be between 9 and 12");
      }

      // TODO: AI generated tasks based on:
      // -- Grade
      // -- Interests
      // -- Preferences
      // -- Current Date
      // -- Bio

      


      let createdCategoriesCount = 0;
      let createdTaskTypesCount = 0;
      let createdTasksCount = 0;
      let skippedTasksCount = 0;

      // 1. Create categories if they don't exist
      const existingCategories = await db.select().from(schema.taskCategories);

      const existingCategoryNames = new Set(
        existingCategories.map((cat) => cat.name)
      );

      const categoriesToCreate = DEFAULT_TASKS_DATA.task_categories
        .filter((cat) => !existingCategoryNames.has(cat.name))
        .map((cat) => ({
          id: randomUUID(),
          name: cat.name,
          description: cat.description,
          config: cat.config,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }));

      if (categoriesToCreate.length > 0) {
        await db.insert(schema.taskCategories).values(categoriesToCreate);
        createdCategoriesCount = categoriesToCreate.length;
      }

      // Get all categories (existing + newly created)
      const allCategories = await db.select().from(schema.taskCategories);

      const categoryMap = new Map(allCategories.map((cat) => [cat.name, cat]));

      // 2. Create task types if they don't exist
      const existingTaskTypes = await db.select().from(schema.taskTypes);

      const existingTaskTypeKeys = new Set(
        existingTaskTypes.map((tt) => `${tt.name}_${tt.categoryId}`)
      );

      const taskTypesToCreate = DEFAULT_TASKS_DATA.task_types
        .filter((tt) => {
          const category = categoryMap.get(tt.category_name);
          return (
            category && !existingTaskTypeKeys.has(`${tt.name}_${category.id}`)
          );
        })
        .map((tt) => {
          const category = categoryMap.get(tt.category_name)!;
          return {
            id: randomUUID(),
            categoryId: category.id,
            name: tt.name,
            description: tt.description,
            config: tt.config,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        });

      if (taskTypesToCreate.length > 0) {
        await db.insert(schema.taskTypes).values(taskTypesToCreate);
        createdTaskTypesCount = taskTypesToCreate.length;
      }

      // Get all task types (existing + newly created)
      const allTaskTypes = await db.select().from(schema.taskTypes);

      const taskTypeMap = new Map(allTaskTypes.map((tt) => [tt.name, tt]));

      // 3. Check existing user tasks to avoid duplicates
      const existingUserTasks = await db
        .select({ title: schema.tasks.title })
        .from(schema.tasks)
        .where(eq(schema.tasks.assignedTo, session.user.id));

      const existingTaskTitles = new Set(
        existingUserTasks.map((task) => task.title)
      );

      // 4. Create default tasks
      const tasksToCreate = DEFAULT_TASKS_DATA.default_tasks
        .filter((task) => !existingTaskTitles.has(task.title))
        .map((task) => {
          const taskType = taskTypeMap.get(task.task_type_name);
          if (!taskType) {
            console.warn(`Task type not found: ${task.task_type_name}`);
            return null;
          }

          return {
            id: randomUUID(),
            title: task.title,
            description: task.description,
            typeId: taskType.id,
            status: task.status,
            assignedBy: session.user.id,
            assignedTo: session.user.id,
            universityId: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        })
        .filter((task): task is NonNullable<typeof task> => task !== null);

      skippedTasksCount =
        DEFAULT_TASKS_DATA.default_tasks.length - tasksToCreate.length;

      if (tasksToCreate.length > 0) {
        await db.insert(schema.tasks).values(tasksToCreate);
        createdTasksCount = tasksToCreate.length;
      }

      return {
        success: true as const,
        message: `Default tasks for grade ${grade} populated successfully`,
        created_categories_count: createdCategoriesCount,
        created_task_types_count: createdTaskTypesCount,
        created_tasks_count: createdTasksCount,
        skipped_tasks_count: skippedTasksCount,
        grade: grade,
        user_id: session.user.id,
      };
    })()
  );

  if (result.error) {
    return { success: false as const, error: result.error.message };
  }

  // Revalidate the taskboard page to show the new tasks
  revalidatePath("/taskboard");

  return result.data;
}
