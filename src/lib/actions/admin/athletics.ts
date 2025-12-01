"use server";

import { db } from "@/db/db";
import { athletics, universities } from "@/db/schema";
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
const AthleticSchema = z.object({
  title: z.string().min(1),
  gender: z.enum(["Male", "Female", "Coed", "Co-ed"]).catch("Male"),
  division: z.enum(["Division I", "Division II", "Division III", "NAIA"]).catch("Division I"),
});

const AthleticsArraySchema = z.object({
  athletics: z.array(AthleticSchema),
});

export interface RefetchAthleticsResult {
  success: boolean;
  totalInserted: number;
  error?: string;
}

/**
 * Refetch all athletics for a university using AI with Google Search grounding
 */
export async function refetchUniversityAthletics(
  universityId: string,
  universityName: string,
  location: string
): Promise<RefetchAthleticsResult> {
  const universityIdValidation = z
    .string()
    .uuid("Invalid university identifier");

  const parsedUniversityId = universityIdValidation.safeParse(universityId);

  if (!parsedUniversityId.success) {
    return {
      success: false,
      totalInserted: 0,
      error: "Invalid university identifier",
    };
  }

  const safeUniversityId = parsedUniversityId.data;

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
      error: "Not authorized to refetch athletics",
    };
  }

  try {
    // Fetch university to get website
    const [university] = await db
      .select({ website: universities.website })
      .from(universities)
      .where(eq(universities.id, safeUniversityId))
      .limit(1);
    
    const universityWebsite = university?.website ? `\n\nUniversity website: ${university.website}\nIMPORTANT: Visit this official website directly to find athletic programs.` : "";
    
    const prompt = `Search the web and find ALL athletic programs currently offered by ${universityName} in ${location}.${universityWebsite}

For each athletic program, provide:
1. Sport name (e.g., "Football", "Basketball", "Soccer", "Tennis")
2. Gender: "Male", "Female", or "Coed"/"Co-ed"
3. Division: "Division I", "Division II", "Division III", or "NAIA"

Important guidelines:
- Include ALL varsity sports offered by the university
- Include both men's and women's teams separately (e.g., "Men's Basketball" and "Women's Basketball")
- Include coed sports if applicable
- Be comprehensive - include all officially listed athletic programs
- If information is not found for a field, use defaults: gender="Male", division="Division I"

Return ONLY valid JSON in this exact format (no extra text, no markdown, no explanations):
{
  "athletics": [
    {
      "title": "Football",
      "gender": "Male",
      "division": "Division I"
    },
    {
      "title": "Basketball",
      "gender": "Female",
      "division": "Division I"
    }
  ]
}`;

    console.log("Fetching athletics with AI for:", universityName, location);

    const google = getGoogleGenerativeAIClient();

    let aiAthletics;
    
    try {
      const result = await generateObject({
        model: google("gemini-2.0-flash", {
          structuredOutputs: false,
        }),
        schema: AthleticsArraySchema,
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
      
      if (!result.object || !result.object.athletics) {
        console.error("Invalid AI response structure:", result);
        return {
          success: false,
          totalInserted: 0,
          error: "AI returned invalid response structure",
        };
      }

      aiAthletics = result.object.athletics;
      console.log(`Successfully parsed ${aiAthletics.length} athletics`);
    } catch (parseError) {
      if (parseError instanceof GeminiRateLimitError) {
        console.warn(
          "Gemini rate limit hit while refetching athletics:",
          parseError.message
        );
        return {
          success: false,
          totalInserted: 0,
          error:
            "AI service is temporarily rate limited. Please try refetching athletics again in a minute.",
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

    if (!aiAthletics || aiAthletics.length === 0) {
      console.log("[AI Response] Athletics array is empty. AI may not have found any athletic programs.");
      return {
        success: false,
        totalInserted: 0,
        error: "AI could not find any athletic programs. The university may not list athletics publicly, or the search did not return relevant results.",
      };
    }

    console.log(`AI found ${aiAthletics.length} athletics`);

    // Fetch existing athletics and replace with new data inside a transaction
    let existingAthletics: Array<{
      id: string;
      title: string | null;
    }> = [];

    const insertedAthletics: Array<{
      id: string;
      title: string | null;
      gender: string | null;
      division: string | null;
    }> = [];

    await db.transaction(async (tx) => {
      existingAthletics = await tx
        .select({
          id: athletics.id,
          title: athletics.title,
        })
        .from(athletics)
        .where(eq(athletics.universityId, safeUniversityId));

      await tx.delete(athletics).where(eq(athletics.universityId, safeUniversityId));

      for (const aiAthletic of aiAthletics) {
        const athleticId = crypto.randomUUID();

        const [insertedAthletic] = await tx
          .insert(athletics)
          .values({
            id: athleticId,
            universityId: safeUniversityId,
            title: aiAthletic.title,
            gender: aiAthletic.gender,
            division: aiAthletic.division,
          })
          .returning({
            id: athletics.id,
            title: athletics.title,
            gender: athletics.gender,
            division: athletics.division,
          });

        insertedAthletics.push(insertedAthletic);
      }
    });

    // Track deletions in history
    const historyEntries: Array<{
      universityId: string;
      userId: string;
      changeType: "ATHLETICS_DELETE" | "ATHLETICS_ADD";
      entityType: "ATHLETICS";
      fieldChanges: Record<string, { old: any; new: any }>;
      entityId: string;
      metadata: Record<string, any>;
    }> = existingAthletics.map((athletic) => ({
      universityId: safeUniversityId,
      userId: userData.id,
      changeType: "ATHLETICS_DELETE" as const,
      entityType: "ATHLETICS" as const,
      fieldChanges: {
        title: { old: athletic.title, new: null },
      },
      entityId: athletic.id,
      metadata: { 
        title: athletic.title,
        source: "AI_REFETCH",
      },
    }));

    // Track additions in history
    for (const inserted of insertedAthletics) {
      historyEntries.push({
        universityId: safeUniversityId,
        userId: userData.id,
        changeType: "ATHLETICS_ADD" as const,
        entityType: "ATHLETICS" as const,
        fieldChanges: {
          title: { old: null, new: inserted.title },
          gender: { old: null, new: inserted.gender },
          division: { old: null, new: inserted.division },
        },
        entityId: inserted.id,
        metadata: {
          title: inserted.title,
          source: "AI_REFETCH",
        },
      });
    }

    // Create all history entries
    if (historyEntries.length > 0) {
      await createBulkHistoryEntries(historyEntries);
    }

    // Revalidate paths
    revalidatePath(`/admin/universities/${safeUniversityId}`);
    revalidatePath("/admin/universities");

    return {
      success: true,
      totalInserted: insertedAthletics.length,
    };
  } catch (error) {
    console.error("Error refetching athletics:", error);
    return {
      success: false,
      totalInserted: 0,
      error: error instanceof Error ? error.message : "Failed to refetch athletics",
    };
  }
}

