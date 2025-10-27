"use server";

import { db } from "@/db/db";
import { pricingRules, flatFeePricingRules } from "@/db/schema";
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
