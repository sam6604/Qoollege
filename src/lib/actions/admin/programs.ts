"use server";

import { db } from "@/db/db";
import { programs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { createBulkHistoryEntries } from "./university-history";
import { validateProgram } from "@/lib/utils/program-validation";
import { getDefaultFlatFeePricing, getFlatFeePricingOverrides } from "./pricing";
import { LEVEL_API_MAPPING, LEVEL_DESIGNATION_MAPPING } from "@/constants/degree-types";
import { PricingType } from "@/types/pricing";
import { generateObject } from "ai";
import { z } from "zod";
import {
  GeminiRateLimitError,
  getGoogleGenerativeAIClient,
} from "@/lib/ai/google";

// Schema for AI response validation with coercion for better error handling
const ProgramSchema = z.object({
  title: z.string().min(1),
  level: z.coerce.number().int().min(1).max(8),
  cip_code: z.coerce.number().nullable().catch(null),
  duration: z.string().nullable().catch(null),
  credits: z.coerce.number().int().positive().nullable().catch(null),
  pricing_type: z.enum(["FLAT_FEE", "CREDIT_BASED", "UNKNOWN"]).catch("UNKNOWN"),
  flat_fee_in_state: z.coerce.number().positive().nullable().catch(null),
  flat_fee_out_of_state: z.coerce.number().positive().nullable().catch(null),
});

const ProgramsArraySchema = z.object({
  programs: z.array(ProgramSchema),
});

// Helper function to aggressively repair malformed JSON from AI
function repairJSON(jsonString: string): string {
  let repaired = jsonString;
  
  console.log(`[JSON Repair] Original length: ${repaired.length} chars`);
  
  // Step 1: Fix CIP codes with leading zeros (e.g., 01.0102 -> "01.0102", 040201 -> "040201")
  // JSON doesn't allow numbers with leading zeros, but CIP codes need them
  const beforeCipFix = repaired;
  // Match CIP codes with decimal points: 01.0102, 04.0401, etc.
  repaired = repaired.replace(/"cip_code":\s*0(\d+\.\d+)/g, '"cip_code": "0$1"');
  // Match CIP codes without decimal points but with leading zeros: 040201, 0401, 04, etc.
  // This catches 2-6 digit CIP codes with leading zero
  repaired = repaired.replace(/"cip_code":\s*0(\d{1,5})([,\s\n\r}])/g, '"cip_code": "0$1"$2');
  if (repaired !== beforeCipFix) {
    console.log(`[JSON Repair] Fixed CIP codes with leading zeros (converted to strings)`);
  }
  
  // Step 2: Fix trailing decimal points EVERYWHERE (not just at line end)
  // Pattern: "credits": 120. -> "credits": 120
  // Pattern: "cip_code": 52.0301. -> "cip_code": 52.0301
  const beforeDecimalFix = repaired;
  repaired = repaired.replace(/(\d+)\.(\s*[,}\]\n\r])/g, '$1$2');
  if (repaired !== beforeDecimalFix) {
    console.log(`[JSON Repair] Fixed trailing decimals`);
  }
  
  // Step 3: Fix incomplete number values at end of lines
  // Pattern: "key": 12<newline> -> "key": null<newline> (safer than guessing)
  repaired = repaired.replace(/:\s*(\d+)(\s*)$/gm, ': $1$2');
  
  // Step 4: Remove any trailing commas before closing braces/brackets
  const beforeCommaFix = repaired;
  repaired = repaired.replace(/,(\s*[}\]])/g, '$1');
  if (repaired !== beforeCommaFix) {
    console.log(`[JSON Repair] Removed trailing commas`);
  }
  
  // Step 5: Remove control characters (0x00-0x1F) that break JSON parsing
  // Must be careful to preserve string boundaries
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
  
  // Step 6: Handle truncated JSON - try to complete incomplete program before truncating
  const trimmed = repaired.trim();
  const isTruncated = !trimmed.endsWith('}') && !trimmed.endsWith(']');
  
  if (isTruncated) {
    console.warn(`[JSON Repair] ⚠️ WARNING: JSON appears truncated - attempting to salvage incomplete program...`);
    
    // First, try to find and complete the incomplete program object
    // Look for the last opening brace of a program object that wasn't closed
    let depth = 0;
    let lastProgramStart = -1;
    let lastCompleteObjectEnd = -1;
    let programCount = 0;
    let incompleteProgramStart = -1;
    
    for (let i = 0; i < repaired.length; i++) {
      if (repaired[i] === '{') {
        depth++;
        if (depth === 2) { // Inside a program object
          programCount++;
          lastProgramStart = i;
        }
      }
      if (repaired[i] === '}') {
        depth--;
        if (depth === 1) { // We're back at the programs array level
          lastCompleteObjectEnd = i;
          incompleteProgramStart = -1; // Reset, we found a complete one
        } else if (depth === 2 && lastProgramStart > 0) {
          // We're inside an incomplete program object
          incompleteProgramStart = lastProgramStart;
        }
      }
    }
    
    // If we found an incomplete program, try to complete it with default values
    if (incompleteProgramStart > 0 && lastCompleteObjectEnd < incompleteProgramStart) {
      const incompleteProgramText = repaired.substring(incompleteProgramStart);
      console.log(`[JSON Repair] Found incomplete program starting at position ${incompleteProgramStart}`);
      
      // Check if we have at least a title (minimum requirement)
      const hasTitle = incompleteProgramText.includes('"title"');
      
      if (hasTitle) {
        // Try to salvage the incomplete program
        const beforeIncomplete = repaired.substring(0, incompleteProgramStart);
        let incompleteText = incompleteProgramText.trim();
        
        // Remove trailing comma if present
        incompleteText = incompleteText.replace(/,\s*$/, '');
        
        // If it doesn't end with }, try to close it properly
        if (!incompleteText.endsWith('}')) {
          // Add missing fields with null/default values to make it valid
          const missingFields = [];
          if (!incompleteText.includes('"level"')) missingFields.push('"level": 3');
          if (!incompleteText.includes('"cip_code"')) missingFields.push('"cip_code": null');
          if (!incompleteText.includes('"duration"')) missingFields.push('"duration": null');
          if (!incompleteText.includes('"credits"')) missingFields.push('"credits": null');
          if (!incompleteText.includes('"pricing_type"')) missingFields.push('"pricing_type": "UNKNOWN"');
          if (!incompleteText.includes('"flat_fee_in_state"')) missingFields.push('"flat_fee_in_state": null');
          if (!incompleteText.includes('"flat_fee_out_of_state"')) missingFields.push('"flat_fee_out_of_state": null');
          
          if (missingFields.length > 0) {
            // Add comma if needed
            if (!incompleteText.endsWith(',') && !incompleteText.endsWith('{')) {
              incompleteText += ',';
            }
            incompleteText += '\n      ' + missingFields.join(',\n      ');
          }
          incompleteText += '\n    }';
        }
        
        repaired = beforeIncomplete + incompleteText + '\n  ]\n}';
        console.log(`[JSON Repair] ✓ Attempted to salvage incomplete program by adding missing fields`);
        programCount++; // Count the salvaged program
      } else {
        // No title found, truncate to last complete program
        if (lastCompleteObjectEnd > 0) {
          repaired = repaired.substring(0, lastCompleteObjectEnd + 1) + '\n  ]\n}';
          console.warn(`[JSON Repair] ⚠️ TRUNCATED: Kept ${programCount} complete programs, lost incomplete program (no title found)`);
        }
      }
    } else if (lastCompleteObjectEnd > 0) {
      // No incomplete program found, just truncate to last complete
      repaired = repaired.substring(0, lastCompleteObjectEnd + 1) + '\n  ]\n}';
      console.warn(`[JSON Repair] ⚠️ TRUNCATED: Kept ${programCount} complete programs, may have lost some incomplete ones`);
      console.warn(`[JSON Repair] Truncated to last complete program object at position ${lastCompleteObjectEnd}`);
    } else {
      console.error(`[JSON Repair] ✗ Could not find any complete program objects - JSON may be severely corrupted`);
    }
  }
  
  // Step 7: Ensure proper closing of all brackets and braces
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
  
  // Step 8: Try to parse to validate
  try {
    JSON.parse(repaired);
    console.log(`[JSON Repair] ✓ Repaired JSON is valid`);
  } catch (err) {
    console.error(`[JSON Repair] ✗ Repaired JSON still invalid:`, err instanceof Error ? err.message : err);
  }
  
  return repaired;
}

