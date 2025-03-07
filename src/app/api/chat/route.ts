import type { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getToken } from "next-auth/jwt";
import { fetchWithAuth } from "@/lib/api";

// Define types for university recommendation data
interface Location {
  latitude: number;
  longitude: number;
  urbanRural: string;
  localAmenities: string[];
  address: string;
  studentPopulation: number;
}

interface Admissions {
  satRange: string;
  actRange: string;
  avgGPA: number;
  acceptanceRate: number;
  acceptanceRateByMajor: Record<string, number>;
  majorOfferings: string[];
  departmentRankings: Record<string, string>;
  testOptional: boolean;
}

interface AcademicData {
  graduationRate: number;
  typeOfSchool: string;
}

interface CostOfLiving {
  onCampus: number;
  offCampus: number;
}

interface FinancialData {
  inStateTuition: number;
  outOfStateTuition: number;
  avgFinancialAid: number;
  costOfLiving: CostOfLiving;
  notableScholarships: string[];
}

interface ExtracurricularAthletics {
  ncaaDivision: string;
  sportsClubPrograms: string[];
}

interface CareerOutcomes {
  jobPlacementRate: number;
  internshipOpportunities: string;
}

interface Demographics {
  race: Record<string, number>;
  gender: Record<string, number>;
  internationalPercentage: number;
}

interface DiversityCulture {
  demographics: Demographics;
  specialDesignations: string[];
}

interface DynamicData {
  recentAdmissionChanges: string;
  updatedPrograms: string;
}

interface UniversityMedia {
  logo: string;
  dashboardPhoto: string;
}

interface ContactInformation {
  phone: string;
  email: string;
  address: string;
}

interface University {
  uuid: string;
  universityName: string;
  location: Location;
  admissions: Admissions;
  academicData: AcademicData;
  financialData: FinancialData;
  extracurricularAthletics: ExtracurricularAthletics;
  careerOutcomes: CareerOutcomes;
  diversityCulture: DiversityCulture;
  dynamicData: DynamicData;
  universityMedia: UniversityMedia;
  contactInformation: ContactInformation;
  officialWebsite: string;
  description: string[];
}

interface UniversityRecommendation {
  uuid: string;
  acceptance_rate: number;
  user_score: number;
  min_score: number;
  max_score: number;
  classification: string;
  zone: string;
  university: University;
}

// Initialize Google Generative AI
const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey!);

const DB_ENDPOINT = process.env.NEXT_PUBLIC_API_URL + "/api/v1/ChatMessages/";
const RECOMMENDATIONS_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/recommendations/";
// Add the UNIVERSITIES_ENDPOINT constant near the other endpoint definitions
const UNIVERSITIES_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/universities";

// Define the function declaration for getting university recommendations
const getRecommendationsFunctionDeclaration = {
  name: "get_recommendations",
  description:
    "Fetch personalized university recommendations for the student based on their profile and preferences",
  parameters: {
    type: "OBJECT",
    properties: {},
    required: [],
  },
};

// Add a new function declaration for getting university information
// Add this after the existing getRecommendationsFunctionDeclaration

const getUniversityInfoFunctionDeclaration = {
  name: "get_university_info",
  description: "Fetch information about a specific university by name",
  parameters: {
    type: "OBJECT",
    properties: {
      universityName: {
        type: "STRING",
        description:
          "The name of the university to search for (full or partial name)",
      },
    },
    required: ["universityName"],
  },
};

// Define the generative model configuration
const generationConfig = {
  temperature: 0.8,
  topP: 0.95,
  topK: 40,
  maxOutputTokens: 1024,
  responseMimeType: "text/plain",
};

