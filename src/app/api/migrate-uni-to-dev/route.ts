// app/api/migrate-uni-to-dev/route.ts
// MAKE SURE TO UPDATE THE DATABASE_URLS IN THE ENV FILE BEFORE RUNNING THIS SCRIPT
// ADDED CONSTRAINTS TO SCHEMA TO PREVENT BLOCKING UNIVERSITIES FROM BEING UPDATED/DELETED
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "@/db/schema";
import { env } from "@/env";
import { inArray, eq, sql, getTableColumns } from "drizzle-orm";
import { randomUUID } from "node:crypto";

// Dev user ID to use for all user ID fields during migration
const DEV_USER_ID = env.MIGRATION_DEV_USER_ID;
if (!DEV_USER_ID) {
  throw new Error("MIGRATION_DEV_USER_ID is not set in the environment variables");
}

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

    // Get all columns from the table to construct the set object
    const columns = getTableColumns(table);
  // Hardcode all user ID fields to dev user ID to prevent foreign key errors
  const processedRecords = records.map((record) => {
    const processed: any = { ...record };

    if ("id" in columns && !processed.id) {
      processed.id = randomUUID();
    }
    if ("created_by" in processed || "createdBy" in processed) {
      processed.created_by = DEV_USER_ID;
      processed.createdBy = DEV_USER_ID;
    }
    if ("updated_by" in processed || "updatedBy" in processed) {
      processed.updated_by = DEV_USER_ID;
      processed.updatedBy = DEV_USER_ID;
    }
    if ("assigned_to" in processed || "assignedTo" in processed) {
      processed.assigned_to = DEV_USER_ID;
      processed.assignedTo = DEV_USER_ID;
    }
    if ("approved_by" in processed || "approvedBy" in processed) {
      processed.approved_by = DEV_USER_ID;
      processed.approvedBy = DEV_USER_ID;
    }
    return processed;
  });

  let processed = 0;
  let currentBatchSize = batchSize;
  const totalBatches = Math.ceil(processedRecords.length / currentBatchSize);


  const setObject: Record<string, any> = {};
  
 // Map each column to reference the excluded value using sql template
