"use server";

import { db } from "@/db/db";
import { pricingRules, flatFeePricingRules, universities } from "@/db/schema";
import { eq, and, isNull, isNotNull } from "drizzle-orm";
import { createHistoryEntry } from "./university-history";
import { compareObjects } from "@/lib/utils/history-helpers";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import type {
  FlatFeePricingRule,
  CreateFlatFeePricingRuleRequest,
  UpdateFlatFeePricingRuleRequest,
  FlatFeePricingRulesResponse,
  DesignationType,
} from "@/types/pricing";
import type {
  CPCPricingRules,
  PricingOverride,
} from "@/types/admin-universtiy";
import { getDisplayName } from "@/constants/degree-types";
import { generateObject } from "ai";
import { z } from "zod";
import {
  GeminiRateLimitError,
  getGoogleGenerativeAIClient,
} from "@/lib/ai/google";
import { revalidatePath } from "next/cache";

/**
 * Get default CPC (Cost Per Credit) pricing rule for a university
 * Equivalent to GET /pricing_rules/default in Python backend
 */
export async function getDefaultCPCPricing(
  universityId: string
): Promise<CPCPricingRules | null> {
  try {
    const [rule] = await db
      .select()
      .from(pricingRules)
      .where(
        and(
          eq(pricingRules.universityId, universityId),
          isNull(pricingRules.designation)
        )
      )
      .limit(1);

    if (!rule) {
      return null;
    }

    return {
      id: rule.id,
      university_id: rule.universityId,
      designation: null,
      cost_per_credit_in_state: rule.costPerCreditInState,
      cost_per_credit_out_of_state: rule.costPerCreditOutOfState,
    };
  } catch (error) {
    console.error("Error fetching default CPC pricing:", error);
    return null;
  }
}

/**
 * Get CPC pricing overrides for a university
 * Equivalent to GET /pricing_rules/overrides in Python backend
 */
export async function getCPCPricingOverrides(
  universityId: string
): Promise<{ results: PricingOverride[]; total: number } | null> {
  try {
    const rules = await db
      .select()
      .from(pricingRules)
      .where(
        and(
          eq(pricingRules.universityId, universityId),
          isNotNull(pricingRules.designation)
        )
      );

    const results: PricingOverride[] = rules.map((rule: any) => ({
      id: rule.id,
      university_id: rule.universityId,
      designation: rule.designation!,
      cost_per_credit_in_state: rule.costPerCreditInState,
      cost_per_credit_out_of_state: rule.costPerCreditOutOfState,
    }));

    return {
      results,
      total: results.length,
    };
  } catch (error) {
    console.error("Error fetching CPC pricing overrides:", error);
    return null;
  }
}

/**
 * Upsert (create or update) CPC pricing override by designation
 * Equivalent to POST/PUT /pricing_rules/overrides in Python backend
 */
export async function upsertCPCPricingOverride(
  universityId: string,
  designation: DesignationType,
  costPerCreditInState: number,
  costPerCreditOutOfState: number
): Promise<PricingOverride> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  try {
    // Check if override already exists
    const [existingRule] = await db
      .select()
      .from(pricingRules)
      .where(
        and(
          eq(pricingRules.universityId, universityId),
          eq(pricingRules.designation, designation)
        )
      )
      .limit(1);

    if (existingRule) {
      // Update existing override
      const oldData = {
        costPerCreditInState: existingRule.costPerCreditInState,
        costPerCreditOutOfState: existingRule.costPerCreditOutOfState,
      };
      
      const newData = {
        costPerCreditInState,
        costPerCreditOutOfState,
      };
      
      const changes = compareObjects(oldData, newData);
      
      const [updated] = await db
        .update(pricingRules)
        .set(newData)
        .where(eq(pricingRules.id, existingRule.id))
        .returning();

      // Track history for updates
      if (Object.keys(changes).length > 0 && userData) {
        await createHistoryEntry(
          universityId,
          userData.id,
          "PRICING_RULE_UPDATE",
          "PRICING_RULE",
          changes,
          updated.id,
          { designation, designationDisplay: getDisplayName(designation), pricingType: "CPC" }
        );
      }

      return {
        id: updated.id,
        university_id: updated.universityId,
        designation: updated.designation as DesignationType,
        cost_per_credit_in_state: updated.costPerCreditInState,
        cost_per_credit_out_of_state: updated.costPerCreditOutOfState,
      };
    }

    // Create new override
    const [newRule] = await db
      .insert(pricingRules)
      .values({
        id: crypto.randomUUID(),
        universityId: universityId,
        designation: designation,
        costPerCreditInState: costPerCreditInState,
        costPerCreditOutOfState: costPerCreditOutOfState,
      })
      .returning();

    // Track history for creation
    if (userData) {
      await createHistoryEntry(
        universityId,
        userData.id,
        "PRICING_RULE_ADD",
        "PRICING_RULE",
        {
          costPerCreditInState: { old: null, new: costPerCreditInState },
          costPerCreditOutOfState: { old: null, new: costPerCreditOutOfState },
        },
        newRule.id,
        { designation, designationDisplay: getDisplayName(designation), pricingType: "CPC" }
      );
    }

    return {
      id: newRule.id,
      university_id: newRule.universityId,
      designation: newRule.designation as DesignationType,
      cost_per_credit_in_state: newRule.costPerCreditInState,
      cost_per_credit_out_of_state: newRule.costPerCreditOutOfState,
    };
  } catch (error) {
    console.error("Error upserting CPC pricing override:", error);
    throw error;
  }
}

