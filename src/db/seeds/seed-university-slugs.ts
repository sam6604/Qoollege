import { db } from "@/db/db";
import { universities } from "@/db/schema";
import { and, eq, isNull } from "drizzle-orm";

import { getUniversitiesWithSlugs } from "@/lib/actions/university/university-slug";

async function seedUniversitySlugs() {
  console.log("🚀 Starting university slug seeding…");

  // 1. Generate slugs using your tested logic
  const { universities: resolved, duplicates } =
    await getUniversitiesWithSlugs();

  if (resolved.length === 0) {
    console.log("⚠️ No universities found to seed.");
    return;
  }

  console.log(`✅ Slugs generated for ${resolved.length} universities`);
  console.log(`⚠️ Duplicate-handled universities: ${duplicates.length}`);
  
  // 2. Update ONLY rows where slug is NULL and status is PUBLISHED
  // First, get all universities with NULL slugs to check their status
  const unisWithNullSlugs = await db.select({ 
    id: universities.id, 
    status: universities.status 
  })
    .from(universities)
    .where(isNull(universities.slug));
    
  const skippedIds = new Set(
    unisWithNullSlugs
      .filter(u => u.status !== "PUBLISHED")
      .map(u => u.id)
  );
  
  if (skippedIds.size > 0) {
    console.log(`⚠️ ${skippedIds.size} universities with non-PUBLISHED status will be skipped`);
  }
  
  let updatedCount = 0;
  let skippedCount = 0;

  for (const uni of resolved) {
    // Skip non-PUBLISHED universities
    if (skippedIds.has(uni.id)) {
      skippedCount++;
      continue;
    }
    
    await db
      .update(universities)
      .set({ slug: uni.slug })
      .where(
        and(
          eq(universities.id, uni.id),
          isNull(universities.slug)
        )
      );
  
    updatedCount++;
  }

  console.log(`🎯 Updated ${updatedCount} university slugs`);
  if (skippedCount > 0) {
    console.log(`⏭️  Skipped ${skippedCount} non-PUBLISHED universities`);
  }
  console.log("✅ University slug seeding completed.");
}

seedUniversitySlugs()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ University slug seeding failed:", err);
    process.exit(1);
  });


