// // "use server";

// // // Sports data organized by gender
// // const SPORTS_DATA = {
// //   male: [
// //     "Baseball",
// //     "Basketball",
// //     "Bowling",
// //     "Cross Country",
// //     "Fencing",
// //     "Football",
// //     "Golf",
// //     "Gymnastics",
// //     "Ice Hockey",
// //     "Lacrosse",
// //     "Rifle",
// //     "Skiing",
// //     "Soccer",
// //     "Swimming & Diving",
// //     "Tennis",
// //     "Track and Field",
// //     "Volleyball",
// //     "Water Polo",
// //     "Wrestling",
// //   ],
// //   female: [
// //     "Acrobatics & Tumbling",
// //     "Basketball",
// //     "Beach Volleyball",
// //     "Bowling",
// //     "Cross Country",
// //     "Equestrian",
// //     "Fencing",
// //     "Field Hockey",
// //     "Flag Football",
// //     "Golf",
// //     "Gymnastics",
// //     "Ice Hockey",
// //     "Lacrosse",
// //     "Rowing",
// //     "Rugby",
// //     "Soccer",
// //     "Softball",
// //     "STUNT",
// //     "Swimming & Diving",
// //     "Tennis",
// //     "Track and Field",
// //     "Triathlon",
// //     "Volleyball",
// //     "Water Polo",
// //     "Wrestling",
// //   ],
// // };

// // /**
// //  * Get sports list filtered by gender
// //  * @param gender - User's gender ("male" or "female"). If not provided or invalid, returns all sports
// //  * @returns Success response with sports array
// //  */
// // // export async function getSportsByGender(gender?: string) {
// // //   try {
// // //     // Normalize gender to lowercase
// // //     const normalizedGender = gender?.toLowerCase();

// // //     // If gender is provided and valid, return filtered sports
// // //     if (normalizedGender === "male") {
// // //       return { success: true, data: SPORTS_DATA.male };
// // //     }

// // //     if (normalizedGender === "female") {
// // //       return { success: true, data: SPORTS_DATA.female };
// // //     }

// // //     // Default: return all sports (union of both lists, deduplicated and sorted)
// // //     const allSports = Array.from(
// // //       new Set([...SPORTS_DATA.male, ...SPORTS_DATA.female])
// // //     ).sort();

// // //     return { success: true, data: allSports };
// // //   } catch (error) {
// // //     console.error("Error fetching sports:", error);
// // //     return {
// // //       success: false,
// // //       error: error instanceof Error ? error.message : "Failed to fetch sports",
// // //       data: [],
// // //     };
// // //   }
// // // }

// // export async function getSportsByGender(gender?: string) {
// //   try {
// //     const normalizedGender = gender?.toLowerCase();

// //     if (normalizedGender === "male") {
// //       return { success: true, data: [...SPORTS_DATA.male, ...SPORTS_DATA.coed].sort() };
// //     }

// //     if (normalizedGender === "female") {
// //       return { success: true, data: [...SPORTS_DATA.female, ...SPORTS_DATA.coed].sort() };
// //     }

// //     // Default: return all sports (male + female + coed)
// //     const allSports = Array.from(
// //       new Set([
// //         ...SPORTS_DATA.male,
// //         ...SPORTS_DATA.female,
// //         ...SPORTS_DATA.coed
// //       ])
// //     ).sort();

// //     return { success: true, data: allSports };
// //   } catch (error) {
// //     console.error("Error fetching sports:", error);
// //     return {
// //       success: false,
// //       error: error instanceof Error ? error.message : "Failed to fetch sports",
// //       data: [],
// //     };
// //   }
// // }




"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { inArray } from "drizzle-orm";

/**
 * Normalize sport name dynamically
 * 1. Lowercase
 * 2. Remove punctuation, extra spaces
 * 3. Collapse number variants ("3 vs 3" → "3v3")
 * 4. Use first 2 words as a grouping key
 */
function normalizeSport(sport: string) {
  let s = sport.toLowerCase().trim();

  // Replace common number patterns
  s = s.replace(/\b3\s*vs\s*3\b/g, "3v3");

  // Remove parentheses, extra dots, special chars except letters/numbers
  s = s.replace(/[().]/g, "").replace(/&/g, "and").replace(/\s+/g, " ");

  // Take first two words as key for grouping
  const words = s.split(" ");
  const key = words.slice(0, 2).join(" ");

  return { key, original: sport };
}

async function fetchSportsData() {
  const allowedGenders = ["Male", "Female", "Coed", "Not Specified"];
  const rows = await db
    .select({
      sport: schema.athletics.title,
      gender: schema.athletics.gender,
    })
    .from(schema.athletics)
    .where(inArray(schema.athletics.gender, allowedGenders));

  const data: Record<string, Map<string, string>> = {
    male: new Map(),
    female: new Map(),
    coed: new Map(),
    "not specified": new Map(),
  };

  for (const row of rows) {
    const g = row.gender.toLowerCase();
    if (!data[g]) continue;

    const { key, original } = normalizeSport(row.sport);

    // Use first occurrence as canonical name
    if (!data[g].has(key)) {
      data[g].set(key, original);
    }
  }

  // Convert maps to sorted arrays
  const result: Record<string, string[]> = {};
  for (const key of Object.keys(data)) {
    result[key] = Array.from(data[key].values()).sort((a, b) =>
      a.localeCompare(b)
    );
  }

  return result;
}

export async function getSportsByGender(gender?: string) {
  try {
    // Add gender validation
    const VALID_GENDERS = ["male", "female", "coed", "not specified"] as const;
    if (gender && !VALID_GENDERS.includes(gender.toLowerCase() as any)) {
      throw new Error(`Invalid gender parameter: ${gender}`);
    }
    const SPORTS_DATA = await fetchSportsData();
    let combined: string[] = [];

    if (gender === "male")
      {combined = [...SPORTS_DATA.male, ...SPORTS_DATA.coed, ...SPORTS_DATA["not specified"]];
        console.log("Sports for male", combined);
      }
    
    else if (gender === "female"){
      combined = [...SPORTS_DATA.female, ...SPORTS_DATA.coed, ...SPORTS_DATA["not specified"]];
      console.log("Sports for female", combined);
    }
    else if (gender === "not specified")
      {
        combined = [...SPORTS_DATA.coed, ...SPORTS_DATA["not specified"]];
        console.log("Sports for not specified", combined);
      }
    else {
      combined = [...SPORTS_DATA.coed, ...SPORTS_DATA["not specified"]];
      console.log("Sports for coed", combined);
    } 
    // Deduplicate again across groups (case-insensitive)
    const seen = new Map<string, string>();
    for (const sport of combined) seen.set(sport.toLowerCase(), sport);

    return { success: true, data: Array.from(seen.values()).sort() };
  } catch (error) {
    console.error("Error fetching sports:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch sports",
      data: [],
    };
  }
}