/**
 * Delete CPC pricing override by designation
 * Equivalent to DELETE /pricing_rules/overrides/{designation} in Python backend
 */
export async function deleteCPCPricingOverride(
  universityId: string,
  designation: DesignationType
): Promise<void> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  try {
    // Fetch the rule being deleted to track history
    const [existingRule] = await db
      .select()
      .from(pricingRules)
      .where(
        and(
          eq(pricingRules.universityId, universityId),
          eq(pricingRules.designation, designation)
        )
      )
      .limit(1);

    if (existingRule && userData) {
      // Track history for deletion
      await createHistoryEntry(
        universityId,
        userData.id,
        "PRICING_RULE_DELETE",
        "PRICING_RULE",
        {
          costPerCreditInState: { old: existingRule.costPerCreditInState, new: null },
          costPerCreditOutOfState: { old: existingRule.costPerCreditOutOfState, new: null },
        },
        existingRule.id,
        { designation, designationDisplay: getDisplayName(designation), pricingType: "CPC" }
      );
    }

    await db
      .delete(pricingRules)
      .where(
        and(
          eq(pricingRules.universityId, universityId),
          eq(pricingRules.designation, designation)
        )
      );
  } catch (error) {
    console.error("Error deleting CPC pricing override:", error);
    throw error;
  }
}

/**
 * Upsert (create or update) default CPC pricing rule
 * Equivalent to POST/PUT /pricing_rules/default in Python backend
 */
export async function upsertDefaultCPCPricing(
  universityId: string,
  costPerCreditInState: number,
  costPerCreditOutOfState: number
): Promise<CPCPricingRules> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  try {
    // Check if default rule already exists
    const [existingRule] = await db
      .select()
      .from(pricingRules)
      .where(
        and(
          eq(pricingRules.universityId, universityId),
          isNull(pricingRules.designation)
        )
      )
      .limit(1);

    if (existingRule) {
      // Track the old data
      const oldData = {
        costPerCreditInState: existingRule.costPerCreditInState,
        costPerCreditOutOfState: existingRule.costPerCreditOutOfState,
      };
      
      const newData = {
        costPerCreditInState,
        costPerCreditOutOfState,
      };
      
      // Compare changes
      const changes = compareObjects(oldData, newData);
      
      // Update existing rule
      const [updated] = await db
        .update(pricingRules)
        .set(newData)
        .where(eq(pricingRules.id, existingRule.id))
        .returning();

      // Track history for updates only if there are changes
      if (Object.keys(changes).length > 0 && userData) {
        await createHistoryEntry(
          universityId,
          userData.id,
          "PRICING_RULE_UPDATE",
          "PRICING_RULE",
          changes,
          updated.id,
          { designation: null, isDefault: true, pricingType: "CPC" }
        );
      }


      return {
        id: updated.id,
        university_id: updated.universityId,
        designation: null,
        cost_per_credit_in_state: updated.costPerCreditInState,
        cost_per_credit_out_of_state: updated.costPerCreditOutOfState,
      };
    }

    // Create new rule
    const [newRule] = await db
      .insert(pricingRules)
      .values({
        id: crypto.randomUUID(),
        universityId: universityId,
        designation: null,
        costPerCreditInState: costPerCreditInState,
        costPerCreditOutOfState: costPerCreditOutOfState,
      })
      .returning();

    // Track history for creation
    if (userData) {
      await createHistoryEntry(
        universityId,
        userData.id,
        "PRICING_RULE_UPDATE",
        "PRICING_RULE",
        {
          costPerCreditInState: { old: null, new: costPerCreditInState },
          costPerCreditOutOfState: { old: null, new: costPerCreditOutOfState },
        },
        newRule.id,
        { designation: null, isDefault: true }
      );
    }

    return {
      id: newRule.id,
      university_id: newRule.universityId,
      designation: null,
      cost_per_credit_in_state: newRule.costPerCreditInState,
      cost_per_credit_out_of_state: newRule.costPerCreditOutOfState,
    };
  } catch (error) {
    console.error("Error upserting default CPC pricing:", error);
    throw error;
  }
}