export interface RefetchProgramsResult {
  success: boolean;
  totalInserted: number;
  skippedDuplicates: number;
  totalExisting: number;
  validatedCount: number;
  invalidCount: number;
  error?: string;
  warning?: string; // Warning message if issues detected
}

/**
 * Refetch programs for a university using AI with Google Gemini (Upsert Mode)
 * - Keeps all existing programs in the database
 * - Only adds NEW programs found by AI
 * - Skips duplicates (based on title + level combination)
 * - Returns counts of inserted, skipped, and total programs
 */
export async function refetchUniversityPrograms(
  universityId: string,
  universityName: string,
  location: string
): Promise<RefetchProgramsResult> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    return {
      success: false,
      totalInserted: 0,
      skippedDuplicates: 0,
      totalExisting: 0,
      validatedCount: 0,
      invalidCount: 0,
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
      skippedDuplicates: 0,
      totalExisting: 0,
      validatedCount: 0,
      invalidCount: 0,
      error: "Not authorized to refetch programs",
    };
  }

  try {
    // Fetch existing programs count first to optimize token limits
    const existingPrograms = await db
      .select()
      .from(programs)
      .where(eq(programs.universityId, universityId));
    
    const existingProgramCount = existingPrograms.length;
    
    // Calculate dynamic maxTokens based on existing program count
    // Be more generous with limits to prevent JSON truncation
    // For small universities (< 50 programs): 12000 tokens
    // For medium universities (50-100): 24000 tokens (increased from 16000)
    // For large universities (100+): 32000 tokens (maximum)
    // This prevents wasting tokens on small universities while ensuring large ones don't get truncated
    const maxTokens = existingProgramCount === 0 
      ? 20000 // Default for new universities (unknown size)
      : existingProgramCount < 50 
        ? 12000 
        : existingProgramCount < 100 
          ? 24000 // Increased to prevent truncation for medium-sized universities
          : 32000;
    
    console.log(`[Token Config] Existing programs: ${existingProgramCount}, Setting maxTokens: ${maxTokens}`);

    // Create detailed prompt for AI
    const levelDescriptions = Object.entries(LEVEL_DESIGNATION_MAPPING)
      .map(([level, name]) => `   - ${level}: ${name}`)
      .join("\n");

    // Build context about expected program count
    const programCountContext = existingProgramCount > 0 
      ? `\nIMPORTANT: This university currently has ${existingProgramCount} programs in our database. You must find ALL programs offered by this university - search thoroughly across multiple pages of the university website, including undergraduate programs, graduate programs, certificate programs, doctoral programs, online programs, and specialized programs. We will add any NEW programs you find to our existing database (duplicates will be automatically skipped).`
      : `\nIMPORTANT: Search thoroughly across the entire university website, including all program pages, degree listings, and academic catalogs to build a comprehensive list of all programs.`;

    const prompt = `Search the web comprehensively and find ALL academic programs currently offered by ${universityName} in ${location}.${programCountContext}

CRITICAL REQUIREMENTS:
- You MUST include EVERY program offered by this university, regardless of how many there are.
- Search multiple sources: university website, academic catalog, program listings pages, department pages, graduate school pages, continuing education pages.
- Do NOT truncate, summarize, or skip programs due to length constraints.
- Include ALL programs in the JSON response, even if the list is very long (100+ programs).
- The response must be complete - do not stop early or omit any programs.
- If you find fewer programs than expected, search more thoroughly before finalizing your response.

For each program, provide the following information:

1. Program title (exact official name as listed on the university website)
2. Degree level - map to one of these numbers:
${levelDescriptions}
3. CIP code (Classification of Instructional Programs code, numeric - find the exact 2-digit or 6-digit CIP code if available)
4. Duration (e.g., "4 years", "2 years", "18 months", "60 credit hours")
5. Credits required (numeric total credits needed to complete the program, if available)
6. Pricing structure - identify which applies:
   - FLAT_FEE: Program has a fixed total cost (common for certificate programs, some master's programs)
   - CREDIT_BASED: Tuition is calculated per credit hour (most common for undergraduate and graduate programs)
   - UNKNOWN: Pricing information not clearly stated or not found
7. If FLAT_FEE, provide:
   - Flat fee for in-state/resident students (numeric amount in USD)
   - Flat fee for out-of-state/non-resident students (numeric amount in USD)

Important guidelines:
- Include ALL major programs: undergraduate, graduate, certificate, doctoral programs, professional programs
- Search across ALL departments and colleges within the university
- Include programs from: College of Arts & Sciences, Business School, Engineering School, Education School, Health Sciences, Law School, Medical School, etc.
- Be comprehensive - include all officially listed degree programs from all academic units
- For online programs, include them if they are official university offerings
- Include both full-time and part-time programs if they are separate offerings
- If a program has multiple concentrations but is fundamentally the same degree, list it once
- Be thorough and include all well-documented programs
- If information is not found for a field, set it to null rather than guessing
- REMEMBER: Complete list is more important than perfect data - include all programs even if some fields are null
- COUNT CHECK: Before finalizing, verify you've searched all major academic units and program categories

Return ONLY valid JSON in this exact format (no extra text, no markdown, no explanations):
{
  "programs": [
    {
      "title": "Program Name",
      "level": 3,
      "cip_code": null,
      "duration": "4 years",
      "credits": 120,
      "pricing_type": "CREDIT_BASED",
      "flat_fee_in_state": null,
      "flat_fee_out_of_state": null
    }
  ]
}`;

    console.log("Fetching programs with AI for:", universityName, location);

    const google = getGoogleGenerativeAIClient();

    let aiPrograms: z.infer<typeof ProgramSchema>[] | undefined;

    try {
      const result = await generateObject({
        model: google("gemini-2.5-pro") as any,
        schema: ProgramsArraySchema,
        prompt,
        temperature: 0.0,
        topP: 1,
        mode: "json",
        experimental_repairText: async ({ text }: { text: string }) => {
          console.log("Attempting to repair JSON from Gemini...");
          return repairJSON(text);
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

      console.log("Gemini response received successfully");

      // Validate the response
      if (!result.object || !result.object.programs) {
        console.error("Invalid Gemini response structure:", result);
        return {
          success: false,
          totalInserted: 0,
          skippedDuplicates: 0,
          totalExisting: existingProgramCount,
          validatedCount: 0,
          invalidCount: 0,
          error: "AI returned invalid response structure",
        };
      }

      aiPrograms = result.object.programs;
      console.log(
        `Successfully parsed ${aiPrograms.length} programs from Gemini (gemini-2.5-pro)`
      );
    } catch (parseError) {
      if (parseError instanceof GeminiRateLimitError) {
        console.warn(
          "Gemini rate limit hit while refetching programs:",
          parseError.message
        );
        return {
          success: false,
          totalInserted: 0,
          skippedDuplicates: 0,
          totalExisting: existingProgramCount,
          validatedCount: 0,
          invalidCount: 0,
          error:
            "AI service is temporarily rate limited. Please try refetching programs again in a minute.",
        };
      }

      console.error("[Gemini Parse/Error] Failed to parse AI response:", parseError);

      // Log the raw text if available for debugging
      if (parseError && typeof parseError === "object" && "text" in parseError) {
        const errorText = (parseError as any).text;
        console.error(
          "[Raw Response] First 1000 chars:",
          errorText?.substring(0, 1000)
        );
        console.error(
          "[Raw Response] Last 500 chars:",
          errorText?.substring(errorText.length - 500)
        );
      }

      return {
        success: false,
        totalInserted: 0,
        skippedDuplicates: 0,
        totalExisting: existingProgramCount,
        validatedCount: 0,
        invalidCount: 0,
        error: `Failed to parse AI response: ${
          parseError instanceof Error ? parseError.message : "Unknown error"
        }. Check server logs for detailed error context.`,
      };
    }

    if (!aiPrograms || aiPrograms.length === 0) {
      return {
        success: false,
        totalInserted: 0,
        skippedDuplicates: 0,
        totalExisting: existingProgramCount,
        validatedCount: 0,
        invalidCount: 0,
        error: "No programs found by AI",
      };
    }

    console.log(`AI found ${aiPrograms.length} programs`);

    // Use existing programs fetched earlier for deduplication
    // Create a Set of existing program keys for fast lookup (title + level)
    const existingProgramKeys = new Set(
      existingPrograms.map((p) => `${p.title.toLowerCase().trim()}|${p.level}`)
    );

    console.log(
      `Current database has ${existingProgramCount} programs. Checking for duplicates...`
    );

    // Track history entries and inserted programs
    const historyEntries: Array<{
      universityId: string;
      userId: string;
      changeType: "PROGRAM_ADD";
      entityType: "PROGRAM";
      fieldChanges: Record<string, { old: any; new: any }>;
      entityId: string;
      metadata: Record<string, any>;
    }> = [];

    const insertedPrograms = [];
    let skippedDuplicates = 0;

    // Insert only new programs (upsert logic - skip duplicates)
    for (const aiProgram of aiPrograms) {
      // Create a key for this AI program (normalized title + level)
      const programKey = `${aiProgram.title.toLowerCase().trim()}|${aiProgram.level}`;

      // Check if this program already exists
      if (existingProgramKeys.has(programKey)) {
        skippedDuplicates++;
        console.log(
          `[Duplicate] Skipping program "${aiProgram.title}" (Level ${aiProgram.level}) - already exists`
        );
        continue;
      }

      // Insert new program
      const programId = crypto.randomUUID();

      const [insertedProgram] = await db
        .insert(programs)
        .values({
          id: programId,
          universityId: universityId,
          title: aiProgram.title,
          level: aiProgram.level,
          cipCode: aiProgram.cip_code,
          duration: aiProgram.duration,
          credits: aiProgram.credits,
          pricingType: aiProgram.pricing_type,
          flatFeeInState: aiProgram.flat_fee_in_state,
          flatFeeOutOfState: aiProgram.flat_fee_out_of_state,
        })
        .returning();

      insertedPrograms.push(insertedProgram);

      // Track addition in history
      historyEntries.push({
        universityId,
        userId: userData.id,
        changeType: "PROGRAM_ADD" as const,
        entityType: "PROGRAM" as const,
        fieldChanges: {
          title: { old: null, new: aiProgram.title },
          level: { old: null, new: aiProgram.level },
          cipCode: { old: null, new: aiProgram.cip_code },
        },
        entityId: programId,
        metadata: {
          title: aiProgram.title,
          source: "AI_REFETCH_UPSERT",
        },
      });

      console.log(
        `[New Program] Inserted "${aiProgram.title}" (Level ${aiProgram.level})`
      );
    }

    // Create all history entries
    if (historyEntries.length > 0) {
      await createBulkHistoryEntries(historyEntries);
    }

    console.log(
      `✓ Upsert complete: ${insertedPrograms.length} new programs added, ${skippedDuplicates} duplicates skipped, ${existingProgramCount} existing programs retained`
    );

    // Validate inserted programs
    const flatFeeOverrides = await getFlatFeePricingOverrides(universityId);
    const defaultFlatFeeRule = await getDefaultFlatFeePricing(universityId);

    let validatedCount = 0;
    let invalidCount = 0;

    for (const program of insertedPrograms) {
      const validation = validateProgram(
        {
          id: program.id,
          title: program.title,
          level: program.level,
          duration: program.duration,
          credits: program.credits,
          cip_code: program.cipCode,
          pricing_type: program.pricingType as PricingType,
          flat_fee_in_state: program.flatFeeInState,
          flat_fee_out_of_state: program.flatFeeOutOfState,
        },
        flatFeeOverrides?.results,
        !!defaultFlatFeeRule
      );

      if (validation.isValid) {
        validatedCount++;
      } else {
        invalidCount++;
      }
    }

    // Revalidate paths
    revalidatePath(`/admin/universities/${universityId}`);
    revalidatePath("/admin/universities");

    // Build informational message about the upsert operation
    const finalTotalCount = existingProgramCount + insertedPrograms.length;
    let warning: string | undefined;
    
    if (insertedPrograms.length === 0 && aiPrograms.length > 0) {
      // All programs were duplicates - this might indicate the AI found the same programs
      warning = `No new programs added - all ${aiPrograms.length} programs found by AI already exist in the database. This is normal if the university's programs haven't changed.`;
    } else if (insertedPrograms.length > 0 && skippedDuplicates > insertedPrograms.length * 2) {
      // Many duplicates relative to new inserts - AI may be finding old programs
      warning = `Added ${insertedPrograms.length} new programs, but ${skippedDuplicates} duplicates were found. The AI may be re-discovering existing programs. Total programs now: ${finalTotalCount}.`;
    }

    return {
      success: true,
      totalInserted: insertedPrograms.length,
      skippedDuplicates,
      totalExisting: finalTotalCount,
      validatedCount,
      invalidCount,
      ...(warning && { warning }),
    };
  } catch (error) {
    console.error("Error refetching programs:", error);
    return {
      success: false,
      totalInserted: 0,
      skippedDuplicates: 0,
      totalExisting: 0,
      validatedCount: 0,
      invalidCount: 0,
      error: error instanceof Error ? error.message : "Failed to refetch programs",
    };
  }
}


