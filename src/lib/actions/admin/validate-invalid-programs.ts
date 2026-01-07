"use server";

import { db } from "@/db/db";
import { programs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { validateProgram } from "@/lib/utils/program-validation";
import { getDefaultFlatFeePricing, getFlatFeePricingOverrides } from "./pricing";
import { fillProgramDetails } from "./fill-program-details";
import { PricingType } from "@/types/pricing";

export interface ValidateInvalidProgramsResult {
  success: boolean;
  totalProcessed: number;
  totalUpdated: number;
  totalEstimated: number;
  failures: number;
  error?: string;
}

/**
 * Batch process invalid programs for a university using AI
 * - Fetches all programs for the university
 * - Filters to only invalid programs (validation failed)
 * - Calls fillProgramDetails for each invalid program in parallel batches
 * - Implements rate limiting via batching (processes 5 programs concurrently, then waits)
 * - Returns aggregate statistics
 */
export async function validateInvalidPrograms(
  universityId: string,
  universityName: string
): Promise<ValidateInvalidProgramsResult> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    return {
      success: false,
      totalProcessed: 0,
      totalUpdated: 0,
      totalEstimated: 0,
      failures: 0,
      error: "Unauthorized",
    };
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    return {
      success: false,
      totalProcessed: 0,
      totalUpdated: 0,
      totalEstimated: 0,
      failures: 0,
      error: "Not authorized to validate programs",
    };
  }

  try {
    // Fetch all programs for this university
    const allPrograms = await db
      .select()
      .from(programs)
      .where(eq(programs.universityId, universityId));

    if (allPrograms.length === 0) {
      return {
        success: true,
        totalProcessed: 0,
        totalUpdated: 0,
        totalEstimated: 0,
        failures: 0,
      };
    }

    console.log(`[Validate Invalid] Found ${allPrograms.length} total programs`);

    // Fetch flat fee pricing rules for validation context
    const flatFeeOverrides = await getFlatFeePricingOverrides(universityId);
    const defaultFlatFeeRule = await getDefaultFlatFeePricing(universityId);

    // Filter to only invalid programs
    const invalidPrograms = allPrograms.filter((program) => {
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
      return !validation.isValid;
    });

    console.log(
      `[Validate Invalid] Found ${invalidPrograms.length} invalid programs to process`
    );

    if (invalidPrograms.length === 0) {
      return {
        success: true,
        totalProcessed: 0,
        totalUpdated: 0,
        totalEstimated: 0,
        failures: 0,
      };
    }

    // Process invalid programs in parallel batches for better performance
    const BATCH_SIZE = 5; // Process 5 programs concurrently
    const BATCH_DELAY_MS = 1000; // Wait 1 second between batches
    
    let totalUpdated = 0;
    let totalEstimated = 0;
    let failures = 0;

    // Split programs into batches
    const batches: typeof invalidPrograms[] = [];
    for (let i = 0; i < invalidPrograms.length; i += BATCH_SIZE) {
      batches.push(invalidPrograms.slice(i, i + BATCH_SIZE));
    }

    console.log(
      `[Validate Invalid] Processing ${invalidPrograms.length} programs in ${batches.length} batches of ${BATCH_SIZE}`
    );

    // Process each batch
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      const batchNumber = batchIndex + 1;
      
      console.log(
        `[Validate Invalid] Processing batch ${batchNumber}/${batches.length} (${batch.length} programs)`
      );

      // Process all programs in this batch concurrently
      const batchPromises = batch.map(async (program, indexInBatch) => {
        const globalIndex = batchIndex * BATCH_SIZE + indexInBatch + 1;
        
        console.log(
          `[Validate Invalid] Processing ${globalIndex}/${invalidPrograms.length}: "${program.title}"`
        );

        try {
          // Pass pre-fetched pricing data to avoid N+1 queries
          const result = await fillProgramDetails(
            program.id,
            universityName,
            program.title,
            program.level,
            flatFeeOverrides,
            defaultFlatFeeRule
          );

          if (result.success) {
            if (result.updatedFields.length > 0) {
              const hasEstimates = result.estimatedFields.length > 0;
              console.log(
                `[Validate Invalid] ✓ Updated "${program.title}" - ${result.updatedFields.length} fields (${result.estimatedFields.length} estimated)`
              );
              return { success: true, hasEstimates };
            }
            return { success: true, hasEstimates: false };
          } else {
            console.error(
              `[Validate Invalid] ✗ Failed "${program.title}": ${result.error}`
            );
            return { success: false, hasEstimates: false };
          }
        } catch (error) {
          console.error(
            `[Validate Invalid] ✗ Error processing "${program.title}":`,
            error
          );
          return { success: false, hasEstimates: false };
        }
      });

      // Wait for all programs in this batch to complete
      const batchResults = await Promise.all(batchPromises);

      // Aggregate results from this batch
      for (const result of batchResults) {
        if (result.success) {
          totalUpdated++;
          if (result.hasEstimates) {
            totalEstimated++;
          }
        } else {
          failures++;
        }
      }

      // Rate limiting: Wait between batches (except for last batch)
      if (batchIndex < batches.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, BATCH_DELAY_MS));
      }
    }

    console.log(
      `[Validate Invalid] Complete: ${totalUpdated} updated, ${totalEstimated} with estimates, ${failures} failures`
    );

    // Revalidate paths
    const { getUniversitySlugById } = await import("./universities");
    const slug = await getUniversitySlugById(universityId);
    if (slug) {
      revalidatePath(`/admin/universities/${slug}`);
    }
    revalidatePath("/admin/universities");

    // Return success - client will handle navigation
    return {
      success: true,
      totalProcessed: invalidPrograms.length,
      totalUpdated,
      totalEstimated,
      failures,
    };
  } catch (error) {
    // Re-throw redirect errors - they are expected and handled by Next.js
    if (error && typeof error === "object" && "digest" in error) {
      const digest = (error as any).digest;
      if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
        throw error;
      }
    }
    
    console.error("[Validate Invalid] Error:", error);
    return {
      success: false,
      totalProcessed: 0,
      totalUpdated: 0,
      totalEstimated: 0,
      failures: 0,
      error: error instanceof Error ? error.message : "Failed to validate programs",
    };
  }
}

