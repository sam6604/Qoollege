"use server";

// Sports data organized by gender
const SPORTS_DATA = {
  male: [
    "Baseball",
    "Basketball",
    "Bowling",
    "Cross Country",
    "Fencing",
    "Football",
    "Golf",
    "Gymnastics",
    "Ice Hockey",
    "Lacrosse",
    "Rifle",
    "Skiing",
    "Soccer",
    "Swimming & Diving",
    "Tennis",
    "Track and Field",
    "Volleyball",
    "Water Polo",
    "Wrestling",
  ],
  female: [
    "Acrobatics & Tumbling",
    "Basketball",
    "Beach Volleyball",
    "Bowling",
    "Cross Country",
    "Equestrian",
    "Fencing",
    "Field Hockey",
    "Flag Football",
    "Golf",
    "Gymnastics",
    "Ice Hockey",
    "Lacrosse",
    "Rowing",
    "Rugby",
    "Soccer",
    "Softball",
    "STUNT",
    "Swimming & Diving",
    "Tennis",
    "Track and Field",
    "Triathlon",
    "Volleyball",
    "Water Polo",
    "Wrestling",
  ],
};

/**
 * Get sports list filtered by gender
 * @param gender - User's gender ("male" or "female"). If not provided or invalid, returns all sports
 * @returns Success response with sports array
 */
export async function getSportsByGender(gender?: string) {
  try {
    // Normalize gender to lowercase
    const normalizedGender = gender?.toLowerCase();

    // If gender is provided and valid, return filtered sports
    if (normalizedGender === "male") {
      return { success: true, data: SPORTS_DATA.male };
    }

    if (normalizedGender === "female") {
      return { success: true, data: SPORTS_DATA.female };
    }

    // Default: return all sports (union of both lists, deduplicated and sorted)
    const allSports = Array.from(
      new Set([...SPORTS_DATA.male, ...SPORTS_DATA.female])
    ).sort();

    return { success: true, data: allSports };
  } catch (error) {
    console.error("Error fetching sports:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch sports",
      data: [],
    };
  }
}
