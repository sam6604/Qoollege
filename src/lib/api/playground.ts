import type {
  PlaygroundRequest,
  PlaygroundResponse
} from "@/types/playground";

class PlaygroundApiError extends Error {
  constructor(message: string, public status?: number, public details?: any) {
    super(message);
    this.name = "PlaygroundApiError";
  }
}

// Server-side function removed - using Next.js API route instead

/**
 * Client-side playground analyze function (for use in components)
 */
export async function clientPlaygroundAnalyze(request: PlaygroundRequest): Promise<PlaygroundResponse> {
  try {
    // Call the Next.js API route instead of the backend directly
    const response = await fetch('/api/playground/analyze', {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    });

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

      throw new PlaygroundApiError(
        errorMessage,
        response.status,
        errorDetails
      );
    }

    const result = await response.json();

    // Check if the response has the data wrapper (from Next.js API route)
    const data: PlaygroundResponse = result.data || result;

    // Validate the response structure
    if (!data.request_id || !data.summary || !Array.isArray(data.universities)) {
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