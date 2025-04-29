import { tryCatch } from "@/lib/try-catch";
import type { University, UniversityResponse } from "@/types/admin-universtiy";
import { fetchWithAuth } from "@/lib/api";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export const universityService = {
  // Get university by ID
  async getUniversity(universityId: string): Promise<UniversityResponse> {
    const { data, error } = await tryCatch(
      fetchWithAuth(`${API_BASE_URL}/api/v1/university/${universityId}`, {
        method: "GET",
      })
    );
    const parsed: UniversityResponse = data ? await data.json() : null;

    if (error || !data || !parsed) {
      console.error("Error fetching university:", error);
      throw new Error("Failed to fetch university data");
    }

    return parsed;
  },

  // Update university
  async updateUniversity(
    universityId: string,
    universityData: University
  ): Promise<UniversityResponse> {
    console.log("@@@@@");
    console.log(universityData);
    const { data, error } = await tryCatch(
      fetchWithAuth(`${API_BASE_URL}/api/v1/university/${universityId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(universityData),
      })
    );
    const parsed: UniversityResponse = data ? await data.json() : null;

    if (error || !data.ok || !parsed) {
      console.error("Error updating university:", error);
      throw new Error("Failed to update university data");
    }

    return parsed;
  },
};
