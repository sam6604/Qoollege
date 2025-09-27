import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import type { PlaygroundRequest, PlaygroundResponse } from "@/types/playground";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:8000";

export async function POST(request: NextRequest) {
  try {
    // Authenticate the request
    const session = await auth();

    if (!session?.backendToken) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Parse the request body
    let playgroundRequest: PlaygroundRequest;
    try {
      playgroundRequest = await request.json();
    } catch (error) {
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      );
    }

    // Validate required fields
    if (!playgroundRequest.academic_profile ||
        !playgroundRequest.preferences ||
        !playgroundRequest.dataset_filter) {
      return NextResponse.json(
        { error: "Missing required fields: academic_profile, preferences, or dataset_filter" },
        { status: 400 }
      );
    }

    if (!playgroundRequest.dataset_filter.type ||
        !playgroundRequest.dataset_filter.value) {
      return NextResponse.json(
        { error: "Dataset filter requires both type and value" },
        { status: 400 }
      );
    }

    // Call the backend API
    const backendResponse = await fetch(`${API_BASE_URL}/api/v1/recommendations/playground/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.backendToken}`,
      },
      body: JSON.stringify(playgroundRequest),
    });

    if (!backendResponse.ok) {
      let errorMessage = "Backend API request failed";

      try {
        const errorData = await backendResponse.json();
        if (errorData.detail) {
          errorMessage = errorData.detail;
        }
      } catch {
        errorMessage = backendResponse.statusText || `HTTP ${backendResponse.status}`;
      }

      // Pass through the error status from the backend
      return NextResponse.json(
        { error: errorMessage },
        { status: backendResponse.status || 500 }
      );
    }

    // Parse and validate the response
    let playgroundResponse: PlaygroundResponse;
    try {
      playgroundResponse = await backendResponse.json();
    } catch (error) {
      return NextResponse.json(
        { error: "Invalid response format from backend" },
        { status: 502 }
      );
    }

    // Basic validation of the response structure
    if (!playgroundResponse.request_id ||
        !playgroundResponse.summary ||
        !Array.isArray(playgroundResponse.universities)) {
      return NextResponse.json(
        { error: "Invalid response structure from backend" },
        { status: 502 }
      );
    }

    // Return the successful response
    return NextResponse.json({
      data: playgroundResponse
    });

  } catch (error) {
    console.error("Playground API error:", error);

    // Handle different types of errors
    if (error instanceof Error) {
      return NextResponse.json(
        { error: `Server error: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "An unexpected server error occurred" },
      { status: 500 }
    );
  }
}