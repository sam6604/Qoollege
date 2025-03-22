import type { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { fetchWithAuth } from "@/lib/api";
import type { UniversityRecommendation } from "@/types/recommendation";
import type { University } from "@/types/university";
import { systemInstruction } from "./sys-ins";

// Initialize Google Generative AI
const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey!);

const DB_ENDPOINT = process.env.NEXT_PUBLIC_API_URL + "/api/v1/ChatMessages/";
const RECOMMENDATIONS_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/recommendations/";
const UNIVERSITIES_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/universities";
const USERDATA_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/users/complete";

// Define the generative model configuration
const generationConfig = {
  temperature: 0.8,
  topP: 0.95,
  topK: 40,
  maxOutputTokens: 1024,
  responseMimeType: "text/plain",
};

// Helper function to safely access nested properties
const safeGet = <T, D>(accessor: () => T, defaultValue: D): T | D => {
  try {
    const value = accessor();
    return value !== undefined && value !== null ? value : defaultValue;
  } catch (e) {
    return defaultValue;
  }
};

export async function POST(request: NextRequest) {
  try {
    const { message, history } = await request.json();

    if (!message) {
      return new Response(JSON.stringify({ error: "Message is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Get the auth token from the request
    const backendToken = request.headers.get("Authorization")?.split(" ")[1];

    if (!backendToken) {
      return new Response(
        JSON.stringify({ error: "Authentication required" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const userData = fetchWithAuth(
      USERDATA_ENDPOINT,
      { method: "GET" },
      backendToken
    );

    // Format history properly for Gemini API
    const formattedHistory = [];

    if (history && history.length > 0) {
      // Start with the second message if the first one is from the model
      const startIdx = history[0].role === "model" ? 1 : 0;

      for (let i = startIdx; i < history.length; i += 2) {
        // Add user message if it's not empty
        if (
          i < history.length &&
          history[i].role === "user" &&
          history[i].parts &&
          history[i].parts.trim() !== ""
        ) {
          formattedHistory.push({
            role: "user",
            parts: [{ text: history[i].parts }],
          });

          // Add model response if available and not empty
          if (
            i + 1 < history.length &&
            history[i + 1].role === "model" &&
            history[i + 1].parts &&
            history[i + 1].parts.trim() !== ""
          ) {
            formattedHistory.push({
              role: "model",
              parts: [{ text: history[i + 1].parts }],
            });
          }
        }
      }
    }

    // Initialize the model with function declarations
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite",
      systemInstruction,
      generationConfig,
      tools: [
        {
          functionDeclarations: [
            {
              name: "get_recommendations",
              description:
                "Fetch personalized university recommendations for the student",
              parameters: {
                // @ts-ignore
                type: "OBJECT",
                properties: {
                  fetch: {
                    // @ts-ignore
                    type: "BOOLEAN",
                    description: "Set to true to fetch recommendations",
                  },
                },
                required: [],
              },
            },
            {
              name: "get_university_info",
              description:
                "Fetch information about a specific university by name",
              parameters: {
                // @ts-ignore
                type: "OBJECT",
                properties: {
                  universityName: {
                    // @ts-ignore
                    type: "STRING",
                    description:
                      "The name of the university to search for (full or partial name)",
                  },
                },
                required: ["universityName"],
              },
            },
          ],
        },
      ],
    });

    // Start a chat session
    const chatSession = model.startChat({
      history: formattedHistory,
    });

    // Create a streaming response
    const encoder = new TextEncoder();

    // Collect the complete response for database storage
    let completeResponse = "";

    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Send the user message to the model and get a response
          const result = await chatSession.sendMessage(message);

          // Check if the model wants to call any functions
          const functionCalls = result.response.functionCalls();

          // console.log(functionCalls);
          if (functionCalls && functionCalls.length > 0) {
            const functionCall = functionCalls[0];

            if (functionCall.name === "get_recommendations") {
              // Fetch recommendations using the new schema
              let recommendedUniversities: UniversityRecommendation[] = [];
              try {
                const response = await fetchWithAuth(
                  RECOMMENDATIONS_ENDPOINT,
                  { method: "GET" },
                  backendToken
                );

                if (!response.ok) {
                  const error = await response.json();
                  console.log(error);
                  throw new Error("Failed to fetch universities");
                }

                recommendedUniversities = await response.json();

                // Process the recommendations to create a simplified version for the model
                // Updated to match the new recommendation schema with safe property access
                const processedRecommendations = recommendedUniversities.map(
                  (rec) => ({
                    universityName: safeGet(
                      () => rec.university.universityName,
                      "Unknown University"
                    ),
                    classification: safeGet(
                      () => rec.classification,
                      "Unknown"
                    ), // Safety, Target, Reach, Dream
                    zone: safeGet(() => rec.zone, "unknown"), // green, yellow, orange, red
                    userScore: safeGet(() => rec.user_score, 0), // percentage match
                    minScore: safeGet(() => rec.min_score, 0),
                    maxScore: safeGet(() => rec.max_score, 0),
                    extraData: {
                      budgetMatch: safeGet(
                        () => rec.extra_data?.budgetMatch,
                        false
                      ),
                      locationMatch: safeGet(
                        () => rec.extra_data?.locationMatch,
                        false
                      ),
                      reasons: safeGet(() => rec.extra_data?.reason, []),
                      suggestions: safeGet(() => rec.extra_data?.suggest, []),
                    },
                    location: {
                      address: safeGet(
                        () => rec.university.location?.address,
                        "Address not available"
                      ),
                      urbanRural: safeGet(
                        () => rec.university.location?.urbanRural,
                        "Not specified"
                      ),
                      studentPopulation: safeGet(
                        () => rec.university.location?.studentPopulation,
                        0
                      ),
                    },
                    academics: {
                      majorOfferings: safeGet(
                        () => rec.university.admissions?.majorOfferings,
                        []
                      ),
                      departmentRankings: safeGet(
                        () => rec.university.admissions?.departmentRankings,
                        {}
                      ),
                      typeOfSchool: safeGet(
                        () => rec.university.academicData?.typeOfSchool,
                        "Not specified"
                      ),
                      graduationRate: safeGet(
                        () => rec.university.academicData?.graduationRate,
                        0
                      ),
                      acceptanceRate: safeGet(
                        () => rec.university.admissions?.acceptanceRate,
                        0
                      ),
                      testScores: {
                        satRange: safeGet(
                          () => rec.university.admissions?.satRange,
                          "Not available"
                        ),
                        actRange: safeGet(
                          () => rec.university.admissions?.actRange,
                          "Not available"
                        ),
                        avgGPA: safeGet(
                          () => rec.university.admissions?.avgGPA,
                          0
                        ),
                      },
                    },
                    financials: {
                      inStateTuition: safeGet(
                        () => rec.university.financialData?.inStateTuition,
                        0
                      ),
                      outOfStateTuition: safeGet(
                        () => rec.university.financialData?.outOfStateTuition,
                        0
                      ),
                      avgFinancialAid: safeGet(
                        () => rec.university.financialData?.avgFinancialAid,
                        0
                      ),
                      notableScholarships: safeGet(
                        () => rec.university.financialData?.notableScholarships,
                        []
                      ),
                    },
                    careerOutcomes: {
                      jobPlacementRate: safeGet(
                        () => rec.university.careerOutcomes?.jobPlacementRate,
                        0
                      ),
                      internshipOpportunities: safeGet(
                        () =>
                          rec.university.careerOutcomes
                            ?.internshipOpportunities,
                        "Not available"
                      ),
                    },
                    athletics: {
                      ncaaDivision: safeGet(
                        () =>
                          rec.university.extracurricularAthletics?.ncaaDivision,
                        "Not available"
                      ),
                      sportsPrograms: safeGet(
                        () =>
                          rec.university.extracurricularAthletics
                            ?.sportsClubPrograms,
                        []
                      ),
                    },
                    description: safeGet(() => {
                      const desc = rec.university.description;
                      return Array.isArray(desc) ? desc.join(" ") : desc;
                    }, "No description available"),
                    officialWebsite: safeGet(
                      () => rec.university.officialWebsite,
                      "#"
                    ),
                  })
                );

                // Send the function response back to the model
                const functionResponse = {
                  name: "get_recommendations",
                  response: {
                    recommendations: processedRecommendations,
                    count: processedRecommendations.length,
                  },
                };

                // Get a new response from the model with the recommendations data (streaming)
                const newResult = await chatSession.sendMessageStream([
                  {
                    functionResponse,
                  },
                ]);

                // Process the new response chunks
                for await (const chunk of newResult.stream) {
                  const text = chunk.text();
                  if (text) {
                    completeResponse += text;
                    controller.enqueue(encoder.encode(text));
                  }
                }
              } catch (error) {
                console.error(
                  "Error fetching recommended universities:",
                  error
                );

                // Send a failure response to the model
                const functionResponse = {
                  name: "get_recommendations",
                  response: {
                    error: "Failed to fetch universities",
                    recommendations: [],
                    count: 0,
                  },
                };

                // Get a new response from the model with the error data
                const newResult = await chatSession.sendMessageStream([
                  {
                    functionResponse,
                  },
                ]);

                // Process the error response
                for await (const chunk of newResult.stream) {
                  const text = chunk.text();
                  if (text) {
                    completeResponse += text;
                    controller.enqueue(encoder.encode(text));
                  }
                }
              }
            } else if (functionCall.name === "get_university_info") {
              // Get information about a specific university
              try {
                // Get the university name from the function call arguments
                const args = functionCall.args;
                //@ts-ignore
                const universityName = args.universityName;

                console.log(`Searching for university: ${universityName}`);

                // Fetch all universities
                const response = await fetchWithAuth(
                  UNIVERSITIES_ENDPOINT,
                  { method: "GET" },
                  backendToken
                );

                if (!response.ok) {
                  const error = await response.json();
                  console.log(error);
                  throw new Error("Failed to fetch universities");
                }

                const universities: University[] = await response.json();

                // Filter universities by name (case-insensitive partial match)
                const matchedUniversities = universities.filter((uni) =>
                  uni.universityName
                    .toLowerCase()
                    .includes(universityName.toLowerCase())
                );

                console.log(
                  `Found ${matchedUniversities.length} matching universities`
                );

                // Process the universities to create a simplified version for the model
                const processedUniversities = matchedUniversities.map(
                  (uni) => ({
                    universityName: safeGet(
                      () => uni.universityName,
                      "Unknown University"
                    ),
                    location: {
                      address: safeGet(
                        () => uni.location?.address,
                        "Address not available"
                      ),
                      urbanRural: safeGet(
                        () => uni.location?.urbanRural,
                        "Not specified"
                      ),
                      studentPopulation: safeGet(
                        () => uni.location?.studentPopulation,
                        0
                      ),
                    },
                    academics: {
                      majorOfferings: safeGet(
                        () => uni.admissions?.majorOfferings,
                        []
                      ),
                      departmentRankings: safeGet(
                        () => uni.admissions?.departmentRankings,
                        {}
                      ),
                      typeOfSchool: safeGet(
                        () => uni.academicData?.typeOfSchool,
                        "Not specified"
                      ),
                      graduationRate: safeGet(
                        () => uni.academicData?.graduationRate,
                        0
                      ),
                      acceptanceRate: safeGet(
                        () => uni.admissions?.acceptanceRate,
                        0
                      ),
                      testScores: {
                        satRange: safeGet(
                          () => uni.admissions?.satRange,
                          "Not available"
                        ),
                        actRange: safeGet(
                          () => uni.admissions?.actRange,
                          "Not available"
                        ),
                        avgGPA: safeGet(() => uni.admissions?.avgGPA, 0),
                      },
                    },
                    financials: {
                      inStateTuition: safeGet(
                        () => uni.financialData?.inStateTuition,
                        0
                      ),
                      outOfStateTuition: safeGet(
                        () => uni.financialData?.outOfStateTuition,
                        0
                      ),
                      avgFinancialAid: safeGet(
                        () => uni.financialData?.avgFinancialAid,
                        0
                      ),
                      notableScholarships: safeGet(
                        () => uni.financialData?.notableScholarships,
                        []
                      ),
                    },
                    careerOutcomes: {
                      jobPlacementRate: safeGet(
                        () => uni.careerOutcomes?.jobPlacementRate,
                        0
                      ),
                      internshipOpportunities: safeGet(
                        () => uni.careerOutcomes?.internshipOpportunities,
                        "Not available"
                      ),
                    },
                    athletics: {
                      ncaaDivision: safeGet(
                        () => uni.extracurricularAthletics?.ncaaDivision,
                        "Not available"
                      ),
                      sportsPrograms: safeGet(
                        () => uni.extracurricularAthletics?.sportsClubPrograms,
                        []
                      ),
                    },
                    description: safeGet(() => {
                      const desc = uni.description;
                      return Array.isArray(desc) ? desc.join(" ") : desc;
                    }, "No description available"),
                    officialWebsite: safeGet(() => uni.officialWebsite, "#"),
                  })
                );

                // Send the function response back to the model
                const functionResponse = {
                  name: "get_university_info",
                  response: {
                    universities: processedUniversities,
                    count: processedUniversities.length,
                    searchTerm: universityName,
                  },
                };

                // Get a new response from the model with the university data
                const newResult = await chatSession.sendMessageStream([
                  {
                    functionResponse,
                  },
                ]);

                // Process the new response chunks
                for await (const chunk of newResult.stream) {
                  const text = chunk.text();
                  if (text) {
                    completeResponse += text;
                    controller.enqueue(encoder.encode(text));
                  }
                }
              } catch (error) {
                console.error("Error fetching university information:", error);

                // Send a failure response to the model
                const functionResponse = {
                  name: "get_university_info",
                  response: {
                    error: "Failed to fetch university information",
                    universities: [],
                    count: 0,
                  },
                };

                // Get a new response from the model with the error data
                const newResult = await chatSession.sendMessageStream([
                  {
                    functionResponse,
                  },
                ]);

                // Process the error response
                for await (const chunk of newResult.stream) {
                  const text = chunk.text();
                  if (text) {
                    completeResponse += text;
                    controller.enqueue(encoder.encode(text));
                  }
                }
              }
            }
          } else {
            // For responses that don't require function calling, stream directly
            const streamResponse = await chatSession.sendMessageStream(message);

            for await (const chunk of streamResponse.stream) {
              const text = chunk.text();
              if (text) {
                completeResponse += text;
                controller.enqueue(encoder.encode(text));
              }
            }
          }

          // Only after we have the complete response, store both messages in the database
          try {
            // First store the user's message
            await fetchWithAuth(
              DB_ENDPOINT,
              {
                method: "POST",
                body: JSON.stringify({
                  content: message,
                  sender: "user",
                }),
              },
              backendToken
            );

            // Then store the bot's response
            await fetchWithAuth(
              DB_ENDPOINT,
              {
                method: "POST",
                body: JSON.stringify({
                  content: completeResponse,
                  sender: "bot",
                }),
              },
              backendToken
            );
          } catch (dbError) {
            console.error("Error storing messages in database:", dbError);
          }

          controller.close();
        } catch (error) {
          console.error("Error in stream:", error);
          controller.error(error);
        }
      },
    });

    // Return the stream as a response
    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Error processing chat request:", error);
    return new Response(
      JSON.stringify({ error: "Failed to process request" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
