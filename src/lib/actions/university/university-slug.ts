import { db } from "@/db/db";
import { universities } from "@/db/schema";

/* =========================
   Types
========================= */
type UniRow = {
  id: string;
  name: string | null;
  city: string | null;
  state: string | null;
};

type UniWithSlug = UniRow & {
  slug: string;
};

/* =========================
   Slugify
========================= */
export function slugify(input: string): string {
  const MAX_SLUG_LENGTH = 150;
  return input
    .toLowerCase()
    .normalize("NFKD") // Handle accented characters
    .replace(/[\u0300-\u036f]/g, "") 
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH); // Safeguard against massive URLs
}

/* =========================
   Fetch
========================= */
async function fetchUniversities(): Promise<UniRow[]> {
  return db
    .select({
      id: universities.id,
      name: universities.name,
      city: universities.city,
      state: universities.state,
    })
    .from(universities);
}

/* =========================
   Shared slug generation logic
========================= */
/**
 * Generate a base slug for a university optimistically, without database checks.
 * This function generates slugs based on input parameters only. Uniqueness is
 * enforced by the database unique constraint, with retry logic handling collisions.
 * 
 * @param name - University name
 * @param state - State abbreviation (e.g., "CA")
 * @param city - City name (optional)
 * @param suffix - Optional numeric suffix (e.g., 1, 2, 3) for collision resolution
 * @returns Base slug for the university
 */
export function generateSlugForUniversity(
  name: string,
  state: string,
  city: string | null | undefined,
  suffix?: number
): string {
  if (!name || !name.trim()) {
    throw new Error("University name is required");
  }

  const baseSlug = slugify(name.trim());
  if (!baseSlug) {
    throw new Error("Unable to generate base slug from university name");
  }

  // If city is provided, use city-state slug format
  if (city) {
    const citySlug = slugify(city);
    const stateSlug = (state && state.trim()) ? slugify(state) : "unknown-state";
    const cityStateSlug = `${baseSlug}-${citySlug}-${stateSlug}`;
    
    // Append suffix if provided
    return suffix !== undefined ? `${cityStateSlug}-${suffix}` : cityStateSlug;
  }

  // No city: use base slug with optional suffix
  return suffix !== undefined ? `${baseSlug}-${suffix}` : baseSlug;
}

/**
 * Check if an error is a PostgreSQL unique constraint violation
 */
function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  
  const err = error as { code?: string; message?: string };
  return (
    err.code === "23505" ||
    (typeof err.message === "string" && (
      err.message.includes("unique constraint") ||
      err.message.includes("duplicate key")
    ))
  );
}

/**
 * Maximum number of retry attempts for slug generation
 */
const MAX_SLUG_RETRIES = 10;

/**
 * Retry wrapper for database operations that may fail due to slug collisions.
 * On unique constraint violation, retries with incremented suffix (-1, -2, etc.).
 * 
 * @param generateSlug - Function that generates a slug given a suffix number
 * @param operation - Async function that performs the database operation with the given slug
 * @returns The result of the operation
 */
export async function generateSlugWithRetry<T>(
  generateSlug: (suffix?: number) => string,
  operation: (slug: string) => Promise<T>
): Promise<T> {
  let lastError: unknown;
  
  for (let attempt = 0; attempt <= MAX_SLUG_RETRIES; attempt++) {
    const suffix = attempt === 0 ? undefined : attempt;
    const slug = generateSlug(suffix);
    
    try {
      return await operation(slug);
    } catch (error) {
      // If it's a unique constraint violation and we haven't exceeded retry limit, retry
      if (isUniqueConstraintError(error) && attempt < MAX_SLUG_RETRIES) {
        lastError = error;
        continue;
      }
      
      // Re-throw if it's not a unique constraint error, or we've exceeded retries
      throw error;
    }
  }
  
  // This should never be reached, but TypeScript needs it
  throw lastError || new Error("Failed to generate unique slug after maximum retries");
}

/* =========================
   Slug generation
========================= */
export async function getUniversitiesWithSlugs(): Promise<{
  universities: UniWithSlug[];
  duplicates: UniWithSlug[];
}> {
  const rows = await fetchUniversities();

  const baseMap = new Map<string, UniRow[]>();
  const universitiesWithSlugs: UniWithSlug[] = [];
  const duplicates: UniWithSlug[] = [];

  /* 1️⃣ Group by base slug (name only) */
  for (const row of rows) {
    if (!row.name) continue;

    const base = slugify(row.name);
    if (!base) continue;

    if (!baseMap.has(base)) baseMap.set(base, []);
    baseMap.get(base)!.push(row);
  }

  /* 2️⃣ Resolve uniqueness */
  for (const [base, group] of baseMap.entries()) {
    // Unique name → use base slug
    if (group.length === 1) {
      universitiesWithSlugs.push({
        ...group[0],
        slug: base,
      });
      continue;
    }

    // Duplicate name → group by city + state
    const cityStateMap = new Map<string, UniRow[]>();

    for (const row of group) {
      const city = row.city ? slugify(row.city) : "unknown-city";
      const state = row.state ? slugify(row.state) : "unknown-state";
      const slug = `${base}-${city}-${state}`;

      if (!cityStateMap.has(slug)) cityStateMap.set(slug, []);
      cityStateMap.get(slug)!.push(row);
    }

    /* 3️⃣ Resolve city+state duplicates */
    for (const [slug, list] of cityStateMap.entries()) {
      if (list.length === 1) {
        universitiesWithSlugs.push({
          ...list[0],
          slug,
        });
        continue;
      }

      /**
       * 4️⃣ STILL duplicate → numeric suffix
       * We sort by ID here to ensure that "University-A-1" always 
       * points to the same ID every time this script runs.
       */
      const stableList = list.sort((a, b) => a.id.localeCompare(b.id));

      stableList.forEach((row, index) => {
        const finalSlug = index === 0 ? slug : `${slug}-${index + 1}`;

        const VALID_SLUG_REGEX = /^[a-z0-9-]+$/;
        if (!VALID_SLUG_REGEX.test(finalSlug)) {
          throw new Error(`Invalid slug format generated for university: ${finalSlug}`);
        }


        const uni = {
          ...row,
          slug: finalSlug,
        };

        universitiesWithSlugs.push(uni);
        
        // These are the ones to flag for your lead
        duplicates.push(uni);
      });
    }
  }

  return {
    universities: universitiesWithSlugs,
    duplicates,
  };
}
