import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  // Verify Vercel Cron
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    // Call migration API
    const res = await fetch(
      `${baseUrl}/api/migrate-uni-to-dev?batchSize=500`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${process.env.CRON_SECRET}`,
        },
      }
    );

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Migration failed: ${text}`);
    }

    const result = await res.json();

    return NextResponse.json({
      success: true,
      message: "University migration triggered via cron",
      result,
    });
  } catch (err) {
    console.error("Migration error:", err);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Migration failed",
      }),
      { status: 500 }
    );

  }
}