for (const [key, column] of Object.entries(columns)) {
  const columnName = (column as { name: string }).name;

  // Determine conflict keys
  const conflictKeys = Array.isArray(conflictTarget)
    ? conflictTarget.map((c: any) => c.name)
    : [conflictTarget.name];

  // Skip conflict keys and primary key 'id'
  if (conflictKeys.includes(columnName) || columnName === "id") continue;

  // Optionally skip assigned_to if you want it fixed to DEV_USER_ID
  if (columnName === "assigned_to") continue;

  setObject[key] = sql.raw(`excluded."${columnName}"`);
}


  for (let i = 0; i < processedRecords.length; ) {
    const batch = processedRecords.slice(i, i + currentBatchSize);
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
      
      if (totalBatches > 1 && (batchNum % 10 === 0 || i >= processedRecords.length)) {
        console.log(`  Progress: ${processed}/${processedRecords.length} ${tableName} (batch ${batchNum})`);
      }
    } catch (error: any) {
      // Check if this is a "value too large" error
      const isTooLarge = isValueTooLargeError(error);
      
      // If error is "value too large", try with smaller batch
      if (isTooLarge && currentBatchSize > minBatchSize) {
        const newBatchSize = Math.max(minBatchSize, Math.floor(currentBatchSize / 2));
        console.log(` Batch too large for ${tableName} (batch ${batchNum}, size ${currentBatchSize}), reducing to ${newBatchSize} and retrying...`);
        currentBatchSize = newBatchSize;
        // Don't increment i, retry the same batch with smaller size
        continue;
      }
      
      // If it's a "too large" error but we're already at minimum batch size, log and skip
      if (isTooLarge && currentBatchSize <= minBatchSize) {
        console.error(`Error in batch ${batchNum} for ${tableName} is too large even at minimum batch size (${minBatchSize}). Skipping batch.`);
        // Try individual inserts as last resort
      } else {
        console.error(`Error in batch ${batchNum} for ${tableName}:`, error);
      }
      
      // Fallback to individual inserts for this batch
      console.log(`  Falling back to individual inserts for batch ${batchNum}...`);

for (const record of batch) {
  const { assigned_to, created_by, updated_by, approved_by, assignedTo, createdBy, updatedBy, approvedBy, ...rest } = record;

  const insertValues = {
    ...rest,
    id:record.id ?? randomUUID(),
    assigned_to: DEV_USER_ID,
    created_by: DEV_USER_ID,
    updated_by: DEV_USER_ID,
    approved_by: DEV_USER_ID,
    assignedTo: DEV_USER_ID,
    createdBy: DEV_USER_ID,
    updatedBy: DEV_USER_ID,
    approvedBy: DEV_USER_ID,
  };

  const updateValues = {
    ...rest,
    assigned_to: DEV_USER_ID,
    created_by: DEV_USER_ID,
    updated_by: DEV_USER_ID,
    approved_by: DEV_USER_ID,
    assignedTo: DEV_USER_ID,
    createdBy: DEV_USER_ID,
    updatedBy: DEV_USER_ID,
    approvedBy: DEV_USER_ID,
  };

  if ("id" in updateValues) {
    throw new Error("BUG: id must never be updated in onConflictDoUpdate");
  }

  await db.insert(table)
    .values(insertValues)
    .onConflictDoUpdate({
      target: conflictTarget,
      set: updateValues,
    });
}

      i +=  batch.length;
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
 * - source: Source database URL env var name (default: "DATABASE_URL_PROD")
 * - target: Target database URL env var name (default: "DATABASE_URL_DEV")
 * - universityId: Optional - migrate specific university by ID
 * - includeUserData: Optional - include user-related data (savedUniversities, tasks) - default: false
 * - includeHistory: Optional - include edit history - default: false
 * - batchSize: Optional - number of records per batch (default: 1000)
 */
export async function GET(req: Request) {
  const startTime = Date.now();
  
  try {
    const url = new URL(req.url);
    const sourceEnv = url.searchParams.get("source") || "DATABASE_URL_PROD";
    const targetEnv = url.searchParams.get("target") || "DATABASE_URL_DEV";
    const universityId = url.searchParams.get("universityId");
    const includeUserData = url.searchParams.get("includeUserData") === "true";
    const includeHistory = url.searchParams.get("includeHistory") === "true";
    const batchSize = Math.min(
      Math.max(parseInt(url.searchParams.get("batchSize") || "500"), 10),
      5000
    );

    function getEnvUrl(key: string): string {
      const value = env[key as keyof typeof env];
      if (!value || typeof value !== "string") {
        throw new Error(`Invalid or missing env var: ${key}`);
      }
      return value;
    }
    
    const sourceUrl = getEnvUrl(sourceEnv);
    const targetUrl = getEnvUrl(targetEnv);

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
    let sourceDb, targetDb;

    try {
      sourceDb = drizzle({ client: neon(sourceUrl), schema });
      targetDb = drizzle({ client: neon(targetUrl), schema });
    } catch (err) {
      console.error("Failed to initialize database connections", err);
      throw new Error("Database connection initialization failed");
    }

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
    
    // Hardcode all user ID fields to dev user ID to prevent foreign key errors
    // Some user IDs exist in prod but not in dev, so using this fixed value ensures inserts/updates succeed
    universities = universities.map(u => ({
      ...u,
      assigned_to: DEV_USER_ID,
      created_by: DEV_USER_ID,
      updated_by: DEV_USER_ID,
      approved_by: DEV_USER_ID,
    }));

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
    const flatFeeRulesNoId = flatFeeRules.map(({ id, ...rest }) => rest);
    const pricingRulesNoId = pricingRules.map(({ id, ...rest }) => rest);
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
        flatFeeRulesNoId,
        [schema.flatFeePricingRules.universityId, schema.flatFeePricingRules.designation],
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
        pricingRulesNoId,
        [schema.pricingRules.universityId, schema.pricingRules.designation],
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
          [schema.savedUniversities.universityId, schema.savedUniversities.userId],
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