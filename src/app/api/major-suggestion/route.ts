import type { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { fetchWithAuth } from "@/lib/api";

// Initialize Google Generative AI
const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey!);

// API endpoints
const USER_DATA_ENDPOINT =
  process.env.NEXT_PUBLIC_API_URL + "/api/v1/users/complete";
const MAJORS_ENDPOINT = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/themes/new`;

// System prompt for the AI
const systemInstruction = `
You are a college advisor specializing in helping students choose majors that align with their interests, 
academic background, and career aspirations. 

You will be provided with:
1. A student's profile including their interests, academic history, and any work experience
2. A list of available majors

Based on this information, recommend 3 majors that would be a good fit for the student.
For each recommendation, provide a concise explanation of why this major would be suitable. The reasoning should address the student as the first person.

Format your response as a JSON object with the following structure:
{
  "recommendations": [
    {
      "major": "Theme Name",
      "reasoning": "Brief explanation of why this major is recommended"
    },
    ...
  ]
}

Ensure your recommendations are personalized to the student's profile and interests.
`;

// Define the generative model configuration
const generationConfig = {
  temperature: 0.7,
  topP: 0.95,
  topK: 40,
  maxOutputTokens: 1024,
};

export async function POST(request: NextRequest) {
  try {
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
      USER_DATA_ENDPOINT,
      { method: "GET" },
      backendToken
    );

    if (!userDataResponse.ok) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch user data" }),
        {
          status: userDataResponse.status,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const userData = await userDataResponse.json();

    // Fetch available majors
    const majorsResponse = await fetch(MAJORS_ENDPOINT, {
      method: "GET",
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${backendToken}`,
      },
    });

    if (!majorsResponse.ok) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch available majors" }),
        {
          status: majorsResponse.status,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const availableMajors = await majorsResponse.json();

    // Initialize the model
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite",
      systemInstruction,
      generationConfig,
    });

    // Prepare the prompt with user data and available majors
    const prompt = `
    Student Profile:
    Name: ${userData.first_name} ${userData.last_name}
    About: ${userData.about || "No information provided"}
    Gender: ${userData.gender || "Not specified"}
    
    Education:
    ${userData.educations
      .map(
        (edu: any) => `
      School: ${edu.highschool?.name || "Not specified"}
      GPA: ${edu.cgpa || "Not specified"}
      Graduation Year: ${edu.graduation_year || "Not specified"}
      Currently Studying: ${edu.currently_studying ? "Yes" : "No"}
      SAT Score: ${edu.sat || "Not provided"}
      ACT Score: ${edu.act || "Not provided"}
    `
      )
      .join("\n")}
    
    Interests:
    ${userData.user_interests
      .map(
        (interest: any) => `- ${interest.interest?.name || "Unknown interest"}`
      )
      .join("\n")}
    
    Work Experience:
    ${
      userData.works
        ? userData.works
            .map((work: any) => `- Employer: ${work.employer || "Unknown"}`)
            .join("\n")
        : "No work experience provided"
    }
    
    Available Majors:
    ${JSON.stringify(
      availableMajors.map((major: any) => ({
        theme: major.theme,
        description: major.description,
      }))
    )}
    
    Based on this student's profile, recommend 3 themes from the available list that would be a good fit.
    Provide your response in the JSON format specified in the system instructions.
    `;

    // Generate the response
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    // Parse the JSON from the response
    let jsonResponse;
    try {
      // Extract JSON if it's wrapped in markdown code blocks
      const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) ||
        text.match(/```\s*([\s\S]*?)\s*```/) || [null, text];

      const jsonString = jsonMatch[1] || text;
      jsonResponse = JSON.parse(jsonString);
    } catch (error) {
      console.error("Error parsing JSON from AI response:", error);
      return new Response(
        JSON.stringify({
          error: "Failed to parse AI response",
          rawResponse: text,
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Return the JSON response
    return new Response(JSON.stringify(jsonResponse), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error processing major suggestion request:", error);
    return new Response(
      JSON.stringify({ error: "Failed to process request" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
