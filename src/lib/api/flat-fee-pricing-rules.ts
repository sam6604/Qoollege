import { tryCatch } from "@/lib/try-catch";
import { fetchWithAuth } from "@/lib/api";
import type {
  FlatFeePricingRule,
  CreateFlatFeePricingRuleRequest,
  UpdateFlatFeePricingRuleRequest,
  FlatFeePricingRulesResponse,
  DesignationType,
} from "@/types/pricing";

const API_BASE_URL = process.env.NEXT_PUBLIC_PORTAL_URL;

export const flatFeePricingService = {
  // Upsert (create or update) default flat fee pricing rule
  async upsertDefaultRule(
    data: CreateFlatFeePricingRuleRequest
  ): Promise<FlatFeePricingRule> {
    const { data: response, error } = await tryCatch(
      fetchWithAuth(
        `${API_BASE_URL}/api/v1/flat_fee_pricing_rules/default/upsert`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(data),
        }
      )
    );

    if (error || !response?.ok) {
      console.error("Error upserting default flat fee pricing rule:", error);
      throw new Error("Failed to save default flat fee pricing rule");
    }

    return await response.json();
  },

  // Get default flat fee pricing rule
  async getDefaultRule(
    universityId: string
  ): Promise<FlatFeePricingRule | null> {
    const { data: response, error } = await tryCatch(
      fetchWithAuth(
        `${API_BASE_URL}/api/v1/flat_fee_pricing_rules/default?university_id=${universityId}`,
        {
          method: "GET",
        }
      )
    );

    if (error) {
      console.error("Error fetching default flat fee pricing rule:", error);
      throw new Error("Failed to fetch default flat fee pricing rule");
    }

    if (!response) {
      throw new Error("Failed to fetch default flat fee pricing rule");
    }

    if (response.status === 404) {
      return null; // No default rule exists
    }

    if (!response.ok) {
      console.error(
        "Error fetching default flat fee pricing rule:",
        response.status
      );
      throw new Error("Failed to fetch default flat fee pricing rule");
    }

    return await response.json();
  },

  // Upsert (create or update) degree-specific override
  async upsertOverride(
    universityId: string,
    designation: DesignationType,
    data: UpdateFlatFeePricingRuleRequest
  ): Promise<FlatFeePricingRule> {
    const { data: response, error } = await tryCatch(
      fetchWithAuth(
        `${API_BASE_URL}/api/v1/flat_fee_pricing_rules/overrides/${designation}/upsert?university_id=${universityId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(data),
        }
      )
    );

    if (error || !response?.ok) {
      console.error("Error upserting flat fee pricing override:", error);
      throw new Error("Failed to save flat fee pricing override");
    }

    return await response.json();
  },

  // Get all degree-specific overrides
  async getOverrides(
    universityId: string
  ): Promise<FlatFeePricingRulesResponse> {
    const { data: response, error } = await tryCatch(
      fetchWithAuth(
        `${API_BASE_URL}/api/v1/flat_fee_pricing_rules/overrides?university_id=${universityId}`,
        {
          method: "GET",
        }
      )
    );

    if (error || !response?.ok) {
      console.error("Error fetching flat fee pricing overrides:", error);
      throw new Error("Failed to fetch flat fee pricing overrides");
    }

    return await response.json();
  },

  // Delete degree-specific override
  async deleteOverride(
    universityId: string,
    designation: DesignationType
  ): Promise<void> {
    const { data: response, error } = await tryCatch(
      fetchWithAuth(
        `${API_BASE_URL}/api/v1/flat_fee_pricing_rules/overrides/${designation}?university_id=${universityId}`,
        {
          method: "DELETE",
        }
      )
    );

    if (error || !response?.ok) {
      console.error("Error deleting flat fee pricing override:", error);
      throw new Error("Failed to delete flat fee pricing override");
    }
  },
};
