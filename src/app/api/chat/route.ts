import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { streamText, tool, convertToCoreMessages, APICallError } from "ai";
import { z } from "zod";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import type { NextRequest } from "next/server";
import { systemInstruction } from "./sys-ins";
import type { RecommendationResponse } from "@/types/recommendation";
import type { University } from "@/types/university";

export const maxDuration = 60;

const DB_ENDPOINT = process.env.NEXT_PUBLIC_API_URL + "/api/v1/chat-messages/";
const RECOMMENDATIONS_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL +
  "/api/v1/recommendations/get-latest-recommendation";
const UNIVERSITIES_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/university/filter";
const UNIVERSITY_DETAIL_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/university/";
const USERDATA_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/users/complete";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("GEMINI_API_KEY is not set");
}

const google = createGoogleGenerativeAI({
  apiKey: apiKey || "fallback_key",
});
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
    return error.message
  };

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
      name: `${safeGet(() => userData.first_name, "")} ${safeGet(
        () => userData.last_name,
        ""
      )}`.trim(),
      email: safeGet(() => userData.email, ""),
      about: safeGet(() => userData.about, ""),
      dateOfBirth: safeGet(() => userData.date_of_birth, ""),
      gender: safeGet(() => userData.gender, ""),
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

    return { basicInfo, education, interests };
  } catch (e) {
    console.error("Error formatting user data:", e);
    return { error: "Could not format user data." };
  }
};

