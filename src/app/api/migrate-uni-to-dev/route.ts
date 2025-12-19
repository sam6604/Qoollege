// app/api/migrate-uni-to-dev/route.ts
// MAKE SURE TO UPDATE THE DATABASE_URLS IN THE ENV FILE BEFORE RUNNING THIS SCRIPT
// ADDED CONSTRAINTS TO SCHEMA TO PREVENT BLOCKING UNIVERSITIES FROM BEING UPDATED/DELETED
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "@/db/schema";
import { env } from "@/env";
import { inArray, eq, sql, getTableColumns } from "drizzle-orm";

// ============================================================================
// OLD SCRIPT - COMMENTED OUT
// ============================================================================
/*
const dbVdev = drizzle({ client: neon(env.DATABASE_URL_VDEV), schema });
const dbDatamg = drizzle({ client: neon(env.DATABASE_URL_DATAMG), schema });

export async function GET(req: Request) {
  // const url = new URL(req.url);
  // const highSchoolId = url.searchParams.get("id") || "";

  try {
    // Commented out existing high school migration code
    // // for single high school migration via id from url
    // // const [highSchool] = await dbVdev
    // //   .select()
    // //   .from(schema.highschool)
    // //   .where(eq(schema.highschool.id, highSchoolId));

    // // if (!highSchool) {
    // //   console.log("High School not found in production");
    // //   return new Response(JSON.stringify({ message: "High School not found" }), { status: 404 });
    // // }

    // // await dbDatamg
    // //   .insert(schema.highschool)
    // //   .values(highSchool)
    // //   .onConflictDoUpdate({
    // //     target: schema.highschool.id,
    // //     set: { ...highSchool,
    // //       name : "Huthinson High School",
    // //      },
    // //   });

    // // console.log(`High School ${highSchoolId} synced to dev DB!`);
    // // return new Response(JSON.stringify({ message: `High School ${highSchoolId} synced!` }), { status: 200 });

    // // for all high schools migration in bulk from vdev to datamg
    // const highSchools = await dbVdev
    //   .select()
    //   .from(schema.highschool);
    
    //   if (!highSchools.length) {
    //     console.log("No high schools found in vdev DB");
    //     return new Response(JSON.stringify({ message: "No high schools found in vdev DB" }), { status: 404 });
    //   }
    // for (const hs of highSchools) {
    //   await dbDatamg
    //     .insert(schema.highschool)
    //     .values(hs)
    //     .onConflictDoUpdate({
    //       target: schema.highschool.id,
    //       set: { ...hs },
    //     });
    // }

    // console.log("All high schools synced to datamg DB!");
    // return new Response(JSON.stringify({ message: "All high schools synced to datamg DB!" }), { status: 200 });

    // Sync universities (main table)
    const universities = await dbVdev.select().from(schema.universities);

    console.log("Universities length:", universities.length);
    if (!universities.length) {
      console.log("No universities found in VDEV");
      return new Response(
        JSON.stringify({ message: "No universities found in VDEV" }),
        { status: 404 }
      );
    }
    console.log("Starting to sync universities to datamg DB...");
    // Bulk upsert universities
    for (const uni of universities) {
      await dbDatamg
        .insert(schema.universities)
        .values(uni)
        .onConflictDoUpdate({
          target: schema.universities.id,
          set: { ...uni },
        });
    }

    console.log("Universities synced to datamg DB!");

    const universityIds = universities.map((u) => u.id);
    console.log("University IDs:", universityIds);

    // Sync related tables in bulk
    const [athletics, extracurriculars, programs, flatFeeRules, pricingRules] =
      await Promise.all([
        dbVdev
          .select()
          .from(schema.athletics)
          .where(inArray(schema.athletics.universityId, universityIds)),
        dbVdev
          .select()
          .from(schema.extracurriculars)
          .where(inArray(schema.extracurriculars.universityId, universityIds)),
        dbVdev
          .select()
          .from(schema.programs)
          .where(inArray(schema.programs.universityId, universityIds)),
        dbVdev
          .select()
          .from(schema.flatFeePricingRules)
          .where(
            inArray(schema.flatFeePricingRules.universityId, universityIds)
          ),
        dbVdev
          .select()
          .from(schema.pricingRules)
          .where(inArray(schema.pricingRules.universityId, universityIds)),
      ]);

    console.log("Athletics:", athletics);
    console.log("Extracurriculars:", extracurriculars);
    console.log("Programs:", programs);
    console.log("FlatFeeRules:", flatFeeRules);
    console.log("PricingRules:", pricingRules);

    // Bulk upsert related tables
    if (athletics.length > 0) {
      for (const athletic of athletics) {
        await dbDatamg
          .insert(schema.athletics)
          .values(athletic)
          .onConflictDoUpdate({
            target: schema.athletics.id,
            set: { ...athletic },
          });
      }
    }

    console.log("Athletics synced to datamg DB!");

    if (extracurriculars.length > 0) {
      for (const extracurricular of extracurriculars) {
        await dbDatamg
          .insert(schema.extracurriculars)
          .values(extracurricular)
          .onConflictDoUpdate({
            target: schema.extracurriculars.id,
            set: { ...extracurricular },
          });
      }
    }

    console.log("Extracurriculars synced to datamg DB!");

    if (programs.length > 0) {
      for (const program of programs) {
        await dbDatamg
          .insert(schema.programs)
          .values(program)
          .onConflictDoUpdate({
            target: schema.programs.id,
            set: { ...program },
          });
      }
    }

    console.log("Programs synced to datamg DB!");

    if (flatFeeRules.length > 0) {
      for (const rule of flatFeeRules) {
        await dbDatamg
          .insert(schema.flatFeePricingRules)
          .values(rule)
          .onConflictDoUpdate({
            target: schema.flatFeePricingRules.id,
            set: { ...rule },
          });
      }
    }

    console.log("FlatFeeRules synced to datamg DB!");

    if (pricingRules.length > 0) {
      for (const rule of pricingRules) {
        await dbDatamg
          .insert(schema.pricingRules)
          .values(rule)
          .onConflictDoUpdate({
            target: schema.pricingRules.id,
            set: { ...rule },
          });
      }
    }

    console.log("PricingRules synced to datamg DB!");

    return new Response(
      JSON.stringify({
        message: "Universities and related data synced successfully",
        counts: {
          universities: universities.length,
          athletics: athletics.length,
          extracurriculars: extracurriculars.length,
          programs: programs.length,
          flatFeeRules: flatFeeRules.length,
          pricingRules: pricingRules.length,
        },
      }),
      { status: 200 }
    );
  } catch (err) {
    console.error(err);
    console.log("Error syncing data");
    return new Response(
      JSON.stringify({ message: "Error syncing data", error: String(err) }),
      { status: 500 }
    );
  }
}
*/

