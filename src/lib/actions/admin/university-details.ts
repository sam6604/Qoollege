"use server";

import { db } from "@/db/db";
import { universities } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { createHistoryEntry } from "./university-history";
import { compareObjects } from "@/lib/utils/history-helpers";
import { generateObject } from "ai";
import { z } from "zod";
import {
  GeminiRateLimitError,
  getGoogleGenerativeAIClient,
} from "@/lib/ai/google";

// Helper function to repair malformed JSON from AI (same as programs.ts)
function repairJSON(jsonString: string): string {
  let repaired = jsonString;
  
  console.log(`[JSON Repair] Original length: ${repaired.length} chars`);
  
  // Step 1: Remove trailing commas before closing braces/brackets
  const beforeCommaFix = repaired;
  repaired = repaired.replace(/,(\s*[}\]])/g, '$1');
  if (repaired !== beforeCommaFix) {
    console.log(`[JSON Repair] Removed trailing commas`);
  }
  
  // Step 2: Remove control characters (0x00-0x1F) that break JSON parsing
  let cleaned = '';
  let inString = false;
  let escapeNext = false;
  
  for (let i = 0; i < repaired.length; i++) {
    const char = repaired[i];
    const charCode = char.charCodeAt(0);
    
    if (escapeNext) {
      cleaned += char;
      escapeNext = false;
      continue;
    }
    
    if (char === '\\') {
      escapeNext = true;
      cleaned += char;
      continue;
    }
    
    if (char === '"') {
      inString = !inString;
      cleaned += char;
      continue;
    }
    
    // Skip control characters inside strings (but not newlines/tabs outside strings)
    if (inString && charCode < 32 && charCode !== 9 && charCode !== 10 && charCode !== 13) {
      continue;
    }
    
    cleaned += char;
  }
  
  repaired = cleaned;
  
  // Step 3: Ensure proper closing of all brackets and braces
  const openBraces = (repaired.match(/{/g) || []).length;
  const closeBraces = (repaired.match(/}/g) || []).length;
  const openBrackets = (repaired.match(/\[/g) || []).length;
  const closeBrackets = (repaired.match(/\]/g) || []).length;
  
  console.log(`[JSON Repair] Structure check - Braces: {${openBraces} / ${closeBraces}}, Brackets: [${openBrackets} / ${closeBrackets}]`);
  
  // Add missing closing brackets
  if (openBrackets > closeBrackets) {
    const missing = openBrackets - closeBrackets;
    console.log(`[JSON Repair] Adding ${missing} missing closing bracket(s)`);
    for (let i = 0; i < missing; i++) {
      repaired += '\n]';
    }
  }
  
  // Add missing closing braces
  if (openBraces > closeBraces) {
    const missing = openBraces - closeBraces;
    console.log(`[JSON Repair] Adding ${missing} missing closing brace(s)`);
    for (let i = 0; i < missing; i++) {
      repaired += '\n}';
    }
  }
  
  console.log(`[JSON Repair] Final length: ${repaired.length} chars`);
  
  // Step 4: Try to parse to validate
  try {
    JSON.parse(repaired);
    console.log(`[JSON Repair] ✓ Repaired JSON is valid`);
  } catch (err) {
    console.error(`[JSON Repair] ✗ Repaired JSON still invalid:`, err instanceof Error ? err.message : err);
  }
  
  return repaired;
}

// Schema for AI response validation
const UniversityDetailsSchema = z.object({
  // Details
  name: z.string().min(1).nullable().catch(null),
  website: z.string().url().nullable().catch(null),
  contact_phone: z.string().nullable().catch(null),
  contact_email: z.string().email().nullable().catch(null),
  logo_url: z.string().url().nullable().catch(null),
  banner_image_url: z.string().url().nullable().catch(null),
  school_size: z.coerce.number().int().positive().nullable().catch(null),
  campus_setting: z.enum(["Urban", "Suburban", "Rural"]).nullable().catch(null),
  is_rigor: z.boolean().nullable().catch(null),
  university_group: z.string().nullable().catch(null),
  
  // Academics
  ownership: z.enum(["public", "private", "private-non-profit", "for-profit", "proprietary"]).nullable().catch(null),
  common_app_url: z.string().url().nullable().catch(null),
  institution_url: z.string().url().nullable().catch(null),
  admission_rate: z.coerce.number().min(0).max(100).nullable().catch(null),
  graduation_rate: z.coerce.number().min(0).max(100).nullable().catch(null),
  early_action_deadline: z.string().nullable().catch(null),
  regular_deadline: z.string().nullable().catch(null),
  
  // Admissions
  sat_optional: z.boolean().nullable().catch(null),
  sat_min: z.coerce.number().int().min(400).max(1600).nullable().catch(null),
  sat_avg: z.coerce.number().int().min(400).max(1600).nullable().catch(null),
  sat_perc25: z.coerce.number().int().min(400).max(1600).nullable().catch(null),
  sat_perc50: z.coerce.number().int().min(400).max(1600).nullable().catch(null),
  sat_perc75: z.coerce.number().int().min(400).max(1600).nullable().catch(null),
  act_min: z.coerce.number().int().min(1).max(36).nullable().catch(null),
  act_avg: z.coerce.number().int().min(1).max(36).nullable().catch(null),
  act_perc25: z.coerce.number().int().min(1).max(36).nullable().catch(null),
  act_perc50: z.coerce.number().int().min(1).max(36).nullable().catch(null),
  act_perc75: z.coerce.number().int().min(1).max(36).nullable().catch(null),
  cgpa_min: z.coerce.number().min(0).max(4.0).nullable().catch(null),
  cgpa_avg: z.coerce.number().min(0).max(4.0).nullable().catch(null),
});

