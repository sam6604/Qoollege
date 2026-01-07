"use server";

import { db } from "@/db/db";
import { extracurriculars, universities } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { createBulkHistoryEntries } from "./university-history";
import { generateObject } from "ai";
import { z } from "zod";
import {
  GeminiRateLimitError,
  getGoogleGenerativeAIClient,
} from "@/lib/ai/google";

// Helper function to repair malformed JSON from AI
function repairJSON(jsonString: string): string {
  let repaired = jsonString;
  
  console.log(`[JSON Repair] Original length: ${repaired.length} chars`);
  
  // Remove trailing commas before closing braces/brackets
  const beforeCommaFix = repaired;
  repaired = repaired.replace(/,(\s*[}\]])/g, '$1');
  if (repaired !== beforeCommaFix) {
    console.log(`[JSON Repair] Removed trailing commas`);
  }
  
  // Remove control characters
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
    
    if (inString && charCode < 32 && charCode !== 9 && charCode !== 10 && charCode !== 13) {
      continue;
    }
    
    cleaned += char;
  }
  
  repaired = cleaned;
  
  // Ensure proper closing of brackets and braces
  const openBraces = (repaired.match(/{/g) || []).length;
  const closeBraces = (repaired.match(/}/g) || []).length;
  const openBrackets = (repaired.match(/\[/g) || []).length;
  const closeBrackets = (repaired.match(/\]/g) || []).length;
  
  if (openBrackets > closeBrackets) {
    const missing = openBrackets - closeBrackets;
    for (let i = 0; i < missing; i++) {
      repaired += '\n]';
    }
  }
  
  if (openBraces > closeBraces) {
    const missing = openBraces - closeBraces;
    for (let i = 0; i < missing; i++) {
      repaired += '\n}';
    }
  }
  
  console.log(`[JSON Repair] Final length: ${repaired.length} chars`);
  
  try {
    JSON.parse(repaired);
    console.log(`[JSON Repair] ✓ Repaired JSON is valid`);
  } catch (err) {
    console.error(`[JSON Repair] ✗ Repaired JSON still invalid:`, err instanceof Error ? err.message : err);
  }
  
  return repaired;
}

// Schema for AI response validation
const ExtracurricularSchema = z.object({
  title: z.string().min(1),
});

const ExtracurricularsArraySchema = z.object({
  extracurriculars: z.array(ExtracurricularSchema),
});

export interface RefetchExtracurricularsResult {
  success: boolean;
  totalInserted: number;
  error?: string;
}

/**
 * Refetch all extracurriculars for a university using AI with Google Search grounding
 */