// ============================================================================
// NEW MIGRATION SCRIPT
// ============================================================================

/**
 * Batch insert helper function with onConflictDoUpdate support
 * Processes records in chunks to avoid query size limits
 * Automatically reduces batch size if "value too large" error occurs
 */
async function batchUpsert<T extends Record<string, any>>(
  db: ReturnType<typeof drizzle>,
  table: any,
  records: T[],
  conflictTarget: any,
  batchSize: number = 500,
  tableName: string = "records",
  minBatchSize: number = 10
): Promise<number> {
  if (records.length === 0) return 0;

  let processed = 0;
  let currentBatchSize = batchSize;
  const totalBatches = Math.ceil(records.length / currentBatchSize);

  // Get all columns from the table to construct the set object
  const columns = getTableColumns(table);
  const setObject: Record<string, any> = {};
  
  // Map each column to reference the excluded value using sql template
  for (const [key, column] of Object.entries(columns)) {
    // Skip the conflict target column(s) as they shouldn't be updated
    if (Array.isArray(conflictTarget)) {
      const conflictKeys = conflictTarget.map((t: any) => t.name);
      if (conflictKeys.includes(key)) continue;
    } else if (conflictTarget.name === key) {
      continue;
    }
    
    // Reference the excluded column value using sql.raw
    // The column name is the database column name (may differ from TypeScript key)
    const columnName = (column as { name: string }).name;
    setObject[key] = sql.raw(`excluded."${columnName}"`);
  }

  for (let i = 0; i < records.length; ) {
    const batch = records.slice(i, i + currentBatchSize);
    const batchNum = Math.floor(i / currentBatchSize) + 1;
    
    // Helper to check if error is "value too large" - checks multiple error properties
    const isValueTooLargeError = (error: any): boolean => {
      if (!error) return false;
      
      const errorString = JSON.stringify(error).toLowerCase();
      const message = String(error?.message || "").toLowerCase();
      const causeMessage = String(error?.cause?.message || "").toLowerCase();
      const causeString = String(error?.cause || "").toLowerCase();
      
      return (
        message.includes("value too large") ||
        message.includes("too large to transmit") ||
        message.includes("error serializing parameter") ||
        causeMessage.includes("value too large") ||
        causeMessage.includes("too large to transmit") ||
        causeMessage.includes("error serializing parameter") ||
        causeString.includes("value too large") ||
        causeString.includes("too large to transmit") ||
        errorString.includes("value too large") ||
        errorString.includes("too large to transmit")
      );
    };

    try {
      await db
        .insert(table)
        .values(batch as any)
        .onConflictDoUpdate({
          target: conflictTarget,
          set: setObject,
        });

      processed += batch.length;
      i += currentBatchSize;
      
      // Reset batch size to original if we successfully processed after reducing it
      if (currentBatchSize < batchSize) {
        currentBatchSize = Math.min(batchSize, currentBatchSize * 2);
        console.log(`  Batch size restored to ${currentBatchSize} for ${tableName}`);
      }
      
      if (totalBatches > 1 && (batchNum % 10 === 0 || i >= records.length)) {
        console.log(`  Progress: ${processed}/${records.length} ${tableName} (batch ${batchNum})`);
      }
    } catch (error: any) {
      // Check if this is a "value too large" error
      const isTooLarge = isValueTooLargeError(error);
      
      // If error is "value too large", try with smaller batch
      if (isTooLarge && currentBatchSize > minBatchSize) {
        const newBatchSize = Math.max(minBatchSize, Math.floor(currentBatchSize / 2));
        console.log(`  ⚠️  Batch too large for ${tableName} (batch ${batchNum}, size ${currentBatchSize}), reducing to ${newBatchSize} and retrying...`);
        currentBatchSize = newBatchSize;
        // Don't increment i, retry the same batch with smaller size
        continue;
      }
      
      // If it's a "too large" error but we're already at minimum batch size, log and skip
      if (isTooLarge && currentBatchSize <= minBatchSize) {
        console.error(`  ❌ Batch ${batchNum} for ${tableName} is too large even at minimum batch size (${minBatchSize}). Skipping batch.`);
        // Try individual inserts as last resort
      } else {
        console.error(`Error in batch ${batchNum} for ${tableName}:`, error);
      }
      
      // Fallback to individual inserts for this batch
      console.log(`  Falling back to individual inserts for batch ${batchNum}...`);
      for (const record of batch) {
        try {
          await db
            .insert(table)
            .values(record as any)
            .onConflictDoUpdate({
              target: conflictTarget,
              set: { ...record },
            });
          processed++;
        } catch (individualError) {
          console.error(`  Failed to insert individual record:`, individualError);
        }
      }
      i += currentBatchSize;
    }
  }

  return processed;
}

