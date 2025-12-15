import { streamText, tool, convertToCoreMessages, APICallError } from "ai";
import { z } from "zod";
import { tryCatch } from "@/lib/try-catch";
import type { NextRequest } from "next/server";
import { systemInstruction } from "./sys-ins";
// Removed unused imports - we're now using direct database queries
import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, desc, ilike, or } from "drizzle-orm";
import { randomUUID } from "crypto";
import platformDocs from "@/data/platform-docs.json";
import {
  GeminiRateLimitError,
  getGoogleGenerativeAIClient,
} from "@/lib/ai/google";

export const maxDuration = 60;

// Removed old API endpoints - now using direct database access

const google = getGoogleGenerativeAIClient();
const model = google.chat("gemini-2.5-flash");

function errorHandler(error: unknown): string {
  console.log("Error occurred:", error);
  if (error == null) return "Unknown error occurred.";
  if (typeof error === "string") return error;
  if (error instanceof APICallError) {
    switch (error.statusCode) {
      case 404:
        return "System error: AI Services looks busy. Please try again later.";
      default:
        return `System error: AI Services looks busy. Please try again later.`;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }

  try {
    const serializedError = JSON.stringify(error);
    return serializedError.length > 200
      ? "A complex error occurred."
      : serializedError;
  } catch {
    return "A non-serializable error occurred.";
  }
}

const safeGet = <T, D>(accessor: () => T, defaultValue: D): T | D => {
  try {
    const value = accessor();
    return value !== undefined && value !== null ? value : defaultValue;
  } catch {
    return defaultValue;
  }
};

const formatUserDataForAI = (userData: any): object | null => {
  if (!userData) return null;

  try {
    const basicInfo = {
      name: `${safeGet(() => userData.firstName, "")} ${safeGet(
        () => userData.lastName,
        ""
      )}`.trim(),
      about: safeGet(() => userData.about, ""),
    };

    const education = safeGet(() => userData.educations, []).map(
      (edu: any) => ({
        degree: safeGet(() => edu.degree, ""),
        institution: safeGet(() => edu.institution, ""),
        fieldOfStudy: safeGet(() => edu.field_of_study, ""),
        graduationYear: safeGet(() => edu.graduation_year, ""),
      })
    );

    const interests = safeGet(() => userData.user_interests, [])
      .map((interest: any) => safeGet(() => interest.interest.name, ""))
      .filter(Boolean);

    // Get subscription status - only use stripeSubscriptionStatus
    const subscriptionStatus = safeGet(
      () => userData.stripeSubscriptionStatus,
      null
    );
    const isPremium =
      subscriptionStatus === "active" || subscriptionStatus === "trialing";

    return {
      basicInfo,
      education,
      interests,
      subscription: {
        isPremium: isPremium,
      },
    };
  } catch (e) {
    console.error("Error formatting user data:", e);
    return { error: "Could not format user data." };
  }
};

async function saveMessage(
  content: string,
  sender: "user" | "bot",
  userId: string
) {
  try {
    const { error } = await tryCatch(
      db.insert(schema.chatMessage).values({
        id: randomUUID(),
        content,
        sender,
        userId,
        createdAt: new Date().toISOString(),
      })
    );

    if (error) {
      console.error(`Failed to save ${sender} message:`, error);
    } else {
      console.log(`${sender} message saved successfully`);
    }
  } catch (e) {
    console.error(`Error saving ${sender} message:`, e);
  }
}

export async function POST(request: NextRequest) {
  // Get session using Better Auth
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    console.error("Authentication required");
    return new Response(JSON.stringify({ error: "Authentication required" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const requestBody = await request.json();
  const { messages: currentMessages } = requestBody;

  // Fetch user data directly from database using Drizzle
  let formattedUserData: object | null = null;
  const { data: userData, error: userDataFetchError } = await tryCatch(
    db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, session.user.id))
      .leftJoin(
        schema.userInterest,
        eq(schema.user.id, schema.userInterest.userId)
      )
      .leftJoin(
        schema.interest,
        eq(schema.userInterest.interestId, schema.interest.id)
      )
      .leftJoin(schema.education, eq(schema.user.id, schema.education.ownerId))
      .limit(1)
  );

  if (userDataFetchError) {
    console.error("Failed to fetch user data:", userDataFetchError);
    formattedUserData = { note: "User data could not be fetched." };
  } else if (userData && userData.length > 0) {
    formattedUserData = formatUserDataForAI(userData[0].user);
  } else {
    formattedUserData = { note: "User data could not be fully loaded." };
  }

  // Prepare system instruction with user data
  let dynamicSystemInstruction = systemInstruction;
  if (formattedUserData) {
    // Sanitize user data to minimize PII exposure
    const sanitizeUserData = (data: any) => {
      if (!data || typeof data !== "object") return {};
      const { basicInfo, education, interests, subscription } = data;

      // Explicitly filter out PII fields
      const sanitizedBasicInfo: { name?: string; about?: string } = {};

      if (basicInfo) {
        // Only include name and about - EXPLICITLY exclude email, dateOfBirth, gender
        const name = safeGet(() => basicInfo.name, "");
        const about = safeGet(() => basicInfo.about, "");

        if (name) sanitizedBasicInfo.name = name;
        if (about) sanitizedBasicInfo.about = about;
      }

      return {
        basicInfo: sanitizedBasicInfo,
        education: Array.isArray(education)
          ? education.map((edu: any) => ({
              degree: safeGet(() => edu.degree, ""),
              institution: safeGet(() => edu.institution, ""),
              fieldOfStudy: safeGet(() => edu.fieldOfStudy, ""),
              graduationYear: safeGet(() => edu.graduationYear, ""),
            }))
          : [],
        interests: Array.isArray(interests)
          ? interests.map((interest: any) => safeGet(() => interest, ""))
          : [],
        subscription: subscription
          ? {
              isPremium: safeGet(() => subscription.isPremium, false),
            }
          : undefined,
      };
    };

    const sanitizedUserData = sanitizeUserData(formattedUserData);

    // Get current date for context
    const currentDate = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    dynamicSystemInstruction = `${systemInstruction}\n\nCurrent Date: ${currentDate}\n\nUser Information:\n${JSON.stringify(
      sanitizedUserData,
      null,
      2
    )}\n\nUse this information to provide personalized responses. Reference their interests, educational background, and preferences when relevant.`;
  }

  const coreMessages = convertToCoreMessages(currentMessages);

  try {
    const result = await streamText({
      model: model,
      system: dynamicSystemInstruction,
      messages: coreMessages,
      maxSteps: 5, // Allow multiple steps including tool calls and responses
      experimental_continueSteps: true, // Continue after tool calls
      tools: {
        getRecommendations: tool({
          description:
            "Fetch personalized university recommendations for the student based on their profile.",
          parameters: z.object({}),
          execute: async () => {
            // Get user's existing recommendations from the database
            const { data: existingRecs, error: recsError } = await tryCatch(
              db
                .select()
                .from(schema.recommendation)
                .where(eq(schema.recommendation.userId, session.user.id))
                .orderBy(desc(schema.recommendation.createdAt))
                .limit(1)
            );

            if (recsError) {
              console.error("Error fetching recommendations:", recsError);
              return {
                status: "error",
                message:
                  "I encountered an issue while fetching your recommendations. Please try again later.",
              };
            }

            if (!existingRecs || existingRecs.length === 0) {
              return {
                status: "setup_required",
                message:
                  "To get personalized recommendations, you'll need to complete your preferences setup first. Visit your preferences page to get started!",
                actionRequired: true,
              };
            }

            const latestRec = existingRecs[0];

            // Get the recommended universities for this recommendation
            const { data: recUniversities, error: recUnisError } =
              await tryCatch(
                db
                  .select()
                  .from(schema.recommendeduniversity)
                  .innerJoin(
                    schema.universities,
                    eq(
                      schema.recommendeduniversity.universityId,
                      schema.universities.id
                    )
                  )
                  .where(
                    eq(
                      schema.recommendeduniversity.recommendationId,
                      latestRec.id
                    )
                  )
                  .limit(6)
              );

            if (recUnisError) {
              console.error(
                "Error fetching recommended universities:",
                recUnisError
              );
              return {
                status: "error",
                message: "Failed to fetch your university recommendations.",
              };
            }

            if (!recUniversities || recUniversities.length === 0) {
              return {
                status: "no_matches",
                message:
                  "No colleges were found matching your current criteria. Consider updating your preferences for more options.",
              };
            }

            // Transform the data for the AI
            const recommendations = recUniversities.map((item) => {
              const recUni = item.recommendeduniversity;
              const uni = item.universities;

              return {
                id: uni.id,
                name: uni.name,
                location: `${uni.city || "N/A"}, ${uni.state || "N/A"}`,
                classification: recUni.classification,
                userScore: recUni.userScore,
                admissionRate: uni.admissionRate,
                graduationRate: uni.graduationRate,
                website:
                  uni.website !== "Not available" ? uni.website : undefined,
                satRange: {
                  min: uni.satMin,
                  avg: uni.satAvg,
                  perc25: uni.satPerc25,
                  perc75: uni.satPerc75,
                },
                actRange: {
                  min: uni.actMin,
                  avg: uni.actAvg,
                  perc25: uni.actPerc25,
                  perc75: uni.actPerc75,
                },
                gpaRange: {
                  min: uni.cgpaMin,
                  avg: uni.cgpaAvg,
                  perc25: uni.cgpaPerc25,
                  perc75: uni.cgpaPerc75,
                },
                schoolSize: uni.schoolSize,
                campusSetting: uni.campusSetting,
                ownership: uni.ownership,
                satOptional: uni.satOptional,
              };
            });

            // Group by classification
            const summary = {
              totalCount: recommendations.length,
              safeCount: recommendations.filter(
                (r) => r.classification?.toLowerCase() === "safe"
              ).length,
              targetCount: recommendations.filter(
                (r) => r.classification?.toLowerCase() === "target"
              ).length,
              reachCount: recommendations.filter(
                (r) => r.classification?.toLowerCase() === "reach"
              ).length,
            };

            return {
              status: latestRec.status,
              count: recommendations.length,
              recommendations,
              summary,
              profileSummary: formattedUserData
                ? {
                    name: (formattedUserData as any).basicInfo?.name,
                    interests: (formattedUserData as any).interests,
                  }
                : null,
            };
          },
        }),

        getUniversityInfo: tool({
          description:
            "Fetch detailed information about a specific university by name.",
          parameters: z.object({
            universityName: z
              .string()
              .min(3, "University name must be at least 3 characters.")
              .describe("The name of the university to search for."),
          }),
          execute: async ({ universityName }) => {
            if (!universityName || universityName.trim().length < 3) {
              return {
                error:
                  "Please provide a more specific university name (at least 3 characters).",
              };
            }

            // Search for university in the local database
            const { data: universities, error: searchError } = await tryCatch(
              db
                .select()
                .from(schema.universities)
                .where(eq(schema.universities.name, universityName))
                .limit(1)
            );

            if (searchError) {
              console.error("Error searching university:", searchError);
              return {
                error: `I encountered an issue while searching for "${universityName}". Please try again.`,
              };
            }

            if (!universities || universities.length === 0) {
              // Try a case-insensitive partial match search if exact match fails
              const { data: fuzzyResults, error: fuzzyError } = await tryCatch(
                db
                  .select()
                  .from(schema.universities)
                  .where(ilike(schema.universities.name, `%${universityName}%`))
                  .limit(5)
              );

              if (fuzzyError || !fuzzyResults || fuzzyResults.length === 0) {
                return {
                  message: `I couldn't find any university matching "${universityName}". Please check the spelling or try a different name.`,
                };
              }

              // Use the first match from the partial search
              const university = fuzzyResults[0];
              return {
                id: university.id,
                name: university.name,
                location: `${university.city || "N/A"}, ${university.state || "N/A"}`,
                website:
                  university.website !== "Not available"
                    ? university.website
                    : undefined,
                admissionRate: university.admissionRate,
                graduationRate: university.graduationRate,
                satRange: {
                  min: university.satMin,
                  avg: university.satAvg,
                  perc25: university.satPerc25,
                  perc75: university.satPerc75,
                },
                actRange: {
                  min: university.actMin,
                  avg: university.actAvg,
                  perc25: university.actPerc25,
                  perc75: university.actPerc75,
                },
                gpaRange: {
                  min: university.cgpaMin,
                  avg: university.cgpaAvg,
                  perc25: university.cgpaPerc25,
                  perc75: university.cgpaPerc75,
                },
                schoolSize: university.schoolSize,
                campusSetting: university.campusSetting,
                ownership: university.ownership,
                deadlines: {
                  earlyAction: university.earlyActionDeadline,
                  regular: university.regularDeadline,
                  transfer: university.transferDeadline,
                },
                satOptional: university.satOptional,
              };
            }

            const university = universities[0];
            return {
              id: university.id,
              name: university.name,
              location: `${university.city || "N/A"}, ${university.state || "N/A"}`,
              website:
                university.website !== "Not available"
                  ? university.website
                  : undefined,
              admissionRate: university.admissionRate,
              graduationRate: university.graduationRate,
              satRange: {
                min: university.satMin,
                avg: university.satAvg,
                perc25: university.satPerc25,
                perc75: university.satPerc75,
              },
              actRange: {
                min: university.actMin,
                avg: university.actAvg,
                perc25: university.actPerc25,
                perc75: university.actPerc75,
              },
              gpaRange: {
                min: university.cgpaMin,
                avg: university.cgpaAvg,
                perc25: university.cgpaPerc25,
                perc75: university.cgpaPerc75,
              },
              schoolSize: university.schoolSize,
              campusSetting: university.campusSetting,
              ownership: university.ownership,
              deadlines: {
                earlyAction: university.earlyActionDeadline,
                regular: university.regularDeadline,
                transfer: university.transferDeadline,
              },
              satOptional: university.satOptional,
            };
          },
        }),

        getPlatformInfo: tool({
          description:
            "Get detailed information about Qoollege platform features, how to use specific tools, navigation paths, and functionality explanations.",
          parameters: z.object({
            feature: z
              .string()
              .optional()
              .describe(
                "Specific feature to get information about (e.g., 'test_prep', 'essay_genie', 'taskboard', 'recommendations', 'settings', 'preferences', 'upgrade_subscription', 'support', 'ollie_chat', 'explore_colleges'). If not specified, returns overview of all features."
              ),
            query: z
              .string()
              .optional()
              .describe(
                "The specific question or information needed about the platform or feature (e.g., 'how to use essay genie', 'what features are premium', 'how to navigate to test prep')"
              ),
          }),
          execute: async ({ feature, query }) => {
            try {
              // If specific feature is requested, return detailed info for that feature
              if (
                feature &&
                platformDocs[feature as keyof typeof platformDocs]
              ) {
                const featureData =
                  platformDocs[feature as keyof typeof platformDocs];
                return {
                  feature: feature,
                  information: featureData,
                  query_context: query || `Information about ${feature}`,
                  available_features: Object.keys(platformDocs),
                };
              }

              // If no specific feature, return overview based on query content
              const queryLower = (query || "").toLowerCase();
              const relevantFeatures: string[] = [];

              // Smart feature detection based on query keywords
              const featureKeywords = {
                test_prep: ["test", "sat", "practice", "exam", "score", "prep"],
                essay_genie: [
                  "essay",
                  "writing",
                  "genie",
                  "application",
                  "draft",
                ],
                taskboard: ["task", "todo", "checklist", "organize", "plan"],
                recommendations: [
                  "recommend",
                  "college",
                  "match",
                  "suggest",
                  "find",
                ],
                settings: [
                  "settings",
                  "profile",
                  "account",
                  "personal",
                  "information",
                ],
                preferences: ["preferences", "prefer", "choice", "selection"],
                upgrade_subscription: [
                  "upgrade",
                  "premium",
                  "subscription",
                  "pay",
                  "pricing",
                ],
                support: ["help", "support", "question", "issue", "contact"],
                ollie_chat: ["ollie", "chat", "ai", "advisor", "assistant"],
                explore_colleges: [
                  "explore",
                  "search",
                  "colleges",
                  "universities",
                  "filter",
                ],
              };

              // Find relevant features based on query
              for (const [featureName, keywords] of Object.entries(
                featureKeywords
              )) {
                if (keywords.some((keyword) => queryLower.includes(keyword))) {
                  relevantFeatures.push(featureName);
                }
              }

              // If relevant features found, return those specific features
              if (relevantFeatures.length > 0) {
                const relevantData: Record<string, any> = {};
                relevantFeatures.forEach((featureName) => {
                  if (platformDocs[featureName as keyof typeof platformDocs]) {
                    relevantData[featureName] =
                      platformDocs[featureName as keyof typeof platformDocs];
                  }
                });

                return {
                  relevant_features: relevantFeatures,
                  information: relevantData,
                  query_context: query || "Platform feature information",
                  total_features_available: Object.keys(platformDocs).length,
                };
              }

              // Fallback: return overview of all available features
              const featuresOverview = Object.entries(platformDocs).map(
                ([key, value]) => ({
                  feature_key: key,
                  title: value.page_title,
                  navigation_path: value.navigation_path,
                  description: value.description,
                })
              );

              return {
                type: "platform_overview",
                features_overview: featuresOverview,
                query_context: query || "Platform overview",
                message:
                  "Here's an overview of all Qoollege platform features. Ask about specific features for detailed information.",
              };
            } catch (error) {
              console.error("Error accessing platform documentation:", error);
              return {
                error: "Unable to access platform documentation at this time.",
                query_context: query || "Platform information request",
              };
            }
          },
        }),

        getTaskTypes: tool({
          description:
            "Get available task types and categories for creating tasks. Only available for premium users.",
          parameters: z.object({}),
          execute: async () => {
            try {
              // Check if user has premium access
              const isPremium =
                formattedUserData &&
                (formattedUserData as any).subscription?.isPremium === true;

              if (!isPremium) {
                return {
                  error:
                    "Task types are part of the premium taskboard feature. Please upgrade your subscription to access task management.",
                  requiresUpgrade: true,
                };
              }

              // Get task types with categories
              const { data: taskTypesWithCategories, error: taskTypesError } =
                await tryCatch(
                  db
                    .select({
                      id: schema.taskTypes.id,
                      name: schema.taskTypes.name,
                      description: schema.taskTypes.description,
                      categoryId: schema.taskCategories.id,
                      categoryName: schema.taskCategories.name,
                      categoryDescription: schema.taskCategories.description,
                    })
                    .from(schema.taskTypes)
                    .leftJoin(
                      schema.taskCategories,
                      eq(schema.taskTypes.categoryId, schema.taskCategories.id)
                    )
                    .orderBy(schema.taskCategories.name, schema.taskTypes.name)
                );

              if (taskTypesError) {
                console.error("Error fetching task types:", taskTypesError);
                return {
                  error: "Unable to fetch available task types at this time.",
                };
              }

              // Group task types by category
              const categoriesMap = new Map();

              taskTypesWithCategories?.forEach((item) => {
                const categoryId = item.categoryId;
                const categoryName = item.categoryName || "Uncategorized";

                if (!categoriesMap.has(categoryId)) {
                  categoriesMap.set(categoryId, {
                    id: categoryId,
                    name: categoryName,
                    description: item.categoryDescription,
                    taskTypes: [],
                  });
                }

                categoriesMap.get(categoryId).taskTypes.push({
                  id: item.id,
                  name: item.name,
                  description: item.description,
                });
              });

              const categories = Array.from(categoriesMap.values());

              return {
                success: true,
                categories,
                totalTaskTypes: taskTypesWithCategories?.length || 0,
                message:
                  "Available task types and categories retrieved successfully.",
              };
            } catch (error) {
              console.error("Unexpected error fetching task types:", error);
              return {
                error:
                  "An unexpected error occurred while fetching task types.",
              };
            }
          },
        }),

        proposeTask: tool({
          description:
            "⚠️ REQUIRED TOOL FOR TASK CREATION ⚠️ - You MUST call this tool when creating tasks. DO NOT write about creating a task without calling this tool. This tool displays a UI card to the user. Call this tool BEFORE telling the user you've prepared a task proposal. Only available for premium users.",
          parameters: z.object({
            title: z
              .string()
              .min(1, "Task title is required")
              .max(255, "Title must be under 255 characters")
              .describe("The title/name of the proposed task"),
            description: z
              .string()
              .optional()
              .describe("Optional detailed description of the task"),
            taskTypeName: z
              .string()
              .describe(
                "The name of the task type (e.g., 'SAT Preparation', 'Essay Writing')"
              ),
            categoryName: z
              .string()
              .describe(
                "The name of the category (e.g., 'Testing & Assessments', 'Application Process')"
              ),
            taskTypeId: z
              .string()
              .uuid("Invalid task type ID format")
              .describe("The ID of the task type for this task"),
            universityName: z
              .string()
              .optional()
              .describe(
                "Optional university name if task is related to a specific university"
              ),
            universityId: z
              .string()
              .uuid("Invalid university ID format")
              .optional()
              .describe(
                "Optional university ID if task is related to a specific university"
              ),
            dueDate: z
              .string()
              .optional()
              .describe(
                "Optional due date for the task in YYYY-MM-DD format ONLY (e.g., '2025-12-31'). Do NOT use ISO datetime format."
              ),
          }),
          execute: async ({
            title,
            description,
            taskTypeName,
            categoryName,
            taskTypeId,
            universityName,
            universityId,
            dueDate,
          }) => {
            try {
              // Check if user has premium access
              const isPremium =
                formattedUserData &&
                (formattedUserData as any).subscription?.isPremium === true;

              if (!isPremium) {
                return {
                  error:
                    "Task creation is a premium feature. Please upgrade your subscription to access the taskboard.",
                  requiresUpgrade: true,
                };
              }

              // Return structured data for the UI component
              return {
                type: "task_proposal",
                taskProposal: {
                  title,
                  description: description || undefined,
                  taskType: taskTypeName,
                  category: categoryName,
                  universityName: universityName || undefined,
                  dueDate: dueDate || undefined,
                  status: "Pending",
                  // Store these for later use when user confirms
                  _metadata: {
                    taskTypeId,
                    universityId: universityId || undefined,
                    dueDate: dueDate || undefined,
                  },
                },
                message: "Task proposal created. Awaiting user confirmation.",
              };
            } catch (error) {
              console.error("Unexpected error proposing task:", error);
              return {
                error: "An unexpected error occurred while proposing the task.",
              };
            }
          },
        }),

        createTask: tool({
          description:
            "Create a new task for the user in their taskboard. Only available for premium users.",
          parameters: z.object({
            title: z
              .string()
              .min(1, "Task title is required")
              .max(255, "Title must be under 255 characters")
              .describe("The title/name of the task"),
            description: z
              .string()
              .optional()
              .describe("Optional detailed description of the task"),
            taskTypeId: z
              .string()
              .uuid("Invalid task type ID format")
              .describe("The ID of the task type/category for this task"),
            universityId: z
              .string()
              .uuid("Invalid university ID format")
              .optional()
              .describe(
                "Optional university ID if task is related to a specific university"
              ),
            dueDate: z
              .string()
              .optional()
              .describe(
                "Optional due date for the task in YYYY-MM-DD format ONLY (e.g., '2025-12-31'). Do NOT use ISO datetime format."
              ),
          }),
          execute: async ({
            title,
            description,
            taskTypeId,
            universityId,
            dueDate,
          }) => {
            try {
              // Check if user has premium access (taskboard is premium-only)
              const isPremium =
                formattedUserData &&
                (formattedUserData as any).subscription?.isPremium === true;

              if (!isPremium) {
                return {
                  error:
                    "Task creation is a premium feature. Please upgrade your subscription to access the taskboard.",
                  requiresUpgrade: true,
                };
              }

              // Verify the task type exists
              console.log(
                "Attempting to create task with taskTypeId:",
                taskTypeId
              );

              const { data: taskTypeData, error: taskTypeError } =
                await tryCatch(
                  db
                    .select({
                      id: schema.taskTypes.id,
                      name: schema.taskTypes.name,
                      categoryName: schema.taskCategories.name,
                    })
                    .from(schema.taskTypes)
                    .leftJoin(
                      schema.taskCategories,
                      eq(schema.taskTypes.categoryId, schema.taskCategories.id)
                    )
                    .where(eq(schema.taskTypes.id, taskTypeId))
                    .limit(1)
                );

              if (taskTypeError) {
                console.error("Error verifying task type:", taskTypeError);
                return {
                  error:
                    "Database error while verifying task type. Please try again.",
                };
              }

              if (!taskTypeData || taskTypeData.length === 0) {
                console.error("Task type not found. Provided ID:", taskTypeId);

                // Get all available task types to help debug
                const { data: allTaskTypes } = await tryCatch(
                  db
                    .select({
                      id: schema.taskTypes.id,
                      name: schema.taskTypes.name,
                    })
                    .from(schema.taskTypes)
                    .limit(10)
                );

                console.log("Available task types (first 10):", allTaskTypes);

                return {
                  error: `Invalid task type ID. The ID "${taskTypeId}" does not exist in the database. Please call getTaskTypes first to get the current list of valid task type IDs, then use the exact ID from that response. Do not modify or reuse old IDs.`,
                  requiresTaskTypes: true,
                };
              }

              // If university ID is provided, verify it exists
              if (universityId) {
                const { data: universityData, error: universityError } =
                  await tryCatch(
                    db
                      .select({
                        id: schema.universities.id,
                        name: schema.universities.name,
                      })
                      .from(schema.universities)
                      .where(eq(schema.universities.id, universityId))
                      .limit(1)
                  );

                if (
                  universityError ||
                  !universityData ||
                  universityData.length === 0
                ) {
                  return {
                    error:
                      "Invalid university specified. Please choose a valid university.",
                  };
                }
              }

              // Create the task
              const taskId = randomUUID();
              const now = new Date().toISOString();

              const { data: newTask, error: createError } = await tryCatch(
                db
                  .insert(schema.tasks)
                  .values({
                    id: taskId,
                    title: title.trim(),
                    description: description?.trim() || null,
                    typeId: taskTypeId,
                    status: "pending",
                    assignedBy: session.user.id,
                    assignedTo: session.user.id,
                    universityId: universityId || null,
                    dueDate: dueDate || null,
                    createdAt: now,
                    updatedAt: now,
                  })
                  .returning()
              );

              if (createError) {
                console.error("Error creating task:", createError);
                return {
                  error: "Failed to create task. Please try again.",
                };
              }

              const taskType = taskTypeData[0];

              return {
                success: true,
                task: {
                  id: taskId,
                  title: title.trim(),
                  description: description?.trim() || null,
                  status: "pending",
                  taskType: {
                    name: taskType.name,
                    category: taskType.categoryName,
                  },
                  createdAt: now,
                },
                message: `Task "${title}" has been created successfully in your taskboard!`,
              };
            } catch (error) {
              console.error("Unexpected error creating task:", error);
              return {
                error: "An unexpected error occurred while creating the task.",
              };
            }
          },
        }),
      },

      onFinish: async ({ text, finishReason }) => {
        if (text && finishReason !== "tool-calls") {
          // Save the user's message (latest user message from the conversation)
          const lastUserMessage = coreMessages
            .slice()
            .reverse()
            .find((msg) => msg.role === "user");

          if (lastUserMessage) {
            let userContent = "";
            if (typeof lastUserMessage.content === "string") {
              userContent = lastUserMessage.content;
            } else if (Array.isArray(lastUserMessage.content)) {
              const textPart = lastUserMessage.content.find(
                (part) =>
                  typeof part === "object" && part !== null && "text" in part
              );
              userContent = textPart?.text || "";
            }

            if (userContent) {
              await saveMessage(userContent, "user", session.user.id);
            }
          }

          // Save the assistant's response
          await saveMessage(text, "bot", session.user.id);
        }
      },
    });

    return result.toDataStreamResponse({
      getErrorMessage: errorHandler,
    });
  } catch (e) {
    if (e instanceof GeminiRateLimitError) {
      console.warn("Gemini rate limit hit in /api/chat:", e.message);
      return new Response(
        JSON.stringify({
          error:
            "AI is currently handling too many requests. Please try again in a minute.",
        }),
        {
          status: 429,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    console.error("Unhandled error in POST /api/chat:", e);
    return new Response(JSON.stringify({ error: errorHandler(e) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