export async function refetchUniversityExtracurriculars(
  universityId: string,
  universityName: string,
  location: string
): Promise<RefetchExtracurricularsResult> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    return {
      success: false,
      totalInserted: 0,
      error: "Unauthorized",
    };
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    return {
      success: false,
      totalInserted: 0,
      error: "Not authorized to refetch extracurriculars",
    };
  }

  try {
    // Fetch university to get website
    const [university] = await db
      .select({ website: universities.website })
      .from(universities)
      .where(eq(universities.id, universityId))
      .limit(1);
    
    const universityWebsite = university?.website ? `\n\nUniversity website: ${university.website}\nIMPORTANT: Visit this official website directly to find clubs and organizations.` : "";
    
    const prompt = `Search the web and find ALL extracurricular activities, clubs, and organizations currently offered by ${universityName} in ${location}.${universityWebsite}

For each extracurricular activity, provide:
1. Activity name (e.g., "Chess Club", "Drama Society", "Debate Team", "Student Government", "Environmental Club")

Important guidelines:
- Include ALL student clubs, organizations, and extracurricular activities
- Include academic clubs, cultural clubs, hobby clubs, service organizations, etc.
- Include student government and leadership organizations
- Be comprehensive - include all officially listed extracurricular activities
- Use the exact official name as listed on the university website
- If information is not found, return an empty array

Return ONLY valid JSON in this exact format (no extra text, no markdown, no explanations):
{
  "extracurriculars": [
    {
      "title": "Chess Club"
    },
    {
      "title": "Drama Society"
    },
    {
      "title": "Debate Team"
    }
  ]
}`;

    console.log("Fetching extracurriculars with AI for:", universityName, location);

    const google = getGoogleGenerativeAIClient();

    let aiExtracurriculars;
    
    try {
      const result = await generateObject({
        model: google("gemini-2.5-pro") as any,
        schema: ExtracurricularsArraySchema,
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
      
      if (!result.object || !result.object.extracurriculars) {
        console.error("Invalid AI response structure:", result);
        return {
          success: false,
          totalInserted: 0,
          error: "AI returned invalid response structure",
        };
      }

      aiExtracurriculars = result.object.extracurriculars;
      console.log(`Successfully parsed ${aiExtracurriculars.length} extracurriculars`);
    } catch (parseError) {
      if (parseError instanceof GeminiRateLimitError) {
        console.warn(
          "Gemini rate limit hit while refetching extracurriculars:",
          parseError.message
        );
        return {
          success: false,
          totalInserted: 0,
          error:
            "AI service is temporarily rate limited. Please try refetching extracurriculars again in a minute.",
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
        totalInserted: 0,
        error: `Failed to parse AI response: ${parseError instanceof Error ? parseError.message : "Unknown error"}. Check server logs for detailed error context.`,
      };
    }

    if (!aiExtracurriculars || aiExtracurriculars.length === 0) {
      console.log("[AI Response] Extracurriculars array is empty. AI may not have found any extracurricular activities.");
      return {
        success: false,
        totalInserted: 0,
        error: "AI could not find any extracurricular activities. The university may not list clubs/organizations publicly, or the search did not return relevant results.",
      };
    }

    console.log(`AI found ${aiExtracurriculars.length} extracurriculars`);

    // Fetch existing extracurriculars to track deletions
    const existingExtracurriculars = await db
      .select()
      .from(extracurriculars)
      .where(eq(extracurriculars.universityId, universityId));

    // Delete all existing extracurriculars for this university
    await db.delete(extracurriculars).where(eq(extracurriculars.universityId, universityId));

    // Track deletions in history
    const historyEntries: Array<{
      universityId: string;
      userId: string;
      changeType: "EXTRACURRICULARS_DELETE" | "EXTRACURRICULARS_ADD";
      entityType: "EXTRACURRICULAR";
      fieldChanges: Record<string, { old: any; new: any }>;
      entityId: string;
      metadata: Record<string, any>;
    }> = existingExtracurriculars.map((extracurricular) => ({
      universityId,
      userId: userData.id,
      changeType: "EXTRACURRICULARS_DELETE" as const,
      entityType: "EXTRACURRICULAR" as const,
      fieldChanges: {
        title: { old: extracurricular.title, new: null },
      },
      entityId: extracurricular.id,
      metadata: { 
        title: extracurricular.title,
        source: "AI_REFETCH",
      },
    }));

    // Insert new extracurriculars
    const insertedExtracurriculars = [];
    for (const aiExtracurricular of aiExtracurriculars) {
      const extracurricularId = crypto.randomUUID();
      
      const [insertedExtracurricular] = await db
        .insert(extracurriculars)
        .values({
          id: extracurricularId,
          universityId: universityId,
          title: aiExtracurricular.title,
        })
        .returning();

      insertedExtracurriculars.push(insertedExtracurricular);

      // Track addition in history
      historyEntries.push({
        universityId,
        userId: userData.id,
        changeType: "EXTRACURRICULARS_ADD" as const,
        entityType: "EXTRACURRICULAR" as const,
        fieldChanges: {
          title: { old: null, new: aiExtracurricular.title },
        },
        entityId: extracurricularId,
        metadata: { 
          title: aiExtracurricular.title,
          source: "AI_REFETCH",
        },
      });
    }

    // Create all history entries
    if (historyEntries.length > 0) {
      await createBulkHistoryEntries(historyEntries);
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
      totalInserted: insertedExtracurriculars.length,
    };
  } catch (error) {
    console.error("Error refetching extracurriculars:", error);
    return {
      success: false,
      totalInserted: 0,
      error: error instanceof Error ? error.message : "Failed to refetch extracurriculars",
    };
  }
}