export interface RefetchUniversityDetailsResult {
  success: boolean;
  updatedFields: string[];
  error?: string;
}

/**
 * Refetch university details, academics, and admissions data using AI with Google Search grounding
 */
export async function refetchUniversityDetails(
  universityId: string,
  universityName: string,
  location: string
): Promise<RefetchUniversityDetailsResult> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    return {
      success: false,
      updatedFields: [],
      error: "Unauthorized",
    };
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    return {
      success: false,
      updatedFields: [],
      error: "Not authorized to refetch university details",
    };
  }

  try {
    // Fetch current university data
    const [currentUniversity] = await db
      .select()
      .from(universities)
      .where(eq(universities.id, universityId))
      .limit(1);

    if (!currentUniversity) {
      return {
        success: false,
        updatedFields: [],
        error: "University not found",
      };
    }

    // Create detailed prompt for AI
    const universityWebsite = currentUniversity.website ? `\n\nUniversity website: ${currentUniversity.website}` : "";
    const prompt = `Search the web and find comprehensive information about ${universityName} in ${location}.${universityWebsite}

IMPORTANT: Visit the official university website directly if a URL is provided above. Search for the specific information requested below.

Extract the following information:

**Basic Details:**
- Official university/college name (exact as listed on website)
- Official website URL
- Contact phone number (format: (XXX) XXX-XXXX or XXX-XXX-XXXX)
- Contact email address
- Logo image URL (if available)
- Banner image URL (if available)
- School size (total enrollment as a number)
- Campus setting: Urban, Suburban, or Rural
- Whether the university belongs to a rigorous academic program (true/false)
- University group/consortium name (if applicable)

**Academics:**
- Ownership type: public, private, private-non-profit, for-profit, or proprietary
- Common Application URL
- Institution's own application URL
- Admission rate (as percentage 0-100, not decimal)
- Graduation rate (as percentage 0-100, not decimal)
- Early action deadline (format: YYYY-MM-DD or "Month Day")
- Regular decision deadline (format: YYYY-MM-DD or "Month Day")

**Admissions Requirements:**
- Whether SAT/ACT is optional (true/false)
- SAT scores: minimum, average, 25th percentile, 50th percentile, 75th percentile (all 400-1600)
- ACT scores: minimum, average, 25th percentile, 50th percentile, 75th percentile (all 1-36)
- GPA: minimum and average (0.0-4.0 scale)

Important guidelines:
- If information is not found for a field, set it to null rather than guessing
- For percentages (admission_rate, graduation_rate), use 0-100 scale, not 0-1
- For dates, use YYYY-MM-DD format if possible, or descriptive text like "January 15"
- Be thorough and extract all available information
- Use official university sources when possible

Return ONLY valid JSON in this exact format (no extra text, no markdown, no explanations):
{
  "name": "University Name",
  "website": "https://example.edu",
  "contact_phone": "(555) 123-4567",
  "contact_email": "admissions@example.edu",
  "logo_url": "https://example.edu/logo.png",
  "banner_image_url": null,
  "school_size": 15000,
  "campus_setting": "Urban",
  "is_rigor": false,
  "university_group": null,
  "ownership": "public",
  "common_app_url": "https://commonapp.org/...",
  "institution_url": "https://example.edu/apply",
  "admission_rate": 75.5,
  "graduation_rate": 82.3,
  "early_action_deadline": "2024-11-01",
  "regular_deadline": "2025-01-15",
  "sat_optional": false,
  "sat_min": 1200,
  "sat_avg": 1350,
  "sat_perc25": 1250,
  "sat_perc50": 1350,
  "sat_perc75": 1450,
  "act_min": 25,
  "act_avg": 30,
  "act_perc25": 28,
  "act_perc50": 30,
  "act_perc75": 32,
  "cgpa_min": 3.0,
  "cgpa_avg": 3.5
}`;

    console.log("Fetching university details with AI for:", universityName, location);

    const google = getGoogleGenerativeAIClient();

    let aiData;
    
    try {
      // Call Gemini with Google Search grounding
      const result = await generateObject({
        model: google("gemini-2.5-pro") as any,
        schema: UniversityDetailsSchema,
        prompt,
        temperature: 0.3,
        mode: "json",
        experimental_repairText: async ({ text }) => {
          console.log("Attempting to repair JSON...");
          const repaired = repairJSON(text);
          return repaired;
        },
        providerOptions: {
          google: {
            tools: [
              {
                googleSearchRetrieval: {
                  dynamicRetrievalConfig: {
                    mode: "MODE_DYNAMIC",
                  },
                },
              },
            ],
          },
        },
      });

      console.log("AI response received successfully");
      
      if (!result.object) {
        console.error("Invalid AI response structure:", result);
        return {
          success: false,
          updatedFields: [],
          error: "AI returned invalid response structure",
        };
      }

      aiData = result.object;
    } catch (parseError) {
      if (parseError instanceof GeminiRateLimitError) {
        console.warn(
          "Gemini rate limit hit while refetching university details:",
          parseError.message
        );
        return {
          success: false,
          updatedFields: [],
          error:
            "AI service is temporarily rate limited. Please try refetching details again in a minute.",
        };
      }

      console.error("[AI Parse Error]", parseError);
      
      if (parseError && typeof parseError === 'object' && 'text' in parseError) {
        const errorText = (parseError as any).text;
        console.error("[Raw Response] First 1000 chars:", errorText?.substring(0, 1000));
        console.error("[Raw Response] Last 500 chars:", errorText?.substring(errorText.length - 500));
      }
      
      return {
        success: false,
        updatedFields: [],
        error: `Failed to parse AI response: ${parseError instanceof Error ? parseError.message : "Unknown error"}. Check server logs for detailed error context.`,
      };
    }

    // Prepare update data, only including fields that have values
    const updateData: Partial<typeof universities.$inferInsert> = {};
    const updatedFields: string[] = [];

    // Map AI response to database fields
    if (aiData.name !== null && aiData.name !== undefined) {
      updateData.name = aiData.name;
      updatedFields.push("name");
    }
    if (aiData.website !== null && aiData.website !== undefined) {
      updateData.website = aiData.website;
      updatedFields.push("website");
    }
    if (aiData.contact_phone !== null && aiData.contact_phone !== undefined) {
      updateData.contactPhone = aiData.contact_phone;
      updatedFields.push("contactPhone");
    }
    if (aiData.contact_email !== null && aiData.contact_email !== undefined) {
      updateData.contactEmail = aiData.contact_email;
      updatedFields.push("contactEmail");
    }
    if (aiData.logo_url !== null && aiData.logo_url !== undefined) {
      updateData.logoUrl = aiData.logo_url;
      updatedFields.push("logoUrl");
    }
    if (aiData.banner_image_url !== null && aiData.banner_image_url !== undefined) {
      updateData.bannerImageUrl = aiData.banner_image_url;
      updatedFields.push("bannerImageUrl");
    }
    if (aiData.school_size !== null && aiData.school_size !== undefined) {
      updateData.schoolSize = aiData.school_size;
      updatedFields.push("schoolSize");
    }
    if (aiData.campus_setting !== null && aiData.campus_setting !== undefined) {
      updateData.campusSetting = aiData.campus_setting;
      updatedFields.push("campusSetting");
    }
    if (aiData.is_rigor !== null && aiData.is_rigor !== undefined) {
      updateData.isRigor = aiData.is_rigor;
      updatedFields.push("isRigor");
    }
    if (aiData.university_group !== null && aiData.university_group !== undefined) {
      updateData.universityGroup = aiData.university_group;
      updatedFields.push("universityGroup");
    }
    if (aiData.ownership !== null && aiData.ownership !== undefined) {
      updateData.ownership = aiData.ownership;
      updatedFields.push("ownership");
    }
    if (aiData.common_app_url !== null && aiData.common_app_url !== undefined) {
      updateData.commonAppUrl = aiData.common_app_url;
      updatedFields.push("commonAppUrl");
    }
    if (aiData.institution_url !== null && aiData.institution_url !== undefined) {
      updateData.institutionUrl = aiData.institution_url;
      updatedFields.push("institutionUrl");
    }
    if (aiData.admission_rate !== null && aiData.admission_rate !== undefined) {
      updateData.admissionRate = aiData.admission_rate;
      updatedFields.push("admissionRate");
    }
    if (aiData.graduation_rate !== null && aiData.graduation_rate !== undefined) {
      updateData.graduationRate = aiData.graduation_rate;
      updatedFields.push("graduationRate");
    }
    if (aiData.early_action_deadline !== null && aiData.early_action_deadline !== undefined) {
      updateData.earlyActionDeadline = aiData.early_action_deadline;
      updatedFields.push("earlyActionDeadline");
    }
    if (aiData.regular_deadline !== null && aiData.regular_deadline !== undefined) {
      updateData.regularDeadline = aiData.regular_deadline;
      updatedFields.push("regularDeadline");
    }
    if (aiData.sat_optional !== null && aiData.sat_optional !== undefined) {
      updateData.satOptional = aiData.sat_optional;
      updatedFields.push("satOptional");
    }
    if (aiData.sat_min !== null && aiData.sat_min !== undefined) {
      updateData.satMin = aiData.sat_min;
      updatedFields.push("satMin");
    }
    if (aiData.sat_avg !== null && aiData.sat_avg !== undefined) {
      updateData.satAvg = aiData.sat_avg;
      updatedFields.push("satAvg");
    }
    if (aiData.sat_perc25 !== null && aiData.sat_perc25 !== undefined) {
      updateData.satPerc25 = aiData.sat_perc25;
      updatedFields.push("satPerc25");
    }
    if (aiData.sat_perc50 !== null && aiData.sat_perc50 !== undefined) {
      updateData.satPerc50 = aiData.sat_perc50;
      updatedFields.push("satPerc50");
    }
    if (aiData.sat_perc75 !== null && aiData.sat_perc75 !== undefined) {
      updateData.satPerc75 = aiData.sat_perc75;
      updatedFields.push("satPerc75");
    }
    if (aiData.act_min !== null && aiData.act_min !== undefined) {
      updateData.actMin = aiData.act_min;
      updatedFields.push("actMin");
    }
    if (aiData.act_avg !== null && aiData.act_avg !== undefined) {
      updateData.actAvg = aiData.act_avg;
      updatedFields.push("actAvg");
    }
    if (aiData.act_perc25 !== null && aiData.act_perc25 !== undefined) {
      updateData.actPerc25 = aiData.act_perc25;
      updatedFields.push("actPerc25");
    }
    if (aiData.act_perc50 !== null && aiData.act_perc50 !== undefined) {
      updateData.actPerc50 = aiData.act_perc50;
      updatedFields.push("actPerc50");
    }
    if (aiData.act_perc75 !== null && aiData.act_perc75 !== undefined) {
      updateData.actPerc75 = aiData.act_perc75;
      updatedFields.push("actPerc75");
    }
    if (aiData.cgpa_min !== null && aiData.cgpa_min !== undefined) {
      updateData.cgpaMin = aiData.cgpa_min;
      updatedFields.push("cgpaMin");
    }
    if (aiData.cgpa_avg !== null && aiData.cgpa_avg !== undefined) {
      updateData.cgpaAvg = aiData.cgpa_avg;
      updatedFields.push("cgpaAvg");
    }

    if (updatedFields.length === 0) {
      console.log("[AI Response] All fields were null/empty. AI may not have found information.");
      console.log("[AI Response] Received data:", JSON.stringify(aiData, null, 2));
      return {
        success: false,
        updatedFields: [],
        error: "AI could not find any information to update. The university website may not have this information publicly available, or the search did not return relevant results.",
      };
    }

    // Compare old and new data for history tracking
    const oldData: Record<string, any> = {};
    const newData: Record<string, any> = {};

    updatedFields.forEach((field) => {
      const dbField = field as keyof typeof currentUniversity;
      oldData[field] = currentUniversity[dbField];
      newData[field] = updateData[field as keyof typeof updateData];
    });

    const fieldChanges = compareObjects(oldData, newData);

    // Update university in database
    await db
      .update(universities)
      .set({
        ...updateData,
        updatedBy: userData.id,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(universities.id, universityId));

    // Track changes in history
    if (Object.keys(fieldChanges).length > 0) {
      await createHistoryEntry(
        universityId,
        userData.id,
        "UNIVERSITY_UPDATE",
        "UNIVERSITY",
        fieldChanges,
        universityId,
        { 
          source: "AI_REFETCH",
          updatedFields: updatedFields,
        }
      );
    }

    // Revalidate paths
    const { getUniversitySlugById } = await import("./universities");
    const slug = await getUniversitySlugById(universityId);
    if (slug) {
      revalidatePath(`/admin/universities/${slug}`);
    }
    revalidatePath("/admin/universities");

    return {
      success: true,
      updatedFields,
    };
  } catch (error) {
    console.error("Error refetching university details:", error);
    return {
      success: false,
      updatedFields: [],
      error: error instanceof Error ? error.message : "Failed to refetch university details",
    };
  }
}

