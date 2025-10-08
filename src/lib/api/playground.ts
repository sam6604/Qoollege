import { getSession } from "next-auth/react";
import type { PlaygroundRequest, PlaygroundResponse } from "@/types/playground";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:8000";

class PlaygroundApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public details?: any
  ) {
    super(message);
    this.name = "PlaygroundApiError";
  }
}

// Server-side function removed - using Next.js API route instead

/**
 * Client-side playground analyze function (for use in components)
 */
export async function clientPlaygroundAnalyze(
  request: PlaygroundRequest
): Promise<PlaygroundResponse> {
  try {
    // Get the session for authentication
    const session = await getSession();

    if (!session?.backendToken) {
      throw new PlaygroundApiError("Authentication required", 401);
    }

    const response = await fetch(
      `${API_BASE_URL}/api/v1/recommendations/playground/analyze`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.backendToken}`,
        },
        body: JSON.stringify(request),
      }
    );

    if (!response.ok) {
      let errorMessage = "Analysis failed";
      let errorDetails = null;

      try {
        const errorData = await response.json();
        if (errorData.detail) {
          errorMessage = errorData.detail;
          errorDetails = errorData;
        }
      } catch {
        // If error response is not JSON, use status text
        errorMessage = response.statusText || `HTTP ${response.status}`;
      }

      throw new PlaygroundApiError(errorMessage, response.status, errorDetails);
    }

    const data: PlaygroundResponse = await response.json();

    // Validate the response structure
    if (
      !data.request_id ||
      !data.summary ||
      !Array.isArray(data.universities)
    ) {
      throw new PlaygroundApiError("Invalid response format from server");
    }

    return data;
  } catch (error) {
    if (error instanceof PlaygroundApiError) {
      throw error;
    }

    if (error instanceof Error) {
      throw new PlaygroundApiError(`Request failed: ${error.message}`);
    }

    throw new PlaygroundApiError("An unexpected error occurred");
  }
}

// Export the client function for use in components (calls Next.js API route)
export { clientPlaygroundAnalyze as playgroundAnalyze };
