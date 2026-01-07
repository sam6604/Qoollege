import { db } from "@/db/db";
import { universities } from "@/db/schema";
import { sql, SQL } from "drizzle-orm";
import { getUniversitiesWithSlugs } from "@/lib/actions/university/university-slug";

const BATCH_SIZE = 1000;

/**
 * Bulk update slugs using VALUES clause
 * Neon-compatible (NO transactions)
 */
async function batchUpdateSlugs(
  universitiesToUpdate: Array<{ id: string; slug: string }>
): Promise<number> {
  if (universitiesToUpdate.length === 0) return 0;

  const values: SQL[] = universitiesToUpdate.map(
    (u) => sql`(${u.id}::uuid, ${u.slug}::text)`
  );

  await db.execute(
    sql`
      UPDATE ${universities}
      SET slug = updates.slug
      FROM (VALUES ${sql.join(values, sql`, `)}) AS updates(id, slug)
      WHERE ${universities.id} = updates.id
        AND ${universities.slug} IS NULL
    `
  );

  return universitiesToUpdate.length;
}

async function seedUniversitySlugs() {
  console.log("Starting university slug seeding…");

  const { universities: resolved, duplicates } =
    await getUniversitiesWithSlugs();

  console.log(`✅ Slugs generated for ${resolved.length} universities`);
  console.log(`⚠️ Duplicate-handled universities: ${duplicates.length}`);

  if (resolved.length === 0) {
    console.log("⚠️ Nothing to update.");
    return;
  }

  let totalUpdated = 0;
  const totalBatches = Math.ceil(resolved.length / BATCH_SIZE);

  for (let i = 0; i < resolved.length; i += BATCH_SIZE) {
    const batch = resolved.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;

    if (totalBatches > 1) {
      console.log(`Batch ${batchNum}/${totalBatches} (${batch.length})`);
    }

    const updated = await batchUpdateSlugs(batch);
    totalUpdated += updated;
  }

  console.log(`University slugs updated: ${totalUpdated}`);
  console.log("✅ University slug seeding completed.");
}

seedUniversitySlugs()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ University slug seeding failed:", err);
    process.exit(1);
  });