/**
 * University Migration Script
 * 
 * Migrates university data and all related tables from source DB to target DB.
 * 
 * Query Parameters:
 * - source: Source database URL env var name (default: "DATABASE_URL_VDEV")
 * - target: Target database URL env var name (default: "DATABASE_URL_DATAMG")
 * - universityId: Optional - migrate specific university by ID
 * - includeUserData: Optional - include user-related data (savedUniversities, tasks) - default: false
 * - includeHistory: Optional - include edit history - default: false
 * - batchSize: Optional - number of records per batch (default: 1000)
 */
export async function GET(req: Request) {
  const startTime = Date.now();
  
  try {
    const url = new URL(req.url);
    const sourceEnv = url.searchParams.get("source") || "DATABASE_URL_VDEV";
    const targetEnv = url.searchParams.get("target") || "DATABASE_URL_DATAMG";
    const universityId = url.searchParams.get("universityId");
    const includeUserData = url.searchParams.get("includeUserData") === "true";
    const includeHistory = url.searchParams.get("includeHistory") === "true";
    const batchSize = Math.min(
      Math.max(parseInt(url.searchParams.get("batchSize") || "500"), 10),
      5000
    );

    // Get database URLs from env
    const sourceUrl = env[sourceEnv as keyof typeof env] as string;
    const targetUrl = env[targetEnv as keyof typeof env] as string;

    if (!sourceUrl || !targetUrl) {
      return new Response(
        JSON.stringify({
          error: "Invalid database environment variables",
          sourceEnv,
          targetEnv,
        }),
        { status: 400 }
      );
    }

    // Initialize database connections
    const sourceDb = drizzle({ client: neon(sourceUrl), schema });
    const targetDb = drizzle({ client: neon(targetUrl), schema });

    console.log(`Starting migration from ${sourceEnv} to ${targetEnv}`);

    // Fetch universities
    let universities;
    if (universityId) {
      universities = await sourceDb
        .select()
        .from(schema.universities)
        .where(eq(schema.universities.id, universityId));
      
      if (universities.length === 0) {
        return new Response(
          JSON.stringify({ error: `University ${universityId} not found in source DB` }),
          { status: 404 }
        );
      }
      console.log(`Migrating single university: ${universityId}`);
    } else {
      universities = await sourceDb.select().from(schema.universities);
      console.log(`Migrating ${universities.length} universities`);
    }

    if (universities.length === 0) {
      return new Response(
        JSON.stringify({ error: "No universities found in source DB" }),
        { status: 404 }
      );
    }

    const universityIds = universities.map((u) => u.id);
    const counts: Record<string, number> = {};

    // 1. Migrate main universities table - BATCHED
    console.log(`Migrating ${universities.length} universities in batches of ${batchSize}...`);
    counts.universities = await batchUpsert(
      targetDb,
      schema.universities,
      universities,
      schema.universities.id,
      batchSize,
      "universities"
    );
    console.log(`✓ Migrated ${counts.universities} universities`);

    // 2. Migrate related tables in parallel
    console.log("Fetching related data...");
    const [
      athletics,
      extracurriculars,
      programs,
      flatFeeRules,
      pricingRules,
      piqs,
      sources,
      extraData,
    ] = await Promise.all([
      sourceDb
        .select()
        .from(schema.athletics)
        .where(inArray(schema.athletics.universityId, universityIds)),
      sourceDb
        .select()
        .from(schema.extracurriculars)
        .where(inArray(schema.extracurriculars.universityId, universityIds)),
      sourceDb
        .select()
        .from(schema.programs)
        .where(inArray(schema.programs.universityId, universityIds)),
      sourceDb
        .select()
        .from(schema.flatFeePricingRules)
        .where(inArray(schema.flatFeePricingRules.universityId, universityIds)),
      sourceDb
        .select()
        .from(schema.pricingRules)
        .where(inArray(schema.pricingRules.universityId, universityIds)),
      sourceDb
        .select()
        .from(schema.piqs)
        .where(inArray(schema.piqs.universityId, universityIds)),
      sourceDb
        .select()
        .from(schema.sources)
        .where(inArray(schema.sources.universityId, universityIds)),
      sourceDb
        .select()
        .from(schema.universitiesExtraData)
        .where(inArray(schema.universitiesExtraData.universityId, universityIds)),
    ]);

    // Migrate athletics - BATCHED
    if (athletics.length > 0) {
      console.log(`Migrating ${athletics.length} athletics in batches...`);
      counts.athletics = await batchUpsert(
        targetDb,
        schema.athletics,
        athletics,
        schema.athletics.id,
        batchSize,
        "athletics"
      );
      console.log(`✓ Migrated ${counts.athletics} athletics`);
    }

    // Migrate extracurriculars - BATCHED
    if (extracurriculars.length > 0) {
      console.log(`Migrating ${extracurriculars.length} extracurriculars in batches...`);
      counts.extracurriculars = await batchUpsert(
        targetDb,
        schema.extracurriculars,
        extracurriculars,
        schema.extracurriculars.id,
        batchSize,
        "extracurriculars"
      );
      console.log(`✓ Migrated ${counts.extracurriculars} extracurriculars`);
    }

    // Migrate programs - BATCHED
    if (programs.length > 0) {
      console.log(`Migrating ${programs.length} programs in batches...`);
      counts.programs = await batchUpsert(
        targetDb,
        schema.programs,
        programs,
        schema.programs.id,
        batchSize,
        "programs"
      );
      console.log(`✓ Migrated ${counts.programs} programs`);
    }

    // Migrate flat fee pricing rules - BATCHED
    if (flatFeeRules.length > 0) {
      console.log(`Migrating ${flatFeeRules.length} flat fee pricing rules in batches...`);
      counts.flatFeePricingRules = await batchUpsert(
        targetDb,
        schema.flatFeePricingRules,
        flatFeeRules,
        schema.flatFeePricingRules.id,
        batchSize,
        "flat fee pricing rules"
      );
      console.log(`✓ Migrated ${counts.flatFeePricingRules} flat fee pricing rules`);
    }

    // Migrate pricing rules - BATCHED
    if (pricingRules.length > 0) {
      console.log(`Migrating ${pricingRules.length} pricing rules in batches...`);
      counts.pricingRules = await batchUpsert(
        targetDb,
        schema.pricingRules,
        pricingRules,
        schema.pricingRules.id,
        batchSize,
        "pricing rules"
      );
      console.log(`✓ Migrated ${counts.pricingRules} pricing rules`);
    }

    // Migrate PIQs - BATCHED
    if (piqs.length > 0) {
      console.log(`Migrating ${piqs.length} PIQs in batches...`);
      counts.piqs = await batchUpsert(
        targetDb,
        schema.piqs,
        piqs,
        schema.piqs.id,
        batchSize,
        "PIQs"
      );
      console.log(`✓ Migrated ${counts.piqs} PIQs`);
    }

    // Migrate sources - BATCHED
    if (sources.length > 0) {
      console.log(`Migrating ${sources.length} sources in batches...`);
      counts.sources = await batchUpsert(
        targetDb,
        schema.sources,
        sources,
        schema.sources.id,
        batchSize,
        "sources"
      );
      console.log(`✓ Migrated ${counts.sources} sources`);
    }

    // Migrate extra data - BATCHED
    if (extraData.length > 0) {
      console.log(`Migrating ${extraData.length} extra data entries in batches...`);
      counts.extraData = await batchUpsert(
        targetDb,
        schema.universitiesExtraData,
        extraData,
        schema.universitiesExtraData.id,
        batchSize,
        "extra data entries"
      );
      console.log(`✓ Migrated ${counts.extraData} extra data entries`);
    }

    // Optional: Migrate user-related data
    if (includeUserData) {
      console.log("Fetching user-related data...");
      const [savedUniversities, tasks] = await Promise.all([
        sourceDb
          .select()
          .from(schema.savedUniversities)
          .where(inArray(schema.savedUniversities.universityId, universityIds)),
        sourceDb
          .select()
          .from(schema.tasks)
          .where(inArray(schema.tasks.universityId, universityIds)),
      ]);

      if (savedUniversities.length > 0) {
        console.log(`Migrating ${savedUniversities.length} saved universities in batches...`);
        counts.savedUniversities = await batchUpsert(
          targetDb,
          schema.savedUniversities,
          savedUniversities,
          schema.savedUniversities.id,
          batchSize,
          "saved universities"
        );
        console.log(`✓ Migrated ${counts.savedUniversities} saved universities`);
      }

      if (tasks.length > 0) {
        console.log(`Migrating ${tasks.length} tasks in batches...`);
        counts.tasks = await batchUpsert(
          targetDb,
          schema.tasks,
          tasks,
          schema.tasks.id,
          batchSize,
          "tasks"
        );
        console.log(`✓ Migrated ${counts.tasks} tasks`);
      }
    }

    // Optional: Migrate edit history
    if (includeHistory) {
      console.log("Fetching edit history...");
      const editHistory = await sourceDb
        .select()
        .from(schema.universityEditHistory)
        .where(inArray(schema.universityEditHistory.universityId, universityIds));

      if (editHistory.length > 0) {
        console.log(`Migrating ${editHistory.length} edit history entries in batches...`);
        counts.editHistory = await batchUpsert(
          targetDb,
          schema.universityEditHistory,
          editHistory,
          schema.universityEditHistory.id,
          batchSize,
          "edit history entries"
        );
        console.log(`✓ Migrated ${counts.editHistory} edit history entries`);
      }
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`Migration completed successfully in ${duration}s!`);

    return new Response(
      JSON.stringify({
        success: true,
        message: "University data migrated successfully",
        source: sourceEnv,
        target: targetEnv,
        universityId: universityId || "all",
        batchSize,
        duration: `${duration}s`,
        counts,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Migration error:", err);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Migration failed",
        details: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}