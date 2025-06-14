import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { streamText, tool, convertToCoreMessages, type CoreMessage } from "ai";
import { z } from "zod";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch"; // [^5]
import type { NextRequest } from "next/server";
import { systemInstruction } from "./sys-ins";
import type { RecommendationResponse } from "@/types/recommendation";
import type { University } from "@/types/university";

export const maxDuration = 60;

const DB_ENDPOINT = process.env.NEXT_PUBLIC_API_URL + "/api/v1/ChatMessages/";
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
  apiKey: apiKey || "fallback_or_error_key",
});
const model = google.chat("models/gemini-1.5-flash-latest");

function errorHandler(error: unknown): string {
  if (error == null) {
    return "Unknown error occurred.";
  }
  if (typeof error === "string") {
    return error;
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
  } catch (e) {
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

export async function POST(request: NextRequest) {
  console.log("\n--- NEW API CALL TO /api/chat ---"); // Log start of any call

  if (!process.env.GEMINI_API_KEY) {
    console.error("[API Setup] GEMINI_API_KEY is not set during request.");
    return new Response(
      JSON.stringify({ error: "Server configuration error: Missing API key." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const requestBody = await request.json();
  console.log("[API Call] Request body:", JSON.stringify(requestBody, null, 2)); // Log the entire request body

  const { messages: currentMessages, userId, token } = requestBody; // Destructure after logging

  const authToken = token;
  if (!authToken) {
    console.error("[Auth] Authentication token missing.");
    return new Response(JSON.stringify({ error: "Authentication required" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let formattedUserData: object | null = null;
  // ... (rest of your user data fetching logic remains the same) ...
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

  let dynamicSystemInstruction = systemInstruction;
  if (formattedUserData) {
    dynamicSystemInstruction = `${systemInstruction}\n\nUser Information:\n${JSON.stringify(
      formattedUserData,
      null,
      2
    )}\n\nUse the above information about the user to provide personalized responses. Reference their interests, educational background, and preferences when relevant. If user data fetching failed, acknowledge that you might not have their full profile.`;
  }

  const coreMessages: CoreMessage[] = convertToCoreMessages(currentMessages);
  console.log(
    "[Core Messages] Processed messages for LLM:",
    JSON.stringify(coreMessages, null, 2)
  );

  try {
    const result = await streamText({
      model: model,
      system: dynamicSystemInstruction,
      messages: coreMessages, // This will contain tool results in the second call
      tools: {
        getRecommendations: tool({
          /* ... your tool definition ... */
          description:
            "Fetch personalized university recommendations for the student. Call this if the user asks for recommendations or seems to be looking for university suggestions.",
          parameters: z.object({
            // No specific parameters needed from the user for this version
          }),
          execute: async () => {
            const { data: response, error } = await tryCatch(
              // [^5]
              fetchWithAuth(
                RECOMMENDATIONS_ENDPOINT,
                { method: "POST", body: JSON.stringify({}) }, // Ensure body is valid JSON if required by backend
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
                  "I encountered an issue while trying to fetch your recommendations. Please try again later.",
              };
            }
            const { data: recData, error: jsonError } =
              await tryCatch<RecommendationResponse>(response.json()); // [^5]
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

            return {
              status: recData.status,
              recommendations: recData.recommendations.slice(0, 5).map((r) => ({
                name: r.university.name,
                classification: r.classification,
                reasons: r.extra_data.reason,
              })),
              count: recData.recommendations.length,
              userProfileSummary: formattedUserData
                ? {
                    name: (formattedUserData as any).basicInfo?.name,
                    interests: (formattedUserData as any).interests,
                  }
                : { note: "User profile summary unavailable." },
            };
          },
        }),
        getUniversityInfo: tool({
          /* ... your tool definition from previous correct version ... */
          description:
            "Fetch information about a specific university by its name. Use this if the user asks for details about a particular university.",
          parameters: z.object({
            universityName: z
              .string()
              .min(3, "University name must be at least 3 characters.")
              .describe(
                "The full or partial name of the university to search for."
              ),
          }),
          execute: async ({ universityName }) => {
            console.log(
              `[Tool: getUniversityInfo] Called for university: "${universityName}"`
            );
            if (!universityName || universityName.trim().length < 3) {
              console.log(
                "[Tool: getUniversityInfo] University name too short."
              );
              return {
                error:
                  "Please provide a more specific university name (at least 3 characters).",
              };
            }
            const searchParams = new URLSearchParams({
              name_search: universityName,
              limit: "1",
            });
            console.log(
              `[Tool: getUniversityInfo] Searching with params: ${searchParams.toString()}`
            );
            const { data: searchResponse, error: searchError } = await tryCatch(
              fetchWithAuth(
                `${UNIVERSITIES_ENDPOINT}?${searchParams.toString()}`,
                { method: "GET" },
                authToken
              )
            );
            if (searchError || !searchResponse?.ok) {
              const status = searchResponse?.status;
              console.error(
                `[Tool: getUniversityInfo] Error searching university. Status: ${status}`,
                searchError
              );
              return {
                error: `I encountered an issue while searching for "${universityName}". ${
                  status ? `(Status: ${status})` : ""
                }`,
              };
            }
            console.log(
              "[Tool: getUniversityInfo] Search API call successful."
            );
            let searchData;
            try {
              searchData = await searchResponse.json();
            } catch (jsonParseError) {
              console.error(
                "[Tool: getUniversityInfo] Error parsing search response JSON:",
                jsonParseError
              );
              return {
                error: `I received an unreadable response while searching for "${universityName}".`,
              };
            }
            if (!searchData.results || searchData.results.length === 0) {
              console.log(
                `[Tool: getUniversityInfo] No university found matching "${universityName}".`
              );
              return {
                message: `I couldn't find any university matching the name "${universityName}". Please check the spelling or try a different name.`,
              };
            }
            console.log(
              `[Tool: getUniversityInfo] Found university: ${searchData.results[0].name}, ID: ${searchData.results[0].id}`
            );
            const universityId = searchData.results[0].id;
            const universityDisplayName =
              searchData.results[0].name || universityName;
            console.log(
              `[Tool: getUniversityInfo] Fetching details for ID: ${universityId}`
            );
            const { data: detailResponse, error: detailError } = await tryCatch(
              fetchWithAuth(
                `${UNIVERSITY_DETAIL_ENDPOINT}${universityId}/`,
                { method: "GET" },
                authToken
              )
            );
            if (detailError || !detailResponse?.ok) {
              const status = detailResponse?.status;
              console.error(
                `[Tool: getUniversityInfo] Error fetching university details. Status: ${status}`,
                detailError
              );
              return {
                error: `I found ${universityDisplayName}, but couldn't fetch its details right now. ${
                  status ? `(Status: ${status})` : ""
                }`,
              };
            }
            console.log(
              "[Tool: getUniversityInfo] Detail API call successful."
            );
            let uniDetail;
            try {
              uniDetail = (await detailResponse.json()) as University;
            } catch (jsonParseError) {
              console.error(
                "[Tool: getUniversityInfo] Error parsing detail response JSON:",
                jsonParseError
              );
              return {
                error: `I received unreadable details for ${universityDisplayName}.`,
              };
            }
            console.log(
              "[Tool: getUniversityInfo] Successfully parsed university details."
            );
            const toolResultObject = {
              name: uniDetail.name,
              location: `${uniDetail.location?.city || "N/A"}, ${
                uniDetail.location?.state || "N/A"
              }`,
              description:
                uniDetail.description?.substring(0, 150) +
                  (uniDetail.description && uniDetail.description.length > 150
                    ? "..."
                    : "") || "No detailed description available.", // Further shortened description
              admissionRate:
                uniDetail.academics?.admission_rate ?? "Not available",
              tuitionInState:
                uniDetail.academics?.tuition?.in_state ?? "Not available",
              website: uniDetail.website ?? "Not available",
              keyPrograms:
                uniDetail.programs.map((p) => p.title).join(", ") ||
                "Not specified", // Further simplified
            };
            console.log(
              "[Tool: getUniversityInfo] Returning object to LLM:",
              JSON.stringify(toolResultObject, null, 2)
            ); // Log the object
            return toolResultObject;
          },
        }),
      },
      onFinish: async ({
        text,
        toolCalls,
        toolResults,
        finishReason,
        usage,
      }) => {
        console.log("\n--- STREAMTEXT ONFINISH ---");
        console.log("[onFinish] Callback started.");
        console.log("[onFinish] Finish Reason:", finishReason);
        console.log("[onFinish] Usage:", JSON.stringify(usage, null, 2));
        console.log(
          "[onFinish] Tool Calls (from this turn):",
          JSON.stringify(toolCalls, null, 2)
        );
        console.log(
          "[onFinish] Tool Results (from this turn):",
          JSON.stringify(toolResults, null, 2)
        );
        console.log("[onFinish] Final generated text (this turn):", text);

        if (text) {
          // This 'text' is the LLM's textual response after processing tool results (if any)
          console.log("[onFinish] Attempting to save messages to DB.");
          // Saving user message is tricky here as onFinish runs for each LLM response part.
          // The user message that triggered this might be further up the coreMessages.
          // It's generally better to save user messages immediately on the client or on first API receipt.
          // For now, we focus on saving the assistant's text response.

          console.log("[onFinish] Saving assistant message:", text);
          const { error: assistantMsgError } = await tryCatch(
            fetchWithAuth(
              DB_ENDPOINT,
              {
                method: "POST",
                body: JSON.stringify({
                  content: text,
                  sender: "bot",
                  user_id: userId,
                }),
              },
              authToken
            )
          );
          if (assistantMsgError) {
            console.error(
              "[onFinish] Failed to save assistant message:",
              assistantMsgError
            );
          } else {
            console.log("[onFinish] Assistant message saved successfully.");
          }
        } else if (finishReason === "tool-calls") {
          console.log(
            "[onFinish] LLM responded with tool calls. No text to save for this turn. Waiting for next roundtrip."
          );
        } else {
          console.log(
            "[onFinish] No final text generated by LLM for other reasons or stream ended."
          );
        }
        console.log("[onFinish] Callback finished.");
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
