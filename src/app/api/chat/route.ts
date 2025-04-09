import type { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { fetchWithAuth } from "@/lib/api";
import type {
  UniversityRecommendation,
  RecommendationResponse,
} from "@/types/recommendation";
import type { University } from "@/types/university";
import { systemInstruction } from "./sys-ins";

// Initialize Google Generative AI
const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey!);

const DB_ENDPOINT = process.env.NEXT_PUBLIC_API_URL + "/api/v1/ChatMessages/";
const RECOMMENDATIONS_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL +
  "/api/v1/recommendations/get-latest-recommendation";
const UNIVERSITIES_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL +
  "/api/v1/universities_v1/universities/filter";
const UNIVERSITY_DETAIL_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/universities_v1/";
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

// Helper function to format user data for the AI model
const formatUserDataForAI = (userData: any) => {
  if (!userData) return null;

  try {
    // Extract basic user information
    const basicInfo = {
      name: `${safeGet(() => userData.first_name, "")} ${safeGet(
        () => userData.last_name,
        ""
      )}`,
      email: safeGet(() => userData.email, ""),
      about: safeGet(() => userData.about, ""),
      dateOfBirth: safeGet(() => userData.date_of_birth, ""),
      gender: safeGet(() => userData.gender, ""),
    };

    // Extract education information
    const education = safeGet(() => userData.educations, []).map(
      (edu: any) => ({
        highschool: safeGet(() => edu.highschool.name, "Unknown School"),
        location: `${safeGet(() => edu.highschool.city, "")}, ${safeGet(
          () => edu.highschool.state,
          ""
        )}`,
        graduationYear: safeGet(() => edu.graduation_year, ""),
        gpa: safeGet(() => edu.cgpa, ""),
        sat: safeGet(() => edu.sat, null),
        act: safeGet(() => edu.act, null),
        currentlyStudying: safeGet(() => edu.currently_studying, false),
      })
    );

    // Extract interests
    const interests = safeGet(() => userData.user_interests, [])
      .map((interest: any) => safeGet(() => interest.interest.name, ""))
      .filter(Boolean);

    // Extract work experience
    const workExperience = safeGet(() => userData.works, []).map(
      (work: any) => ({
        jobTitle: safeGet(() => work.job_title, ""),
        employer: safeGet(() => work.employer, ""),
        startDate: safeGet(() => work.start_date, ""),
        endDate: safeGet(() => work.end_date, ""),
        currentlyWorking: safeGet(() => work.currently_working, false),
        description: safeGet(() => work.job_description, ""),
      })
    );

    // Parse and extract preferences
    let preferences = {};
    try {
      const preferenceString = safeGet(() => userData.preference, "{}");
      const parsedPreferences =
        typeof preferenceString === "string"
          ? JSON.parse(preferenceString)
          : preferenceString;

      preferences = {
        geography: {
          state: safeGet(() => parsedPreferences.geography?.state, ""),
          urbanRural: safeGet(
            () => parsedPreferences.geography?.urbanRural,
            ""
          ),
          localAmenities: safeGet(
            () => parsedPreferences.geography?.localAmenities,
            []
          ),
          campusSize: safeGet(
            () => parsedPreferences.geography?.campusSize,
            ""
          ),
        },
        academics: {
          majors: safeGet(() => parsedPreferences.academics?.major, []),
        },
        financialData: {
          budget: safeGet(() => parsedPreferences.financialData?.budget, 0),
          scholarships: safeGet(
            () => parsedPreferences.financialData?.scholarships,
            false
          ),
        },
        campusFacilities: {
          dormFacilities: safeGet(
            () => parsedPreferences.campusFacilities?.dormFacilities,
            false
          ),
          cafeteria: safeGet(
            () => parsedPreferences.campusFacilities?.cafeteria,
            false
          ),
          library: safeGet(
            () => parsedPreferences.campusFacilities?.library,
            false
          ),
          commuteServices: safeGet(
            () => parsedPreferences.campusFacilities?.commuteServices,
            false
          ),
          labFacilities: safeGet(
            () => parsedPreferences.campusFacilities?.labfacilities,
            []
          ),
        },
        athletics: {
          professional: safeGet(
            () => parsedPreferences.athletics?.professional,
            []
          ),
          general: safeGet(() => parsedPreferences.athletics?.general, []),
        },
        demographic: {
          genderParticipation: safeGet(
            () => parsedPreferences.Demographic?.genderParticipation,
            ""
          ),
        },
      };
    } catch (e) {
      console.error("Error parsing preferences:", e);
    }

    return {
      basicInfo,
      education,
      interests,
      workExperience,
      preferences,
    };
  } catch (e) {
    console.error("Error formatting user data:", e);
    return null;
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

    // Fetch user data
    const userDataResponse = await fetchWithAuth(
      USERDATA_ENDPOINT,
      { method: "GET" },
      backendToken
    );

    let userData = null;
    let formattedUserData = null;

    if (userDataResponse.ok) {
      userData = await userDataResponse.json();
      formattedUserData = formatUserDataForAI(userData);
    } else {
      console.error(
        "Failed to fetch user data:",
        await userDataResponse.text()
      );
    }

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

    // Create enhanced system instruction with user data
    let enhancedSystemInstruction = systemInstruction;

    if (formattedUserData) {
      // Add user context to the system instruction
      enhancedSystemInstruction = `${systemInstruction}\n\nUser Information:\n${JSON.stringify(
        formattedUserData,
        null,
        2
      )}\n\nUse the above information about the user to provide personalized responses. Reference their interests, educational background, and preferences when relevant to the conversation. Don't explicitly mention that you have this data unless the user asks about it. If the preferences are not available, ask the user to provide them.`;
    }

    // Initialize the model with function declarations
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite",
      systemInstruction: enhancedSystemInstruction,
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
          // Prepare the message with user context for first-time users
          let enhancedMessage = message;

          // If this is the first message and we have user data, enhance the context
          if (formattedHistory.length === 0 && formattedUserData) {
            // We don't modify the actual message to avoid confusion, but we add context for the AI
            const userContext = `I'm ${
              formattedUserData.basicInfo.name
            }, a student interested in ${formattedUserData.interests.join(
              ", "
            )}. My question is: ${message}`;
            enhancedMessage = userContext;
          }

          // Send the user message to the model and get a response
          const result = await chatSession.sendMessage(enhancedMessage);

          // Check if the model wants to call any functions
          const functionCalls = result.response.functionCalls();

          console.log(functionCalls);
          if (functionCalls && functionCalls.length > 0) {
            const functionCall = functionCalls[0];

            if (functionCall.name === "get_recommendations") {
              // Fetch recommendations using the updated schema
              try {
                const response = await fetchWithAuth(
                  RECOMMENDATIONS_ENDPOINT,
                  { method: "POST" },
                  backendToken
                );

                if (!response.ok) {
                  const error = await response.json();
                  console.log(error);
                  throw new Error("Failed to fetch recommendations");
                }

                const recommendationsData: RecommendationResponse =
                  await response.json();

                // Check if recommendations are available
                if (
                  recommendationsData.status !== "completed" ||
                  recommendationsData.recommendations.length === 0
                ) {
                  // Handle case where recommendations are not ready or empty
                  const functionResponse = {
                    name: "get_recommendations",
                    response: {
                      status: recommendationsData.status,
                      recommendations: [],
                      count: 0,
                      message:
                        recommendationsData.status === "none"
                          ? "No recommendations available. Please complete your profile."
                          : recommendationsData.status === "processing"
                          ? "Your recommendations are being processed. Please check back later."
                          : "No matching universities found for your profile.",
                      userProfile: formattedUserData,
                    },
                  };

                  // Get a new response from the model with the status data
                  const newResult = await chatSession.sendMessageStream([
                    { functionResponse },
                  ]);

                  // Process the response
                  for await (const chunk of newResult.stream) {
                    const text = chunk.text();
                    if (text) {
                      completeResponse += text;
                      controller.enqueue(encoder.encode(text));
                    }
                  }

                  return;
                }

                // Process the recommendations to create a simplified version for the model
                const processedRecommendations =
                  recommendationsData.recommendations.map((rec) => ({
                    universityName: safeGet(
                      () => rec.university.name,
                      "Unknown University"
                    ),
                    id: safeGet(() => rec.university_id, ""),
                    classification: safeGet(() => rec.classification, null),
                    zone: safeGet(() => rec.zone, null),
                    userScore: safeGet(() => rec.user_score, 0),
                    maxScore: safeGet(() => rec.max_score, 0),
                    minScore: safeGet(() => rec.min_score, 0),
                    acceptanceRate: safeGet(() => rec.acceptance_rate, 0),
                    extraData: {
                      budgetMatch: safeGet(
                        () => rec.extra_data.budget_match,
                        false
                      ),
                      locationMatch: safeGet(
                        () => rec.extra_data.location_match,
                        false
                      ),
                      reasons: safeGet(() => rec.extra_data.reason, []),
                      suggestions: safeGet(() => rec.extra_data.suggest, []),
                      userAthleticScore: safeGet(
                        () => rec.extra_data.user_athletic_score,
                        0
                      ),
                    },
                    university: {
                      name: safeGet(
                        () => rec.university.name,
                        "Unknown University"
                      ),
                      ownership: safeGet(
                        () => rec.university.academic.ownership,
                        ""
                      ),
                      tuition: {
                        inState: safeGet(
                          () => rec.university.academic.tuition.in_state,
                          0
                        ),
                        outOfState: safeGet(
                          () => rec.university.academic.tuition.out_of_state,
                          0
                        ),
                      },
                      admissionRate: safeGet(
                        () => rec.university.academic.admission_rate,
                        0
                      ),
                      graduationRate: safeGet(
                        () => rec.university.academic.graduation_rate,
                        0
                      ),
                      testScores: {
                        sat: {
                          min: safeGet(
                            () => rec.university.admissions.SAT.min,
                            0
                          ),
                          max: safeGet(
                            () => rec.university.admissions.SAT.max,
                            0
                          ),
                          average: safeGet(
                            () => rec.university.admissions.SAT.average,
                            0
                          ),
                          percentile25: safeGet(
                            () => rec.university.admissions.SAT["25th"],
                            0
                          ),
                          percentile50: safeGet(
                            () => rec.university.admissions.SAT["50th"],
                            0
                          ),
                          percentile75: safeGet(
                            () => rec.university.admissions.SAT["75th"],
                            0
                          ),
                        },
                        act: {
                          min: safeGet(
                            () => rec.university.admissions.ACT.min,
                            0
                          ),
                          max: safeGet(
                            () => rec.university.admissions.ACT.max,
                            0
                          ),
                          average: safeGet(
                            () => rec.university.admissions.ACT.average,
                            0
                          ),
                          percentile25: safeGet(
                            () => rec.university.admissions.ACT["25th"],
                            0
                          ),
                          percentile50: safeGet(
                            () => rec.university.admissions.ACT["50th"],
                            0
                          ),
                          percentile75: safeGet(
                            () => rec.university.admissions.ACT["75th"],
                            0
                          ),
                        },
                        gpa: {
                          min: safeGet(
                            () => rec.university.admissions.CGPA.min,
                            0
                          ),
                          max: safeGet(
                            () => rec.university.admissions.CGPA.max,
                            0
                          ),
                          average: safeGet(
                            () => rec.university.admissions.CGPA.average,
                            0
                          ),
                        },
                      },
                      testOptional: safeGet(
                        () => rec.university.admissions.optional,
                        false
                      ),
                      applicationDeadlines: {
                        earlyAction: safeGet(
                          () => rec.university.academic.deadlines.early_action,
                          ""
                        ),
                        regular: safeGet(
                          () => rec.university.academic.deadlines.regular,
                          ""
                        ),
                        transfer: safeGet(
                          () => rec.university.academic.deadlines.transfer,
                          ""
                        ),
                      },
                    },
                  }));

                // Send the function response back to the model
                const functionResponse = {
                  name: "get_recommendations",
                  response: {
                    status: recommendationsData.status,
                    recommendations: processedRecommendations,
                    count: processedRecommendations.length,
                    userProfile: formattedUserData,
                  },
                };

                // Get a new response from the model with the recommendations data (streaming)
                const newResult = await chatSession.sendMessageStream([
                  { functionResponse },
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
                  { functionResponse },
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

                // Fetch universities matching the name
                const searchParams = new URLSearchParams();
                searchParams.append("name_search", universityName);
                searchParams.append("limit", "5"); // Limit to 5 results

                const response = await fetchWithAuth(
                  `${UNIVERSITIES_ENDPOINT}?${searchParams.toString()}`,
                  { method: "GET" },
                  backendToken
                );

                if (!response.ok) {
                  const error = await response.json();
                  console.log(error);
                  throw new Error("Failed to fetch universities");
                }

                const universitiesData = await response.json();
                const matchedUniversities = universitiesData.results || [];

                console.log(
                  `Found ${matchedUniversities.length} matching universities`
                );

                // If we have matches, fetch detailed information for the first match
                let detailedUniversity = null;
                if (matchedUniversities.length > 0) {
                  const detailResponse = await fetchWithAuth(
                    `${UNIVERSITY_DETAIL_ENDPOINT}${matchedUniversities[0].id}`,
                    { method: "GET" },
                    backendToken
                  );

                  if (detailResponse.ok) {
                    detailedUniversity = await detailResponse.json();
                  }
                }

                // Process the university data for the model
                const processedUniversities = matchedUniversities.map(
                  (uni: any) => ({
                    id: safeGet(() => uni.id, ""),
                    name: safeGet(() => uni.name, "Unknown University"),
                    type: safeGet(() => uni.type, ""),
                    location: {
                      city: safeGet(() => uni.location.city, ""),
                      state: safeGet(() => uni.location.state, ""),
                    },
                    admissionRate: safeGet(() => uni.admission_rate, 0),
                    graduationRate: safeGet(() => uni.graduation_rate, 0),
                    testScores: {
                      sat: {
                        min: safeGet(() => uni.sat_scores.min, 0),
                        max: safeGet(() => uni.sat_scores.max, 0),
                        average: safeGet(() => uni.sat_scores.average, 0),
                      },
                      act: {
                        min: safeGet(() => uni.act_scores.min, 0),
                        max: safeGet(() => uni.act_scores.max, 0),
                        average: safeGet(() => uni.act_scores.average, 0),
                      },
                    },
                    inStateTuition: safeGet(() => uni.in_state_tuition, 0),
                    website: safeGet(() => uni.website, ""),
                  })
                );

                // Add detailed information if available
                let detailedInfo = null;
                if (detailedUniversity) {
                  detailedInfo = {
                    description: safeGet(
                      () => detailedUniversity.description,
                      ""
                    ),
                    contact: {
                      phone: safeGet(
                        () => detailedUniversity.contact.phone,
                        ""
                      ),
                      email: safeGet(
                        () => detailedUniversity.contact.email,
                        ""
                      ),
                    },
                    location: {
                      address: safeGet(
                        () => detailedUniversity.location.address,
                        ""
                      ),
                      city: safeGet(() => detailedUniversity.location.city, ""),
                      state: safeGet(
                        () => detailedUniversity.location.state,
                        ""
                      ),
                      region: safeGet(
                        () => detailedUniversity.location.region,
                        ""
                      ),
                      division: safeGet(
                        () => detailedUniversity.location.division,
                        ""
                      ),
                    },
                    academic: {
                      ownership: safeGet(
                        () => detailedUniversity.academic.ownership,
                        ""
                      ),
                      tuition: {
                        inState: safeGet(
                          () => detailedUniversity.academic.tuition.in_state,
                          0
                        ),
                        outOfState: safeGet(
                          () =>
                            detailedUniversity.academic.tuition.out_of_state,
                          0
                        ),
                      },
                      applicationMethods: {
                        commonApp: safeGet(
                          () =>
                            detailedUniversity.academic.application_methods
                              .common_url,
                          ""
                        ),
                        institutional: safeGet(
                          () =>
                            detailedUniversity.academic.application_methods
                              .ins_url,
                          ""
                        ),
                      },
                      deadlines: {
                        earlyAction: safeGet(
                          () =>
                            detailedUniversity.academic.deadlines.early_action,
                          ""
                        ),
                        regular: safeGet(
                          () => detailedUniversity.academic.deadlines.regular,
                          ""
                        ),
                        transfer: safeGet(
                          () => detailedUniversity.academic.deadlines.transfer,
                          ""
                        ),
                      },
                      admissionRate: safeGet(
                        () => detailedUniversity.academic.admission_rate,
                        0
                      ),
                      graduationRate: safeGet(
                        () => detailedUniversity.academic.graduation_rate,
                        0
                      ),
                    },
                    admissions: {
                      testOptional: safeGet(
                        () => detailedUniversity.admissions.optional,
                        false
                      ),
                      satScores: safeGet(
                        () => detailedUniversity.admissions.SAT,
                        {}
                      ),
                      actScores: safeGet(
                        () => detailedUniversity.admissions.ACT,
                        {}
                      ),
                      gpaScores: safeGet(
                        () => detailedUniversity.admissions.CGPA,
                        {}
                      ),
                    },
                    programs: safeGet(
                      () => detailedUniversity.programs,
                      []
                    ).map((program: any) => ({
                      title: safeGet(() => program.title, ""),
                      designation: safeGet(() => program.designation, ""),
                      duration: safeGet(() => program.duration, 0),
                      credits: safeGet(() => program.credits, 0),
                      costPerCredit: {
                        inState: safeGet(
                          () => program.cost_per_credit.in_state,
                          0
                        ),
                        outOfState: safeGet(
                          () => program.cost_per_credit.out_of_state,
                          0
                        ),
                      },
                    })),
                    athletics: safeGet(
                      () => detailedUniversity.athletics,
                      []
                    ).map((sport: any) => ({
                      title: safeGet(() => sport.title, ""),
                      gender: safeGet(() => sport.gender, ""),
                      division: safeGet(() => sport.division, ""),
                      divisionNumber: safeGet(() => sport.div_num, 0),
                    })),
                    extracurriculars: safeGet(
                      () => detailedUniversity.extracurriculars,
                      []
                    ).map((activity: any) => ({
                      title: safeGet(() => activity.title, ""),
                      type: safeGet(() => activity.type, ""),
                    })),
                  };
                }

                // Send the function response back to the model
                const functionResponse = {
                  name: "get_university_info",
                  response: {
                    universities: processedUniversities,
                    detailedInfo: detailedInfo,
                    count: processedUniversities.length,
                    searchTerm: universityName,
                    userProfile: formattedUserData,
                  },
                };

                // Get a new response from the model with the university data
                const newResult = await chatSession.sendMessageStream([
                  { functionResponse },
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
                  { functionResponse },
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
            const streamResponse = await chatSession.sendMessageStream(
              enhancedMessage
            );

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
                  content: message, // Store the original message, not the enhanced one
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
