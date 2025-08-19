import { tryCatch } from "@/lib/try-catch";
import { fetchWithAuth } from "@/lib/api";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export interface Interest {
  id: string;
  name: string;
}

export const interestsService = {
  async getAll(): Promise<Interest[]> {
    const { data, error } = await tryCatch(
      fetchWithAuth(`${API_BASE_URL}/api/v1/interests/`, {
        method: "GET",
      })
    );
    const parsed: Interest[] = data ? await data.json() : [];

    if (error || !data) {
      console.error("Error fetching interests:", error);
      throw new Error("Failed to fetch interests");
    }

    return parsed;
  },

  async create(name: string): Promise<Interest> {
    const { data, error } = await tryCatch(
      fetchWithAuth(`${API_BASE_URL}/api/v1/interests/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: `name=${encodeURIComponent(name)}`,
      })
    );
    const parsed: Interest = data ? await data.json() : null;

    if (error || !data || !parsed) {
      console.error("Error creating interest:", error);
      throw new Error("Failed to create interest");
    }

    return parsed;
  },

  async update(id: string, name: string): Promise<Interest> {
    const { data, error } = await tryCatch(
      fetchWithAuth(`${API_BASE_URL}/api/v1/interests/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: `name=${encodeURIComponent(name)}`,
      })
    );
    const parsed: Interest = data ? await data.json() : null;

    if (error || !data || !parsed) {
      console.error("Error updating interest:", error);
      throw new Error("Failed to update interest");
    }

    return parsed;
  },

  async delete(id: string): Promise<void> {
    const { data, error } = await tryCatch(
      fetchWithAuth(`${API_BASE_URL}/api/v1/interests/${id}`, {
        method: "DELETE",
      })
    );

    if (error || !data) {
      console.error("Error deleting interest:", error);
      throw new Error("Failed to delete interest");
    }
  },
};