/**
 * Get default flat fee pricing rule for a university
 * Equivalent to GET /flat_fee_pricing_rules/default in Python backend
 */
export async function getDefaultFlatFeePricing(
  universityId: string
): Promise<FlatFeePricingRule | null> {
  try {
    const [rule] = await db
      .select()
      .from(flatFeePricingRules)
      .where(
        and(
          eq(flatFeePricingRules.universityId, universityId),
          isNull(flatFeePricingRules.designation)
        )
      )
      .limit(1);

    if (!rule) {
      return null;
    }

    return {
      id: rule.id,
      university_id: rule.universityId,
      designation: null,
      flat_fee_in_state: rule.flatFeeInState,
      flat_fee_out_of_state: rule.flatFeeOutOfState,
      created_at: rule.createdAt,
      updated_at: rule.updatedAt || rule.createdAt,
    };
  } catch (error) {
    console.error("Error fetching default flat fee pricing:", error);
    return null;
  }
}

/**
 * Get flat fee pricing overrides for a university
 * Equivalent to GET /flat_fee_pricing_rules/overrides in Python backend
 */
export async function getFlatFeePricingOverrides(
  universityId: string
): Promise<FlatFeePricingRulesResponse | null> {
  try {
    const rules = await db
      .select()
      .from(flatFeePricingRules)
      .where(
        and(
          eq(flatFeePricingRules.universityId, universityId),
          isNotNull(flatFeePricingRules.designation)
        )
      );

    const results: FlatFeePricingRule[] = rules.map((rule: any) => ({
      id: rule.id,
      university_id: rule.universityId,
      designation: rule.designation as DesignationType,
      flat_fee_in_state: rule.flatFeeInState,
      flat_fee_out_of_state: rule.flatFeeOutOfState,
      created_at: rule.createdAt,
      updated_at: rule.updatedAt || rule.createdAt,
    }));

    return {
      total: results.length,
      results,
    };
  } catch (error) {
    console.error("Error fetching flat fee pricing overrides:", error);
    return null;
  }
}

/**
 * Upsert (create or update) default flat fee pricing rule
 * Equivalent to PUT /flat_fee_pricing_rules/default/upsert in Python backend
 */
