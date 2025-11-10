import type { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { getThemes } from "@/lib/actions/preferences/get-themes";
import { safeJsonParse } from "@/lib/utils/data-sanitization";

// Initialize Google Generative AI
const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey!);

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
    // Validate session using Better Auth
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return new Response(
        JSON.stringify({ error: "Unauthorized - Please sign in again" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Fetch user data from database with all related data
    const userDataQuery = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, session.user.id))
      .leftJoin(schema.education, eq(schema.user.id, schema.education.ownerId))
      .leftJoin(
        schema.highschool,
        eq(schema.education.highschoolId, schema.highschool.id)
      )
      .leftJoin(
        schema.userInterest,
        eq(schema.user.id, schema.userInterest.userId)
      )
      .leftJoin(
        schema.interest,
        eq(schema.userInterest.interestId, schema.interest.id)
      )
      .leftJoin(schema.work, eq(schema.user.id, schema.work.ownerId));

    if (!userDataQuery.length) {
      return new Response(JSON.stringify({ error: "User data not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Transform the query results into a structured format
    const user = userDataQuery[0].user;
    const educations = userDataQuery
      .filter((row) => row.education)
      .map((row) => ({
        ...row.education,
        highschool: row.highschool,
      }));

    // Get unique educations (in case of multiple joins)
    const uniqueEducations = Array.from(
      new Map(educations.map((edu) => [edu?.id, edu])).values()
    ).filter(Boolean);

    const userInterests = userDataQuery
      .filter((row) => row.interest)
      .map((row) => ({
        interest: row.interest,
      }));

    // Get unique interests
    const uniqueInterests = Array.from(
      new Map(userInterests.map((ui) => [ui.interest?.id, ui])).values()
    ).filter(Boolean);

    const works = userDataQuery
      .filter((row) => row.work)
      .map((row) => row.work);

    // Get unique works
    const uniqueWorks = Array.from(
      new Map(works.map((work) => [work?.id, work])).values()
    ).filter(Boolean);

    const userData = {
      first_name: user.firstName,
      last_name: user.lastName,
      about: user.about,
      gender: user.gender,
      educations: uniqueEducations,
      user_interests: uniqueInterests,
      works: uniqueWorks,
    };

    // Fetch available majors using server action
    const themesResult = await getThemes();

    if (!themesResult.success) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch available majors" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const availableMajors = themesResult.data;

    // Initialize the model
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite",
      systemInstruction,
      generationConfig,
    });

    // Prepare the prompt with user data and available majors
    const prompt = `
    Student Profile:
    
    About: ${userData.about || "No information provided"}
    Gender: ${userData.gender || "Not specified"}
    
    Education:
    ${
      userData.educations.length > 0
        ? userData.educations
            .map(
              (edu: any) => `
      School: ${edu.highschool?.name || "Not specified"}
      GPA: ${edu.cgpa || "Not specified"}
      Graduation Year: ${edu.graduationYear || "Not specified"}
      Currently Studying: ${edu.currentlyStudying ? "Yes" : "No"}
      SAT Score: ${edu.sat || "Not provided"}
      ACT Score: ${edu.act || "Not provided"}
    `
            )
            .join("\n")
        : "No education information provided"
    }
    
    Interests:
    ${
      userData.user_interests.length > 0
        ? userData.user_interests
            .map(
              (interest: any) =>
                `- ${interest.interest?.name || "Unknown interest"}`
            )
            .join("\n")
        : "No interests specified"
    }
    
    Work Experience:
    ${
      userData.works.length > 0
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
      jsonResponse = safeJsonParse(jsonString);
      if (!jsonResponse) {
        throw new Error("Failed to parse JSON - safeJsonParse returned null");
      }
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
