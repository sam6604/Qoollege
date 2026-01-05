import { db } from "@/db/db";
import { universities } from "@/db/schema";
import { and, eq, inArray, isNull, sql, SQL } from "drizzle-orm";

import { getUniversitiesWithSlugs } from "@/lib/actions/university/university-slug";

const BATCH_SIZE = 1000;

/**
 * Perform batch update using VALUES clause with JOIN for efficient bulk updates
 * Uses a single SQL query to update multiple universities at once
 */
async function batchUpdateSlugs(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  universitiesToUpdate: Array<{ id: string; slug: string }>
): Promise<number> {
  if (universitiesToUpdate.length === 0) {
    return 0;
  }

  // Build VALUES clause for the update data
  const valuesParts: SQL[] = [];

  universitiesToUpdate.forEach((uni) => {
    valuesParts.push(sql`(${uni.id}::uuid, ${uni.slug}::text)`);
  });

  // Use VALUES clause with JOIN for efficient bulk update
  // This is more efficient than individual updates and cleaner than CASE WHEN for large batches
  await tx.execute(
    sql`
      UPDATE ${universities}
      SET slug = updates.slug
      FROM (VALUES ${sql.join(valuesParts, sql`, `)}) AS updates(id, slug)
      WHERE ${universities.id} = updates.id
        AND ${universities.slug} IS NULL
    `
  );

  return universitiesToUpdate.length;
}

async function seedUniversitySlugs() {
  console.log("🚀 Starting university slug seeding…");

  const { universities: resolved, duplicates } =
    await getUniversitiesWithSlugs();

  if (resolved.length === 0) {
    console.log("⚠️ No universities found to seed.");
    return;
  }

  console.log(`✅ Slugs generated for ${resolved.length} universities`);
  console.log(`⚠️ Duplicate-handled universities: ${duplicates.length}`);

  // Filter to only universities that need slug updates (where slug is null)
  // We'll check this in the SQL query, but filter here for accurate counting
  const universitiesToUpdate = resolved;

  if (universitiesToUpdate.length === 0) {
    console.log("⚠️ No universities need slug updates (all already have slugs).");
    return;
  }

  let totalUpdated = 0;

  try {
    // Process in batches within a transaction for atomicity
    await db.transaction(async (tx) => {
      const totalBatches = Math.ceil(universitiesToUpdate.length / BATCH_SIZE);

      for (let i = 0; i < universitiesToUpdate.length; i += BATCH_SIZE) {
        const batch = universitiesToUpdate.slice(i, i + BATCH_SIZE);
        const batchNum = Math.floor(i / BATCH_SIZE) + 1;

        if (totalBatches > 1) {
          console.log(
            `📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} universities)...`
          );
        }

        // Perform batch update
        await batchUpdateSlugs(tx, batch);
        totalUpdated += batch.length;

        if (totalBatches > 1) {
          console.log(
            `  ✓ Processed ${batch.length} universities in batch ${batchNum}`
          );
        }
      }
    });

    console.log(`🎯 University slugs updated: ${totalUpdated} universities`);
    console.log("✅ University slug seeding completed.");
  } catch (error) {
    console.error("❌ University slug seeding failed:", error);
    throw error;
  }
}

seedUniversitySlugs()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ University slug seeding failed:", err);
    process.exit(1);
  });
