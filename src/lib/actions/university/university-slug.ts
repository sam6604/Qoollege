import { db } from "@/db/db";
import { universities } from "@/db/schema";
import { and, eq, ilike, or, sql } from "drizzle-orm";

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
 * Generate a slug for a single university, following the same logic as bulk generation.
 * This ensures consistent slug generation between single inserts and bulk operations.
 * 
 * @param name - University name
 * @param state - State abbreviation (e.g., "CA")
 * @param city - City name (optional)
 * @param universityId - University ID (for stable sorting when determining numeric suffix)
 * @returns Unique slug for the university
 */
export async function generateSlugForUniversity(
  name: string,
  state: string,
  city: string | null | undefined,
  universityId: string
): Promise<string> {
  if (!name || !name.trim()) {
    throw new Error("University name is required");
  }

  const baseSlug = slugify(name.trim());
  if (!baseSlug) {
    throw new Error("Unable to generate base slug from university name");
  }

  // Normalize city and state for slug generation
  const citySlug = city ? slugify(city) : "unknown-city";
  const stateSlug = (state && state.trim()) ? slugify(state) : "unknown-state";
  const cityStateSlug = `${baseSlug}-${citySlug}-${stateSlug}`;

  // Query universities with slugs that match the base slug or start with it
  // This efficiently finds potential collisions. We'll verify by name to ensure correctness.
  // Exclude the current university to avoid self-collision when updating
  const potentialMatches = await db
    .select({
      id: universities.id,
      name: universities.name,
      city: universities.city,
      state: universities.state,
      slug: universities.slug,
    })
    .from(universities)
    .where(
      and(
        or(
          eq(universities.slug, baseSlug),
          ilike(universities.slug, `${baseSlug}-%`)
        ),
        // Exclude current university to prevent self-collision during updates
        sql`${universities.id} != ${universityId}`
      )
    );

  // Filter to universities that actually have the same base slug (verify by name)
  // This handles edge cases where slugs might have been manually changed
  const universitiesWithSameBase = potentialMatches.filter((uni) => {
    if (!uni.name) return false;
    const uniBaseSlug = slugify(uni.name);
    return uniBaseSlug === baseSlug;
  });

  // If no collisions with base slug, return it
  if (universitiesWithSameBase.length === 0) {
    return baseSlug;
  }

  // Filter to universities with the same city-state combination
  const matchingCityState = universitiesWithSameBase.filter((uni) => {
    const uniCitySlug = uni.city ? slugify(uni.city) : "unknown-city";
    const uniStateSlug = uni.state ? slugify(uni.state) : "unknown-state";
    const uniCityStateSlug = `${baseSlug}-${uniCitySlug}-${uniStateSlug}`;
    return uniCityStateSlug === cityStateSlug;
  });

  // If no city-state collision, return city-state slug
  if (matchingCityState.length === 0) {
    return cityStateSlug;
  }

  // Create list including the new university, then sort by ID (stable sort)
  const allUniversities = [
    ...matchingCityState,
    {
      id: universityId,
      name,
      city: city || null,
      state: state || null,
      slug: null as string | null,
    },
  ];

  const sorted = allUniversities.sort((a, b) => a.id.localeCompare(b.id));

  // Find the index of our new university in the sorted list
  const index = sorted.findIndex((u) => u.id === universityId);

  // First one (index 0) gets no suffix, others get -2, -3, etc. (index + 1)
  // This matches the logic in getUniversitiesWithSlugs
  if (index === 0) {
    return cityStateSlug;
  }

  return `${cityStateSlug}-${index + 1}`;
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
