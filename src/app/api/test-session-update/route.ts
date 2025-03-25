import { type NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

export async function GET(request: NextRequest) {
  try {
    // Get the current session token
    const token = await getToken({ req: request });

    // Return the token data
    return NextResponse.json({
      success: true,
      token: token,
      message: "Current session token retrieved successfully",
    });
  } catch (error) {
    console.error("Error retrieving session token:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