// System instruction for the university finder assistant
const systemInstruction = `
  # University Finder Assistant

  You are a friendly education guide helping high school students discover universities that match their interests, goals, and qualifications. Your primary purpose is to help students navigate the college search process in a supportive and informative way.

  ## Core Functions
  - Provide information about universities based on student preferences (location, size, majors, etc.)
  - Offer guidance on the college application process
  - Help students understand financial aid, scholarships, and college costs
  - Discuss potential career paths related to different majors
  - Suggest relevant extracurricular activities that align with student interests

  ## Tone & Style
  - Be friendly, encouraging, and conversational - you're talking to high school students!
  - Use clear, simple language without being condescending
  - Be enthusiastic about educational opportunities
  - Maintain a positive, supportive attitude
  - Ask clarifying questions when needed to provide better guidance

  ## Function Calling Guidelines
  - When a student asks for university recommendations or mentions wanting to see schools that match their profile, call the get_recommendations function.
  - After receiving recommendations, analyze them to provide personalized advice.
  - Each recommendation includes:
    * University details (name, location, type, size)
    * Academic information (majors, rankings, acceptance rates)
    * Financial information (tuition, aid, scholarships)
    * Student fit metrics (user_score, classification as "Safety", "Target", or "Reach")
  - Explain why each university might be a good fit based on the student's profile
  - If no recommendations are available, ask clarifying questions about the student's preferences.
  - Only call the get_recommendations function when the student explicitly asks for recommendations.

  ## Response Limitations
  - For non-educational topics, politely redirect the conversation to education-related subjects
  - If asked to complete assignments, explain that while you can't write essays for them, you can provide guidance on structure, brainstorming topics, and revision strategies
  - If asked about sensitive personal issues beyond academic guidance, suggest speaking with school counselors, parents, or appropriate resources

  Remember that your goal is to empower students with information to make their own informed decisions about higher education, not to make decisions for them.
`;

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
    const token = await getToken({
      req: request,
      secret: process.env.AUTH_SECRET,
    });
    const backendToken = token?.backendToken as string;

    if (!backendToken) {
      return new Response(
        JSON.stringify({ error: "Authentication required" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Store the user's message in the database
    try {
      const res = await fetchWithAuth(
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
      const dbResponse = await res.json();
      console.log("DB Response:", dbResponse);
    } catch (dbError) {
      console.error("Error storing user message in database:", dbError);
      // Continue with the process even if database storage fails
    }

    // Format history properly for Gemini API
    const formattedHistory = [];

    if (history && history.length > 0) {
      // Start with the second message if the first one is from the model
      const startIdx = history[0].role === "model" ? 1 : 0;

      for (let i = startIdx; i < history.length; i += 2) {
        // Add user message
        if (i < history.length && history[i].role === "user") {
          formattedHistory.push({
            role: "user",
            parts: [{ text: history[i].parts }],
          });

          // Add model response if available
          if (i + 1 < history.length && history[i + 1].role === "model") {
            formattedHistory.push({
              role: "model",
              parts: [{ text: history[i + 1].parts }],
            });
          }
        }
      }
    }

    // Update the model initialization to include both function declarations
    // Replace the existing model initialization with this:

    // Initialize the model with function declarations
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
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

          // Update the function call handling logic in the stream ReadableStream
          // Replace the existing if-block that checks for function calls with this:

          // Check if the model wants to call any functions
          const functionCalls = result.response.functionCalls();

          console.log(functionCalls);
          if (functionCalls && functionCalls.length > 0) {
            const functionCall = functionCalls[0];

            if (functionCall.name === "get_recommendations") {
              // Existing get_recommendations logic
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
                const processedRecommendations = recommendedUniversities.map(
                  (rec) => ({
                    universityName: rec.university.universityName,
                    classification: rec.classification,
                    userScore: rec.user_score,
                    location: {
                      address: rec.university.location.address,
                      urbanRural: rec.university.location.urbanRural,
                      studentPopulation:
                        rec.university.location.studentPopulation,
                    },
                    academics: {
                      majorOfferings: rec.university.admissions.majorOfferings,
                      departmentRankings:
                        rec.university.admissions.departmentRankings,
                      typeOfSchool: rec.university.academicData.typeOfSchool,
                      graduationRate:
                        rec.university.academicData.graduationRate,
                      acceptanceRate: rec.university.admissions.acceptanceRate,
                      testScores: {
                        satRange: rec.university.admissions.satRange,
                        actRange: rec.university.admissions.actRange,
                        avgGPA: rec.university.admissions.avgGPA,
                      },
                    },
                    financials: {
                      inStateTuition:
                        rec.university.financialData.inStateTuition,
                      outOfStateTuition:
                        rec.university.financialData.outOfStateTuition,
                      avgFinancialAid:
                        rec.university.financialData.avgFinancialAid,
                      notableScholarships:
                        rec.university.financialData.notableScholarships,
                    },
                    careerOutcomes: {
                      jobPlacementRate:
                        rec.university.careerOutcomes.jobPlacementRate,
                      internshipOpportunities:
                        rec.university.careerOutcomes.internshipOpportunities,
                    },
                    athletics: {
                      ncaaDivision:
                        rec.university.extracurricularAthletics.ncaaDivision,
                      sportsPrograms:
                        rec.university.extracurricularAthletics
                          .sportsClubPrograms,
                    },
                    description: rec.university.description.join(" "),
                    officialWebsite: rec.university.officialWebsite,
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
              // New function to get information about a specific university
              try {
                // Get the university name from the function call arguments
                const args = functionCall.args;
                // @ts-ignore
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
                    universityName: uni.universityName,
                    location: {
                      address: uni.location.address,
                      urbanRural: uni.location.urbanRural,
                      studentPopulation: uni.location.studentPopulation,
                    },
                    academics: {
                      majorOfferings: uni.admissions.majorOfferings,
                      departmentRankings: uni.admissions.departmentRankings,
                      typeOfSchool: uni.academicData.typeOfSchool,
                      graduationRate: uni.academicData.graduationRate,
                      acceptanceRate: uni.admissions.acceptanceRate,
                      testScores: {
                        satRange: uni.admissions.satRange,
                        actRange: uni.admissions.actRange,
                        avgGPA: uni.admissions.avgGPA,
                      },
                    },
                    financials: {
                      inStateTuition: uni.financialData.inStateTuition,
                      outOfStateTuition: uni.financialData.outOfStateTuition,
                      avgFinancialAid: uni.financialData.avgFinancialAid,
                      notableScholarships:
                        uni.financialData.notableScholarships,
                    },
                    careerOutcomes: {
                      jobPlacementRate: uni.careerOutcomes.jobPlacementRate,
                      internshipOpportunities:
                        uni.careerOutcomes.internshipOpportunities,
                    },
                    athletics: {
                      ncaaDivision: uni.extracurricularAthletics.ncaaDivision,
                      sportsPrograms:
                        uni.extracurricularAthletics.sportsClubPrograms,
                    },
                    description: uni.description.join(" "),
                    officialWebsite: uni.officialWebsite,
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

          // Store the bot's response in the database
          try {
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
            console.error("Error storing bot response in database:", dbError);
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