async function saveMessage(
  content: string,
  sender: "user" | "bot",
  authToken: string
) {
  try {
    const { error } = await tryCatch(
      fetchWithAuth(
        DB_ENDPOINT,
        {
          method: "POST",
          body: JSON.stringify({ content, sender }),
        },
        authToken
      )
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
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not set");
    return new Response(
      JSON.stringify({ error: "Server configuration error: Missing API key." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const requestBody = await request.json();
  const { messages: currentMessages, userId, token } = requestBody;

  const authToken = request.headers.get("Authorization")?.split(" ")[1];
  if (!authToken) {
    console.error("Authentication token missing");
    return new Response(JSON.stringify({ error: "Authentication required" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Fetch user data
  let formattedUserData: object | null = null;
  const { data: userDataResponse, error: userDataFetchError } = await tryCatch(
    fetchWithAuth(USERDATA_ENDPOINT, { method: "GET" }, authToken)
  );

  if (userDataResponse?.ok) {
    const { data: userData, error: userDataJsonError } = await tryCatch(
      userDataResponse.json()
    );

    if (userData && !userDataJsonError) {
      formattedUserData = formatUserDataForAI(userData);
    } else {
      console.error("Failed to parse user data:", userDataJsonError);
      formattedUserData = { note: "User data could not be fully loaded." };
    }
  } else {
    console.error(
      "Failed to fetch user data:",
      userDataFetchError || `Status: ${userDataResponse?.status}`
    );
    formattedUserData = { note: "User data could not be fetched." };
  }

  // Prepare system instruction with user data
  let dynamicSystemInstruction = systemInstruction;
  if (formattedUserData) {
    dynamicSystemInstruction = `${systemInstruction}\n\nUser Information:\n${JSON.stringify(
      formattedUserData,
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
            const { data: response, error } = await tryCatch(
              fetchWithAuth(
                RECOMMENDATIONS_ENDPOINT,
                { method: "POST", body: JSON.stringify({}) },
                authToken
              )
            );

            if (error || !response?.ok) {
              console.error(
                "Error fetching recommendations:",
                error || `Status: ${response?.status}`
              );
              return {
                status: "error",
                message:
                  "I encountered an issue while fetching your recommendations. Please try again later.",
              };
            }

            const { data: recData, error: jsonError } =
              await tryCatch<RecommendationResponse>(response.json());

            if (jsonError || !recData) {
              console.error(
                "Error parsing recommendations response:",
                jsonError
              );
              return {
                status: "error",
                message: "Failed to parse recommendation data.",
              };
            }

            // Return structured data that can be parsed for UI components
            const structuredData = {
              type: "university_recommendations",
              data: {
                recommendations: recData.recommendations
                  .slice(0, 5)
                  .map((r) => ({
                    id: r.university.unid || (r.university as any).id,
                    name: r.university.name,
                    location: (r.university as any).location
                      ? `${(r.university as any).location.city}, ${
                          (r.university as any).location.state
                        }`
                      : "Location not specified",
                    classification: r.classification,
                    reasons: r.extra_data.reason,
                    admissionRate: r.university.academics?.admission_rate,
                    tuition: r.university.academics?.tuition?.in_state,
                    programs: (r.university as any).programs
                      ? (r.university as any).programs
                          .slice(0, 3)
                          .map((p: any) => p.title)
                      : [],
                    matchScore: r.user_score,
                    website: r.university.website,
                  })),
                profileSummary: formattedUserData
                  ? {
                      name: (formattedUserData as any).basicInfo?.name,
                      interests: (formattedUserData as any).interests,
                    }
                  : null,
              },
            };

            return {
              status: recData.status,
              count: recData.recommendations.length,
              structuredData:
                "```recommendations\n" +
                JSON.stringify(structuredData, null, 2) +
                "\n```",
              ...structuredData.data, // Also return the raw data for AI processing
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

            const searchParams = new URLSearchParams({
              name_search: universityName,
              limit: "1",
            });

            const { data: searchResponse, error: searchError } = await tryCatch(
              fetchWithAuth(
                `${UNIVERSITIES_ENDPOINT}?${searchParams.toString()}`,
                { method: "GET" },
                authToken
              )
            );

            if (searchError || !searchResponse?.ok) {
              console.error("Error searching university:", searchError);
              return {
                error: `I encountered an issue while searching for "${universityName}". Please try again.`,
              };
            }

            let searchData;
            try {
              searchData = await searchResponse.json();
            } catch (jsonParseError) {
              console.error("Error parsing search response:", jsonParseError);
              return {
                error: `I received an unreadable response while searching for "${universityName}".`,
              };
            }

            if (!searchData.results || searchData.results.length === 0) {
              return {
                message: `I couldn't find any university matching "${universityName}". Please check the spelling or try a different name.`,
              };
            }

            const universityId = searchData.results[0].id;
            const universityDisplayName =
              searchData.results[0].name || universityName;

            const { data: detailResponse, error: detailError } = await tryCatch(
              fetchWithAuth(
                `${UNIVERSITY_DETAIL_ENDPOINT}${universityId}/`,
                { method: "GET" },
                authToken
              )
            );

            if (detailError || !detailResponse?.ok) {
              console.error("Error fetching university details:", detailError);
              return {
                error: `I found ${universityDisplayName}, but couldn't fetch its details right now. Please try again.`,
              };
            }

            let uniDetail;
            try {
              uniDetail = (await detailResponse.json()) as University;
            } catch (jsonParseError) {
              console.error("Error parsing detail response:", jsonParseError);
              return {
                error: `I received unreadable details for ${universityDisplayName}.`,
              };
            }

            // Return structured data for UI components
            const universityData = {
              id: (uniDetail as any).unid || (uniDetail as any).id,
              name: uniDetail.name,
              location: `${uniDetail.location?.city || "N/A"}, ${
                uniDetail.location?.state || "N/A"
              }`,
              description:
                uniDetail.description?.substring(0, 300) +
                  (uniDetail.description && uniDetail.description.length > 300
                    ? "..."
                    : "") || "No detailed description available.",
              admissionRate: uniDetail.academics?.admission_rate,
              tuitionInState: uniDetail.academics?.tuition?.in_state,
              tuitionOutOfState: uniDetail.academics?.tuition?.out_of_state,
              website:
                uniDetail.website !== "Not available"
                  ? uniDetail.website
                  : undefined,
              keyPrograms:
                uniDetail.programs
                  ?.slice(0, 5)
                  .map((p) => p.title)
                  .join(", ") || "Not specified",
              studentBody: (uniDetail.academics as any)?.student_body_size,
            };

            const structuredData = {
              type: "university_info",
              data: { university: universityData },
            };

            return {
              structuredData:
                "```university\n" +
                JSON.stringify(structuredData, null, 2) +
                "\n```",
              ...universityData, // Also return the raw data for AI processing
            };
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
              await saveMessage(userContent, "user", authToken);
            }
          }

          // Save the assistant's response
          await saveMessage(text, "bot", authToken);
        }
      },
    });

    return result.toDataStreamResponse({
      getErrorMessage: errorHandler,
    });
  } catch (e) {
    console.error("Unhandled error in POST /api/chat:", e);
    return new Response(JSON.stringify({ error: errorHandler(e) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
