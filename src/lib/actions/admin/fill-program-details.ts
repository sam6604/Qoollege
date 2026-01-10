"use server";

import { db } from "@/db/db";
import { programs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { createBulkHistoryEntries } from "./university-history";
import { LEVEL_DESIGNATION_MAPPING } from "@/constants/degree-types";
import { PricingType } from "@/types/pricing";
import { validateProgram } from "@/lib/utils/program-validation";
import { getDefaultFlatFeePricing, getFlatFeePricingOverrides } from "./pricing";
import type { FlatFeePricingRule, FlatFeePricingRulesResponse } from "@/types/pricing";
import { generateObject } from "ai";
import { z } from "zod";
import {
  GeminiRateLimitError,
  getGoogleGenerativeAIClient,
} from "@/lib/ai/google";

// Schema for AI response with estimation flags
const FieldValueSchema = z.object({
  value: z.union([z.string(), z.number(), z.null()]),
  is_estimated: z.boolean(),
});

const FillDetailsResponseSchema = z.object({
  cip_code: FieldValueSchema.optional(),
  duration: FieldValueSchema.optional(),
  credits: FieldValueSchema.optional(),
  pricing_type: FieldValueSchema.optional(),
  flat_fee_in_state: FieldValueSchema.optional(),
  flat_fee_out_of_state: FieldValueSchema.optional(),
});

export interface FillDetailsResult {
  success: boolean;
  updatedFields: string[];
  estimatedFields: string[];
  error?: string;
}

/**
 * Fill missing details for a single program using AI
 * - Searches for official data first
 * - Falls back to estimation if official data not available
 * - Sets is_estimated flag if any field was estimated
 * 
 * @param programId - The ID of the program to fill details for
 * @param universityName - The name of the university
 * @param programTitle - The title of the program
 * @param programLevel - The level of the program
 * @param flatFeeOverrides - Optional: Pre-fetched flat fee pricing overrides (to avoid N+1 queries)
 * @param defaultFlatFeeRule - Optional: Pre-fetched default flat fee rule (to avoid N+1 queries)
 */
export async function fillProgramDetails(
  programId: string,
  universityName: string,
  programTitle: string,
  programLevel: number,
  flatFeeOverrides?: FlatFeePricingRulesResponse | null,
  defaultFlatFeeRule?: FlatFeePricingRule | null
): Promise<FillDetailsResult> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    return {
      success: false,
      updatedFields: [],
      estimatedFields: [],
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
      estimatedFields: [],
      error: "Not authorized to fill program details",
    };
  }

  try {
    // Fetch current program from DB
    const [currentProgram] = await db
      .select()
      .from(programs)
      .where(eq(programs.id, programId))
      .limit(1);

    if (!currentProgram) {
      return {
        success: false,
        updatedFields: [],
        estimatedFields: [],
        error: "Program not found",
      };
    }

    // Fetch flat fee pricing rules for validation context (only if not provided)
    // This optimization avoids N+1 queries when called from batch operations
    const pricingOverrides = flatFeeOverrides ?? await getFlatFeePricingOverrides(currentProgram.universityId);
    const pricingDefaultRule = defaultFlatFeeRule ?? await getDefaultFlatFeePricing(currentProgram.universityId);

    // Use validation function to determine what's actually missing/invalid
    const validation = validateProgram(
      {
        id: currentProgram.id,
        title: currentProgram.title,
        level: currentProgram.level,
        duration: currentProgram.duration,
        credits: currentProgram.credits,
        cip_code: currentProgram.cipCode,
        pricing_type: currentProgram.pricingType as PricingType,
        flat_fee_in_state: currentProgram.flatFeeInState,
        flat_fee_out_of_state: currentProgram.flatFeeOutOfState,
      },
      pricingOverrides?.results,
      !!pricingDefaultRule
    );

    // Identify missing fields based on validation + additional useful fields
    const missingFields: string[] = [];
    
    // Add validation missing fields
    missingFields.push(...validation.missingFields);
    
    // Add validation errors as fields to fill
    if (validation.errors.length > 0) {
      // If pricing type is UNKNOWN, we need to fill it
      if (currentProgram.pricingType === "UNKNOWN" || !currentProgram.pricingType) {
        if (!missingFields.includes("Pricing Type")) {
          missingFields.push("Pricing Type");
        }
      }
      // If flat fee pricing not configured, we might need to fill flat fees
      if (validation.errors.some(e => e.includes("Flat fee pricing not configured"))) {
        if (currentProgram.pricingType === "FLAT_FEE") {
          if (currentProgram.flatFeeInState === null || currentProgram.flatFeeInState === undefined) {
            if (!missingFields.includes("Flat Fee (In-State)")) {
              missingFields.push("Flat Fee (In-State)");
            }
          }
          if (currentProgram.flatFeeOutOfState === null || currentProgram.flatFeeOutOfState === undefined) {
            if (!missingFields.includes("Flat Fee (Out-of-State)")) {
              missingFields.push("Flat Fee (Out-of-State)");
            }
          }
        }
      }
    }
    
    // Also check for duration (useful field even if not required for validation)
    // Check for null, undefined, or empty string
    if (!currentProgram.duration || currentProgram.duration.trim() === "") {
      if (!missingFields.includes("Duration")) {
        missingFields.push("Duration");
      }
    }
    
    // Also check for credits if pricing type is CREDIT_BASED (required for credit-based)
    if (currentProgram.pricingType === "CREDIT_BASED") {
      if (currentProgram.credits === null || currentProgram.credits === undefined || currentProgram.credits <= 0) {
        if (!missingFields.includes("Credits")) {
          missingFields.push("Credits");
        }
      }
    }

    // If program is already valid and has all useful fields, return early
    if (validation.isValid && currentProgram.duration && currentProgram.duration.trim() !== "") {
      return {
        success: true,
        updatedFields: [],
        estimatedFields: [],
      };
    }

    // If no fields to fill, return early
    if (missingFields.length === 0) {
      return {
        success: true,
        updatedFields: [],
        estimatedFields: [],
      };
    }
    
    console.log(`[Fill Details] Missing fields detected: ${missingFields.join(", ")}`);
    console.log(`[Fill Details] Validation result - isValid: ${validation.isValid}, missingFields: ${validation.missingFields.join(", ")}, errors: ${validation.errors.join(", ")}`);

    console.log(
      `[Fill Details] Program "${programTitle}" missing: ${missingFields.join(", ")}`
    );

    // Build AI prompt
    const levelName = LEVEL_DESIGNATION_MAPPING[programLevel] || "Unknown Level";
    const missingFieldsList = missingFields.map((f) => `- ${f}`).join("\n");

    const prompt = `You are searching for detailed information about the "${programTitle}" program (${levelName}) at ${universityName}.

MISSING FIELDS TO FIND:
${missingFieldsList}

STRICT SEARCH PROTOCOL - PROCESS EACH FIELD INDIVIDUALLY:

For EACH missing field listed above, you MUST follow this exact process:

STEP 1 - GROUNDING SEARCH FOR THIS FIELD (MANDATORY FIRST):
1. Use Google Search grounding to search specifically for THIS field:
   - Search query: "${programTitle}" "${universityName}" "[field-specific search terms]"
   - Search sources: ${universityName}'s official website, program catalogs, academic pages, tuition schedules
   - Extract data ONLY from official university sources found via grounding
   - If found via grounding: Set is_estimated: false and use the value from grounding

STEP 2 - ESTIMATION FOR THIS FIELD (ONLY IF STEP 1 FAILED):
2. ONLY if grounding search for THIS field returns NO results:
   - Set is_estimated: true
   - Provide reasonable estimate based on:
     * Similar programs at ${universityName} (if found via grounding for other fields)
     * Industry standards for ${levelName} programs
     * Comparable programs at similar institutions
   - DO NOT estimate if you found ANY official data via grounding for this field

FIELD-SPECIFIC GROUNDING SEARCH QUERIES:

${missingFields.map(field => {
  if (field === "CIP Code") {
    return `- CIP Code: Search "${programTitle}" "${universityName}" "CIP code" OR "${programTitle}" "${universityName}" "classification code" OR search official CIP database at nces.ed.gov/ipeds/cipcode`;
  } else if (field === "Duration") {
    return `- Duration: Search "${programTitle}" "${universityName}" "duration" OR "${programTitle}" "${universityName}" "length" OR "${programTitle}" "${universityName}" "time to complete"`;
  } else if (field === "Credits") {
    return `- Credits: Search "${programTitle}" "${universityName}" "credits" OR "${programTitle}" "${universityName}" "credit hours" OR "${programTitle}" "${universityName}" "total credits required"`;
  } else if (field === "Pricing Type") {
    return `- Pricing Type: Search "${programTitle}" "${universityName}" "tuition" OR "${programTitle}" "${universityName}" "cost" OR "${programTitle}" "${universityName}" "pricing" OR "${programTitle}" "${universityName}" "fee structure"`;
  } else if (field === "Flat Fee (In-State)") {
    return `- Flat Fee (In-State): Search "${programTitle}" "${universityName}" "in-state tuition" OR "${programTitle}" "${universityName}" "resident cost" OR "${programTitle}" "${universityName}" "flat fee in-state"`;
  } else if (field === "Flat Fee (Out-of-State)") {
    return `- Flat Fee (Out-of-State): Search "${programTitle}" "${universityName}" "out-of-state tuition" OR "${programTitle}" "${universityName}" "non-resident cost" OR "${programTitle}" "${universityName}" "flat fee out-of-state"`;
  }
  return `- ${field}: Search "${programTitle}" "${universityName}" "${field.toLowerCase()}"`;
}).join("\n")}

CRITICAL RULES (APPLY TO EACH FIELD INDIVIDUALLY):
- For EACH field: Do grounding search FIRST, then estimate ONLY if grounding fails
- NEVER set is_estimated: false if you did not find the data via grounding search for that specific field
- NEVER set is_estimated: true if you found official data via grounding for that field
- You MUST fill ALL missing fields - use estimation only as last resort for each field
- Process each field independently - one field's grounding success/failure does not affect others

FIELD SPECIFICATIONS:
- CIP Code: Numeric 2-digit or 6-digit Classification of Instructional Programs code (e.g., 14.0201). Search university catalog, program listing, or official CIP database.
- Duration: String format like "4 years", "2 years", "18 months", etc. Search program requirements or course catalog.
- Credits: Integer number of total credits required (e.g., 120, 60, 30). Search program requirements or degree plan.
- Pricing Type: Must be one of: "CREDIT_BASED", "FLAT_FEE", or "UNKNOWN". Search tuition pages, fee schedules, or program cost information.
  
  ESTIMATION GUIDELINES (if grounding search fails):
  - Most undergraduate programs (Bachelor's, Associate's): Typically CREDIT_BASED
  - Most graduate programs (Master's, PhD): Typically CREDIT_BASED
  - Professional programs (MBA, Law, Medical, Executive programs): Often FLAT_FEE
  - Certificate programs: Often FLAT_FEE
  - Online programs: Typically CREDIT_BASED
  - Executive/Professional development programs: Often FLAT_FEE
  - If program title contains "Executive", "Professional", "Certificate", or similar: Prefer FLAT_FEE
  - If uncertain, default to CREDIT_BASED (most common) and set is_estimated: true
  
- Flat Fee In-State: Numeric amount in USD (only if pricing type is FLAT_FEE). Search tuition and fee schedules.
- Flat Fee Out-of-State: Numeric amount in USD (only if pricing type is FLAT_FEE). Search tuition and fee schedules.

Return ONLY valid JSON with this exact structure (include ALL missing fields):
{
  "cip_code": { "value": 14.0201, "is_estimated": false },
  "duration": { "value": "4 years", "is_estimated": false },
  "credits": { "value": 120, "is_estimated": true },
  "pricing_type": { "value": "CREDIT_BASED", "is_estimated": false },
  "flat_fee_in_state": { "value": null, "is_estimated": false },
  "flat_fee_out_of_state": { "value": null, "is_estimated": false }
}`;

    console.log("[Fill Details] Calling AI to fill missing fields...");

    const google = getGoogleGenerativeAIClient();

    let aiResponse: z.infer<typeof FillDetailsResponseSchema> | undefined;

    try {
      const result = await generateObject({
        model: google("gemini-2.5-pro") as any,
        schema: FillDetailsResponseSchema,
        prompt,
        temperature: 0.0,
        topP: 1,
        mode: "json",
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

      aiResponse = result.object;
      console.log("[Fill Details] AI response received");
    } catch (parseError) {
      if (parseError instanceof GeminiRateLimitError) {
        return {
          success: false,
          updatedFields: [],
          estimatedFields: [],
          error:
            "AI service is temporarily rate limited. Please try again in a minute.",
        };
      }

      console.error("[Fill Details] Failed to get AI response:", parseError);
      return {
        success: false,
        updatedFields: [],
        estimatedFields: [],
        error: `Failed to get AI response: ${
          parseError instanceof Error ? parseError.message : "Unknown error"
        }`,
      };
    }

    if (!aiResponse) {
      return {
        success: false,
        updatedFields: [],
        estimatedFields: [],
        error: "No response from AI",
      };
    }

    // Build update object and track changes
    const updateData: any = {};
    const updatedFields: string[] = [];
    const estimatedFields: string[] = [];
    const historyEntries: Array<{
      universityId: string;
      userId: string;
      changeType: "PROGRAM_UPDATE";
      entityType: "PROGRAM";
      fieldChanges: Record<string, { old: any; new: any }>;
      entityId: string;
      metadata: Record<string, any>;
    }> = [];

    let hasEstimatedData = false;

    // Process each field
    if (aiResponse.cip_code && currentProgram.cipCode == null) {
      const newCipCode = aiResponse.cip_code.value as number | null;
      // Only update if we have a valid non-null value that's different
      if (newCipCode != null && newCipCode !== currentProgram.cipCode) {
        updateData.cipCode = newCipCode;
        updatedFields.push("CIP Code");
        if (aiResponse.cip_code.is_estimated) {
          estimatedFields.push("CIP Code");
          hasEstimatedData = true;
        }
        historyEntries.push({
          universityId: currentProgram.universityId,
          userId: userData.id,
          changeType: "PROGRAM_UPDATE" as const,
          entityType: "PROGRAM" as const,
          fieldChanges: {
            cipCode: { old: currentProgram.cipCode, new: newCipCode },
          },
          entityId: programId,
          metadata: {
            title: programTitle,
            source: "AI_FILL_DETAILS",
            isEstimated: aiResponse.cip_code.is_estimated,
          },
        });
      }
    }

    if (aiResponse.duration && !currentProgram.duration) {
      const newDuration = aiResponse.duration.value as string | null;
      // Only update if we have a valid non-empty string that's different
      if (newDuration && newDuration.trim() !== "" && newDuration !== currentProgram.duration) {
        updateData.duration = newDuration;
        updatedFields.push("Duration");
        if (aiResponse.duration.is_estimated) {
          estimatedFields.push("Duration");
          hasEstimatedData = true;
        }
        historyEntries.push({
          universityId: currentProgram.universityId,
          userId: userData.id,
          changeType: "PROGRAM_UPDATE" as const,
          entityType: "PROGRAM" as const,
          fieldChanges: {
            duration: { old: currentProgram.duration, new: newDuration },
          },
          entityId: programId,
          metadata: {
            title: programTitle,
            source: "AI_FILL_DETAILS",
            isEstimated: aiResponse.duration.is_estimated,
          },
        });
      }
    }

    if (aiResponse.credits && currentProgram.credits == null) {
      const newCredits = aiResponse.credits.value as number | null;
      // Only update if we have a valid non-null value that's different
      if (newCredits != null && newCredits > 0 && newCredits !== currentProgram.credits) {
        updateData.credits = newCredits;
        updatedFields.push("Credits");
        if (aiResponse.credits.is_estimated) {
          estimatedFields.push("Credits");
          hasEstimatedData = true;
        }
        historyEntries.push({
          universityId: currentProgram.universityId,
          userId: userData.id,
          changeType: "PROGRAM_UPDATE" as const,
          entityType: "PROGRAM" as const,
          fieldChanges: {
            credits: { old: currentProgram.credits, new: newCredits },
          },
          entityId: programId,
          metadata: {
            title: programTitle,
            source: "AI_FILL_DETAILS",
            isEstimated: aiResponse.credits.is_estimated,
          },
        });
      }
    }

    if (aiResponse.pricing_type && (currentProgram.pricingType === "UNKNOWN" || !currentProgram.pricingType)) {
      const newPricingType = aiResponse.pricing_type.value as string;
      // Only update if we have a valid value that's different from UNKNOWN
      if (newPricingType && newPricingType !== "UNKNOWN" && newPricingType !== currentProgram.pricingType) {
        updateData.pricingType = newPricingType;
        updatedFields.push("Pricing Type");
        if (aiResponse.pricing_type.is_estimated) {
          estimatedFields.push("Pricing Type");
          hasEstimatedData = true;
        }
        historyEntries.push({
          universityId: currentProgram.universityId,
          userId: userData.id,
          changeType: "PROGRAM_UPDATE" as const,
          entityType: "PROGRAM" as const,
          fieldChanges: {
            pricingType: { old: currentProgram.pricingType, new: newPricingType },
          },
          entityId: programId,
          metadata: {
            title: programTitle,
            source: "AI_FILL_DETAILS",
            isEstimated: aiResponse.pricing_type.is_estimated,
          },
        });
      }
    }

    if (aiResponse.flat_fee_in_state && currentProgram.flatFeeInState == null) {
      const newFlatFee = aiResponse.flat_fee_in_state.value as number | null;
      // Only update if we have a valid positive value that's different
      if (newFlatFee != null && newFlatFee > 0 && newFlatFee !== currentProgram.flatFeeInState) {
        updateData.flatFeeInState = newFlatFee;
        updatedFields.push("Flat Fee (In-State)");
        if (aiResponse.flat_fee_in_state.is_estimated) {
          estimatedFields.push("Flat Fee (In-State)");
          hasEstimatedData = true;
        }
        historyEntries.push({
          universityId: currentProgram.universityId,
          userId: userData.id,
          changeType: "PROGRAM_UPDATE" as const,
          entityType: "PROGRAM" as const,
          fieldChanges: {
            flatFeeInState: { old: currentProgram.flatFeeInState, new: newFlatFee },
          },
          entityId: programId,
          metadata: {
            title: programTitle,
            source: "AI_FILL_DETAILS",
            isEstimated: aiResponse.flat_fee_in_state.is_estimated,
          },
        });
      }
    }

    if (aiResponse.flat_fee_out_of_state && currentProgram.flatFeeOutOfState == null) {
      const newFlatFee = aiResponse.flat_fee_out_of_state.value as number | null;
      // Only update if we have a valid positive value that's different
      if (newFlatFee != null && newFlatFee > 0 && newFlatFee !== currentProgram.flatFeeOutOfState) {
        updateData.flatFeeOutOfState = newFlatFee;
        updatedFields.push("Flat Fee (Out-of-State)");
        if (aiResponse.flat_fee_out_of_state.is_estimated) {
          estimatedFields.push("Flat Fee (Out-of-State)");
          hasEstimatedData = true;
        }
        historyEntries.push({
          universityId: currentProgram.universityId,
          userId: userData.id,
          changeType: "PROGRAM_UPDATE" as const,
          entityType: "PROGRAM" as const,
          fieldChanges: {
            flatFeeOutOfState: { old: currentProgram.flatFeeOutOfState, new: newFlatFee },
          },
          entityId: programId,
          metadata: {
            title: programTitle,
            source: "AI_FILL_DETAILS",
            isEstimated: aiResponse.flat_fee_out_of_state.is_estimated,
          },
        });
      }
    }

    // Set is_estimated flag if any field was estimated
    // Only set it if we actually updated something with estimated data
    if (hasEstimatedData) {
      updateData.isEstimated = true;
    } else if (currentProgram.isEstimated && updatedFields.length > 0) {
      updateData.isEstimated = false;
    }

    // Update program if there are actual meaningful changes
    // Filter out is_estimated if it's the only change and we didn't add new estimated data or unset it
    const meaningfulUpdates = Object.keys(updateData).filter(key => {
      if (key === "isEstimated") {
        return hasEstimatedData || (updateData.isEstimated === false && currentProgram.isEstimated);
      }
      return true;
    });

    if (meaningfulUpdates.length > 0) {
      // Log detailed field updates
      console.log(`[Fill Details] ========================================`);
      console.log(`[Fill Details] Program: "${programTitle}" (ID: ${programId})`);
      console.log(`[Fill Details] University: ${universityName}`);
      console.log(`[Fill Details] ========================================`);
      console.log(`[Fill Details] Fields Updated: ${updatedFields.length}`);
      console.log(`[Fill Details] Estimated Fields: ${estimatedFields.length}`);
      console.log(`[Fill Details] ----------------------------------------`);
      
      // Log each field update with old/new values (only log fields that were actually updated)
      if (updateData.cipCode !== undefined) {
        console.log(`[Fill Details] ✓ CIP Code:`);
        console.log(`[Fill Details]   Old: ${currentProgram.cipCode ?? 'null'}`);
        console.log(`[Fill Details]   New: ${updateData.cipCode}`);
        const cipField = aiResponse.cip_code;
        console.log(`[Fill Details]   Estimated: ${cipField?.is_estimated ? 'YES ⚠️' : 'NO ✓'}`);
      }
      
      if (updateData.duration !== undefined) {
        console.log(`[Fill Details] ✓ Duration:`);
        console.log(`[Fill Details]   Old: ${currentProgram.duration ?? 'null'}`);
        console.log(`[Fill Details]   New: ${updateData.duration}`);
        const durationField = aiResponse.duration;
        console.log(`[Fill Details]   Estimated: ${durationField?.is_estimated ? 'YES ⚠️' : 'NO ✓'}`);
      }
      
      if (updateData.credits !== undefined) {
        console.log(`[Fill Details] ✓ Credits:`);
        console.log(`[Fill Details]   Old: ${currentProgram.credits ?? 'null'}`);
        console.log(`[Fill Details]   New: ${updateData.credits}`);
        const creditsField = aiResponse.credits;
        console.log(`[Fill Details]   Estimated: ${creditsField?.is_estimated ? 'YES ⚠️' : 'NO ✓'}`);
      }
      
      if (updateData.pricingType !== undefined) {
        console.log(`[Fill Details] ✓ Pricing Type:`);
        console.log(`[Fill Details]   Old: ${currentProgram.pricingType ?? 'null'}`);
        console.log(`[Fill Details]   New: ${updateData.pricingType}`);
        const pricingField = aiResponse.pricing_type;
        console.log(`[Fill Details]   Estimated: ${pricingField?.is_estimated ? 'YES ⚠️' : 'NO ✓'}`);
      }
      
      if (updateData.flatFeeInState !== undefined) {
        console.log(`[Fill Details] ✓ Flat Fee (In-State):`);
        console.log(`[Fill Details]   Old: ${currentProgram.flatFeeInState ?? 'null'}`);
        console.log(`[Fill Details]   New: ${updateData.flatFeeInState ?? 'null'}`);
        const flatFeeInField = aiResponse.flat_fee_in_state;
        console.log(`[Fill Details]   Estimated: ${flatFeeInField?.is_estimated ? 'YES ⚠️' : 'NO ✓'}`);
      }
      
      if (updateData.flatFeeOutOfState !== undefined) {
        console.log(`[Fill Details] ✓ Flat Fee (Out-of-State):`);
        console.log(`[Fill Details]   Old: ${currentProgram.flatFeeOutOfState ?? 'null'}`);
        console.log(`[Fill Details]   New: ${updateData.flatFeeOutOfState ?? 'null'}`);
        const flatFeeOutField = aiResponse.flat_fee_out_of_state;
        console.log(`[Fill Details]   Estimated: ${flatFeeOutField?.is_estimated ? 'YES ⚠️' : 'NO ✓'}`);
      }
      
      if (updateData.isEstimated !== undefined) {
        if (hasEstimatedData) {
          console.log(`[Fill Details] ✓ is_estimated flag: true (new estimated data added)`);
        } else if (updateData.isEstimated === false && currentProgram.isEstimated) {
          console.log(`[Fill Details] ✓ is_estimated flag: false (replaced estimated data with verified)`);
        }
      }
      
      console.log(`[Fill Details] ========================================`);
      console.log(`[Fill Details] Update Data Object:`, JSON.stringify(updateData, null, 2));
      console.log(`[Fill Details] ========================================`);

      await db
        .update(programs)
        .set(updateData)
        .where(eq(programs.id, programId));

      console.log(
        `[Fill Details] ✓ Database updated successfully`
      );

      // Create history entries
      if (historyEntries.length > 0) {
        await createBulkHistoryEntries(historyEntries);
      }

      // Revalidate paths
      const { getUniversitySlugById } = await import("./universities");
      const slug = await getUniversitySlugById(currentProgram.universityId);
      if (slug) {
        revalidatePath(`/admin/universities/${slug}`);
      }
      revalidatePath("/admin/universities");
    }

    // Return success - client will handle navigation
    return {
      success: true,
      updatedFields,
      estimatedFields,
    };
  } catch (error) {
    // Re-throw redirect errors - they are expected and handled by Next.js
    if (error && typeof error === "object" && "digest" in error) {
      const digest = (error as any).digest;
      if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
        throw error;
      }
    }
    
    console.error("[Fill Details] Error:", error);
    return {
      success: false,
      updatedFields: [],
      estimatedFields: [],
      error: error instanceof Error ? error.message : "Failed to fill program details",
    };
  }
}

