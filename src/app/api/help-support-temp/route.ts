import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

export async function POST(request: NextRequest) {
  try {
    // Get the current session token
    const token = await getToken({ req: request });

    if (!token?.email) {
      return NextResponse.json(
        { error: "Unauthorized - No valid session found" },
        { status: 401 }
      );
    }

    // Parse the request body
    const body = await request.json();
    const { type, subject, description } = body;

    if (!type || !subject || !description) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Prepare user information
    const userInfo = {
      name: `${token.firstName || "Unknown"} ${token.lastName || "User"}`.trim(),
      email: token.email,
    };

    // Map request types to readable labels
    const typeLabels: Record<string, string> = {
      bug: "🐛 Bug Report",
      feature: "✨ Feature Request",
      support: "🆘 General Support",
      feedback: "💬 Feedback",
      account: "👤 Account Issue",
      billing: "💳 Billing Question",
      other: "❓ Other",
    };

    const requestTypeLabel = typeLabels[type] || type;

    // For now, just log the support request (replace this with actual email sending)
    console.log("=== NEW SUPPORT REQUEST ===");
    console.log(`Type: ${requestTypeLabel}`);
    console.log(`Subject: ${subject}`);
    console.log(`Submitted by: ${userInfo.name} (${userInfo.email})`);
    console.log(`Date: ${new Date().toLocaleString()}`);
    console.log(`Description:\n${description}`);
    console.log("==========================");

    // In a real implementation, you would send an email here
    // For testing purposes, we'll just return success

    return NextResponse.json(
      {
        success: true,
        message: "Support request submitted successfully (logged to console)",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error processing support request:", error);

    return NextResponse.json(
      {
        error: "Failed to submit support request",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