export async function upsertDefaultFlatFeePricing(
  data: CreateFlatFeePricingRuleRequest
): Promise<FlatFeePricingRule> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  try {
    // Check if default rule already exists
    const [existingRule] = await db
      .select()
      .from(flatFeePricingRules)
      .where(
        and(
          eq(flatFeePricingRules.universityId, data.university_id),
          isNull(flatFeePricingRules.designation)
        )
      )
      .limit(1);

    if (existingRule) {
      // Track old data for comparison
      const oldData = {
        flatFeeInState: existingRule.flatFeeInState,
        flatFeeOutOfState: existingRule.flatFeeOutOfState,
      };
      
      const newData = {
        flatFeeInState: data.flat_fee_in_state,
        flatFeeOutOfState: data.flat_fee_out_of_state,
      };
      
      // Compare changes
      const changes = compareObjects(oldData, newData);
      
      // Update existing rule
      const [updated] = await db
        .update(flatFeePricingRules)
        .set({
          flatFeeInState: newData.flatFeeInState,
          flatFeeOutOfState: newData.flatFeeOutOfState,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(flatFeePricingRules.id, existingRule.id))
        .returning();

      // Track history for updates
      if (Object.keys(changes).length > 0 && userData) {
        await createHistoryEntry(
          data.university_id,
          userData.id,
          "PRICING_RULE_UPDATE",
          "PRICING_RULE",
          changes,
          updated.id,
          { designation: null, isDefault: true, pricingType: "FLAT_FEE" }
        );
      }

      return {
        id: updated.id,
        university_id: updated.universityId,
        designation: null,
        flat_fee_in_state: updated.flatFeeInState,
        flat_fee_out_of_state: updated.flatFeeOutOfState,
        created_at: updated.createdAt,
        updated_at: updated.updatedAt || updated.createdAt,
      };
    }

    // Create new rule
    const [newRule] = await db
      .insert(flatFeePricingRules)
      .values({
        id: crypto.randomUUID(),
        universityId: data.university_id,
        designation: null,
        flatFeeInState: data.flat_fee_in_state,
        flatFeeOutOfState: data.flat_fee_out_of_state,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .returning();

    // Track history for creation
    if (userData) {
      await createHistoryEntry(
        data.university_id,
        userData.id,
        "PRICING_RULE_UPDATE",
        "PRICING_RULE",
        {
          flatFeeInState: { old: null, new: newRule.flatFeeInState },
          flatFeeOutOfState: { old: null, new: newRule.flatFeeOutOfState },
        },
        newRule.id,
        { designation: null, isDefault: true, pricingType: "FLAT_FEE" }
      );
    }

    return {
      id: newRule.id,
      university_id: newRule.universityId,
      designation: null,
      flat_fee_in_state: newRule.flatFeeInState,
      flat_fee_out_of_state: newRule.flatFeeOutOfState,
      created_at: newRule.createdAt,
      updated_at: newRule.updatedAt || newRule.createdAt,
    };
  } catch (error) {
    console.error("Error upserting default flat fee pricing:", error);
    throw error;
  }
}

/**
 * Upsert (create or update) degree-specific flat fee pricing override
 * Equivalent to PUT /flat_fee_pricing_rules/overrides/{designation}/upsert in Python backend
 */
export async function upsertFlatFeePricingOverride(
  universityId: string,
  designation: DesignationType,
  data: UpdateFlatFeePricingRuleRequest
): Promise<FlatFeePricingRule> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  try {
    // Check if override already exists
    const [existingRule] = await db
      .select()
      .from(flatFeePricingRules)
      .where(
        and(
          eq(flatFeePricingRules.universityId, universityId),
          eq(flatFeePricingRules.designation, designation)
        )
      )
      .limit(1);

    if (existingRule) {
      // Track old data for comparison
      const oldData = {
        flatFeeInState: existingRule.flatFeeInState,
        flatFeeOutOfState: existingRule.flatFeeOutOfState,
      };
      
      const newData = {
        flatFeeInState: data.flat_fee_in_state ?? existingRule.flatFeeInState,
        flatFeeOutOfState: data.flat_fee_out_of_state ?? existingRule.flatFeeOutOfState,
      };
      
      // Compare changes
      const changes = compareObjects(oldData, newData);
      
      // Update existing override
      const [updated] = await db
        .update(flatFeePricingRules)
        .set({
          flatFeeInState: newData.flatFeeInState,
          flatFeeOutOfState: newData.flatFeeOutOfState,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(flatFeePricingRules.id, existingRule.id))
        .returning();

      // Track history for updates
      if (Object.keys(changes).length > 0 && userData) {
        await createHistoryEntry(
          universityId,
          userData.id,
          "PRICING_RULE_UPDATE",
          "PRICING_RULE",
          changes,
          updated.id,
          { designation, designationDisplay: getDisplayName(designation), pricingType: "FLAT_FEE" }
        );
      }

      return {
        id: updated.id,
        university_id: updated.universityId,
        designation: updated.designation as DesignationType,
        flat_fee_in_state: updated.flatFeeInState,
        flat_fee_out_of_state: updated.flatFeeOutOfState,
        created_at: updated.createdAt,
        updated_at: updated.updatedAt || updated.createdAt,
      };
    }

    // Create new override
    const [newRule] = await db
      .insert(flatFeePricingRules)
      .values({
        id: crypto.randomUUID(),
        universityId: universityId,
        designation: designation,
        flatFeeInState: data.flat_fee_in_state!,
        flatFeeOutOfState: data.flat_fee_out_of_state!,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .returning();

    // Track history for creation
    if (userData) {
      await createHistoryEntry(
        universityId,
        userData.id,
        "PRICING_RULE_ADD",
        "PRICING_RULE",
        {
          flatFeeInState: { old: null, new: newRule.flatFeeInState },
          flatFeeOutOfState: { old: null, new: newRule.flatFeeOutOfState },
        },
        newRule.id,
        { designation, designationDisplay: getDisplayName(designation), pricingType: "FLAT_FEE" }
      );
    }

    return {
      id: newRule.id,
      university_id: newRule.universityId,
      designation: newRule.designation as DesignationType,
      flat_fee_in_state: newRule.flatFeeInState,
      flat_fee_out_of_state: newRule.flatFeeOutOfState,
      created_at: newRule.createdAt,
      updated_at: newRule.updatedAt || newRule.createdAt,
    };
  } catch (error) {
    console.error("Error upserting flat fee pricing override:", error);
    throw error;
  }
}

/**
 * Delete degree-specific flat fee pricing override
 * Equivalent to DELETE /flat_fee_pricing_rules/overrides/{designation} in Python backend
 */
export async function deleteFlatFeePricingOverride(
  universityId: string,
  designation: DesignationType
): Promise<void> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  try {
    // Fetch the rule being deleted to track history
    const [existingRule] = await db
      .select()
      .from(flatFeePricingRules)
      .where(
        and(
          eq(flatFeePricingRules.universityId, universityId),
          eq(flatFeePricingRules.designation, designation)
        )
      )
      .limit(1);

    if (existingRule && userData) {
      // Track history for deletion
      await createHistoryEntry(
        universityId,
        userData.id,
        "PRICING_RULE_DELETE",
        "PRICING_RULE",
        {
          flatFeeInState: { old: existingRule.flatFeeInState, new: null },
          flatFeeOutOfState: { old: existingRule.flatFeeOutOfState, new: null },
        },
        existingRule.id,
        { designation, designationDisplay: getDisplayName(designation), pricingType: "FLAT_FEE" }
      );
    }

    await db
      .delete(flatFeePricingRules)
      .where(
        and(
          eq(flatFeePricingRules.universityId, universityId),
          eq(flatFeePricingRules.designation, designation)
        )
      );
  } catch (error) {
    console.error("Error deleting flat fee pricing override:", error);
    throw error;
  }
}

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

export interface RefetchCostPerCreditResult {
  success: boolean;
  inStateCost: number | null;
  outOfStateCost: number | null;
  error?: string;
}

/**
 * Refetch cost per credit pricing for a university using AI with Google Search grounding
 */
export async function refetchCostPerCreditPricing(
  universityId: string,
  universityName: string,
  location: string
): Promise<RefetchCostPerCreditResult> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    return {
      success: false,
      inStateCost: null,
      outOfStateCost: null,
      error: "Unauthorized",
    };
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    return {
      success: false,
      inStateCost: null,
      outOfStateCost: null,
      error: "Not authorized to refetch pricing",
    };
  }

  try {
    // Fetch university to get website
    const [university] = await db
      .select({ website: universities.website })
      .from(universities)
      .where(eq(universities.id, universityId))
      .limit(1);
    
    const universityWebsite = university?.website ? `\n\nUniversity website: ${university.website}\nIMPORTANT: Visit this official website directly and look for the "Tuition & Fees" or "Cost" section.` : "";
    
    const PricingSchema = z.object({
      cost_per_credit_in_state: z.coerce.number().positive().nullable().catch(null),
      cost_per_credit_out_of_state: z.coerce.number().positive().nullable().catch(null),
    });

    const prompt = `Search the web and find the current tuition cost per credit hour for ${universityName} in ${location}.${universityWebsite}

Extract the following information:
- In-state cost per credit hour (numeric amount in USD)
- Out-of-state cost per credit hour (numeric amount in USD)

Important guidelines:
- Look for tuition rates on the official university website
- Cost per credit is typically listed in the tuition/fees section
- If different rates exist for different degree levels, use the undergraduate rate
- If information is not found for a field, set it to null rather than guessing
- Return amounts as numbers (e.g., 500.00, not "$500" or "500 dollars")

Return ONLY valid JSON in this exact format (no extra text, no markdown, no explanations):
{
  "cost_per_credit_in_state": 500.00,
  "cost_per_credit_out_of_state": 1200.00
}`;

    console.log("Fetching cost per credit pricing with AI for:", universityName, location);

    const google = getGoogleGenerativeAIClient();

    let aiPricing;
    
    try {
      const result = await generateObject({
        model: google("gemini-2.5-pro") as any,
        schema: PricingSchema,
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
          inStateCost: null,
          outOfStateCost: null,
          error: "AI returned invalid response structure",
        };
      }

      aiPricing = result.object;
    } catch (parseError) {
      if (parseError instanceof GeminiRateLimitError) {
        console.warn(
          "Gemini rate limit hit while refetching cost per credit pricing:",
          parseError.message
        );
        return {
          success: false,
          inStateCost: null,
          outOfStateCost: null,
          error:
            "AI service is temporarily rate limited. Please try refetching pricing again in a minute.",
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
        inStateCost: null,
        outOfStateCost: null,
        error: `Failed to parse AI response: ${parseError instanceof Error ? parseError.message : "Unknown error"}. Check server logs for detailed error context.`,
      };
    }

    console.log("[AI Response] Received pricing data:", JSON.stringify(aiPricing, null, 2));
    
    if (aiPricing.cost_per_credit_in_state === null && aiPricing.cost_per_credit_out_of_state === null) {
      console.log("[AI Response] Both pricing fields are null. AI may not have found pricing information.");
      return {
        success: false,
        inStateCost: null,
        outOfStateCost: null,
        error: "AI could not find cost per credit pricing information. The university may not publish this information publicly, or the search did not return relevant results.",
      };
    }

    // Get existing default pricing rule
    const [existingRule] = await db
      .select()
      .from(pricingRules)
      .where(
        and(
          eq(pricingRules.universityId, universityId),
          isNull(pricingRules.designation)
        )
      )
      .limit(1);

    const oldData = existingRule
      ? {
          costPerCreditInState: existingRule.costPerCreditInState,
          costPerCreditOutOfState: existingRule.costPerCreditOutOfState,
        }
      : {
          costPerCreditInState: null,
          costPerCreditOutOfState: null,
        };

    // Only update with non-null values
    const updateData: Partial<typeof pricingRules.$inferInsert> = {};
    if (aiPricing.cost_per_credit_in_state !== null) {
      updateData.costPerCreditInState = aiPricing.cost_per_credit_in_state;
    }
    if (aiPricing.cost_per_credit_out_of_state !== null) {
      updateData.costPerCreditOutOfState = aiPricing.cost_per_credit_out_of_state;
    }

    // If no new data to update, use existing values
    const newData = {
      costPerCreditInState: updateData.costPerCreditInState ?? existingRule?.costPerCreditInState ?? oldData.costPerCreditInState,
      costPerCreditOutOfState: updateData.costPerCreditOutOfState ?? existingRule?.costPerCreditOutOfState ?? oldData.costPerCreditOutOfState,
    };

    const changes = compareObjects(oldData, newData);

    if (existingRule) {
      // Only update if we have new non-null values
      if (Object.keys(updateData).length > 0) {
        await db
          .update(pricingRules)
          .set(updateData)
          .where(eq(pricingRules.id, existingRule.id));
      }

      // Track history for updates
      if (Object.keys(changes).length > 0) {
        await createHistoryEntry(
          universityId,
          userData.id,
          "PRICING_RULE_UPDATE",
          "PRICING_RULE",
          changes,
          existingRule.id,
          { designation: null, isDefault: true, pricingType: "CPC", source: "AI_REFETCH" }
        );
      }
    } else {
      // Create new rule - only if we have at least one non-null value
      if (aiPricing.cost_per_credit_in_state === null && aiPricing.cost_per_credit_out_of_state === null) {
        return {
          success: false,
          inStateCost: null,
          outOfStateCost: null,
          error: "AI could not find cost per credit pricing information. The university may not publish this information publicly, or the search did not return relevant results.",
        };
      }
      
      const newRuleId = crypto.randomUUID();
      await db.insert(pricingRules).values({
        id: newRuleId,
        universityId: universityId,
        designation: null,
        costPerCreditInState: aiPricing.cost_per_credit_in_state ?? 0,
        costPerCreditOutOfState: aiPricing.cost_per_credit_out_of_state ?? 0,
      });

      // Track history for creation
      await createHistoryEntry(
        universityId,
        userData.id,
        "PRICING_RULE_ADD",
        "PRICING_RULE",
        {
          costPerCreditInState: { old: null, new: newData.costPerCreditInState },
          costPerCreditOutOfState: { old: null, new: newData.costPerCreditOutOfState },
        },
        newRuleId,
        { designation: null, isDefault: true, pricingType: "CPC", source: "AI_REFETCH" }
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
      inStateCost: aiPricing.cost_per_credit_in_state,
      outOfStateCost: aiPricing.cost_per_credit_out_of_state,
    };
  } catch (error) {
    console.error("Error refetching cost per credit pricing:", error);
    return {
      success: false,
      inStateCost: null,
      outOfStateCost: null,
      error: error instanceof Error ? error.message : "Failed to refetch cost per credit pricing",
    };
  }
}

export interface RefetchFlatFeePricingResult {
  success: boolean;
  inStateFee: number | null;
  outOfStateFee: number | null;
  error?: string;
}

/**
 * Refetch flat fee pricing for a university using AI with Google Search grounding
 */
export async function refetchFlatFeePricing(
  universityId: string,
  universityName: string,
  location: string
): Promise<RefetchFlatFeePricingResult> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    return {
      success: false,
      inStateFee: null,
      outOfStateFee: null,
      error: "Unauthorized",
    };
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    return {
      success: false,
      inStateFee: null,
      outOfStateFee: null,
      error: "Not authorized to refetch pricing",
    };
  }

  try {
    // Fetch university to get website
    const [university] = await db
      .select({ website: universities.website })
      .from(universities)
      .where(eq(universities.id, universityId))
      .limit(1);
    
    const universityWebsite = university?.website ? `\n\nUniversity website: ${university.website}\nIMPORTANT: Visit this official website directly and look for flat fee pricing, program costs, or certificate program pricing.` : "";
    
    const FlatFeeSchema = z.object({
      flat_fee_in_state: z.coerce.number().positive().nullable().catch(null),
      flat_fee_out_of_state: z.coerce.number().positive().nullable().catch(null),
    });

    const prompt = `Search the web and find the current flat fee tuition rates for ${universityName} in ${location}.${universityWebsite}

Extract the following information:
- In-state flat fee (total program cost for in-state/resident students, numeric amount in USD)
- Out-of-state flat fee (total program cost for out-of-state/non-resident students, numeric amount in USD)

Important guidelines:
- Look for flat fee pricing on the official university website
- Flat fees are typically used for certificate programs, some master's programs, or specific degree programs
- If the university uses credit-based pricing only, return null for both fields
- If information is not found for a field, set it to null rather than guessing
- Return amounts as numbers (e.g., 15000.00, not "$15,000" or "15k")

Return ONLY valid JSON in this exact format (no extra text, no markdown, no explanations):
{
  "flat_fee_in_state": 15000.00,
  "flat_fee_out_of_state": 30000.00
}`;

    console.log("Fetching flat fee pricing with AI for:", universityName, location);

    const google = getGoogleGenerativeAIClient();

    let aiPricing;
    
    try {
      const result = await generateObject({
        model: google("gemini-2.5-pro") as any,
        schema: FlatFeeSchema,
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
          inStateFee: null,
          outOfStateFee: null,
          error: "AI returned invalid response structure",
        };
      }

      aiPricing = result.object;
    } catch (parseError) {
      if (parseError instanceof GeminiRateLimitError) {
        console.warn(
          "Gemini rate limit hit while refetching flat fee pricing:",
          parseError.message
        );
        return {
          success: false,
          inStateFee: null,
          outOfStateFee: null,
          error:
            "AI service is temporarily rate limited. Please try refetching pricing again in a minute.",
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
        inStateFee: null,
        outOfStateFee: null,
        error: `Failed to parse AI response: ${parseError instanceof Error ? parseError.message : "Unknown error"}. Check server logs for detailed error context.`,
      };
    }

    console.log("[AI Response] Received flat fee pricing data:", JSON.stringify(aiPricing, null, 2));
    
    if (aiPricing.flat_fee_in_state === null && aiPricing.flat_fee_out_of_state === null) {
      console.log("[AI Response] Both flat fee fields are null. AI may not have found flat fee pricing information.");
      return {
        success: false,
        inStateFee: null,
        outOfStateFee: null,
        error: "AI could not find flat fee pricing information. The university may use credit-based pricing only, or this information is not publicly available.",
      };
    }

    // Get existing default flat fee pricing rule
    const [existingRule] = await db
      .select()
      .from(flatFeePricingRules)
      .where(
        and(
          eq(flatFeePricingRules.universityId, universityId),
          isNull(flatFeePricingRules.designation)
        )
      )
      .limit(1);

    const oldData = existingRule
      ? {
          flatFeeInState: existingRule.flatFeeInState,
          flatFeeOutOfState: existingRule.flatFeeOutOfState,
        }
      : {
          flatFeeInState: null,
          flatFeeOutOfState: null,
        };

    // Only update with non-null values
    const updateData: Partial<typeof flatFeePricingRules.$inferInsert> = {};
    if (aiPricing.flat_fee_in_state !== null) {
      updateData.flatFeeInState = aiPricing.flat_fee_in_state;
    }
    if (aiPricing.flat_fee_out_of_state !== null) {
      updateData.flatFeeOutOfState = aiPricing.flat_fee_out_of_state;
    }

    // If no new data to update, use existing values
    const newData = {
      flatFeeInState: updateData.flatFeeInState ?? existingRule?.flatFeeInState ?? oldData.flatFeeInState,
      flatFeeOutOfState: updateData.flatFeeOutOfState ?? existingRule?.flatFeeOutOfState ?? oldData.flatFeeOutOfState,
    };

    const changes = compareObjects(oldData, newData);

    if (existingRule) {
      // Only update if we have new non-null values
      if (Object.keys(updateData).length > 0) {
        await db
          .update(flatFeePricingRules)
          .set({
            ...updateData,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(flatFeePricingRules.id, existingRule.id));
      }

      // Track history for updates
      if (Object.keys(changes).length > 0) {
        await createHistoryEntry(
          universityId,
          userData.id,
          "PRICING_RULE_UPDATE",
          "PRICING_RULE",
          changes,
          existingRule.id,
          { designation: null, isDefault: true, pricingType: "FLAT_FEE", source: "AI_REFETCH" }
        );
      }
    } else {
      // Create new rule - only if we have at least one non-null value
      if (aiPricing.flat_fee_in_state === null && aiPricing.flat_fee_out_of_state === null) {
        return {
          success: false,
          inStateFee: null,
          outOfStateFee: null,
          error: "AI could not find flat fee pricing information. The university may use credit-based pricing only, or this information is not publicly available.",
        };
      }
      
      const newRuleId = crypto.randomUUID();
      await db.insert(flatFeePricingRules).values({
        id: newRuleId,
        universityId: universityId,
        designation: null,
        flatFeeInState: aiPricing.flat_fee_in_state ?? 0,
        flatFeeOutOfState: aiPricing.flat_fee_out_of_state ?? 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Track history for creation
      await createHistoryEntry(
        universityId,
        userData.id,
        "PRICING_RULE_ADD",
        "PRICING_RULE",
        {
          flatFeeInState: { old: null, new: newData.flatFeeInState },
          flatFeeOutOfState: { old: null, new: newData.flatFeeOutOfState },
        },
        newRuleId,
        { designation: null, isDefault: true, pricingType: "FLAT_FEE", source: "AI_REFETCH" }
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
      inStateFee: aiPricing.flat_fee_in_state,
      outOfStateFee: aiPricing.flat_fee_out_of_state,
    };
  } catch (error) {
    console.error("Error refetching flat fee pricing:", error);
    return {
      success: false,
      inStateFee: null,
      outOfStateFee: null,
      error: error instanceof Error ? error.message : "Failed to refetch flat fee pricing",
    };
  }
}