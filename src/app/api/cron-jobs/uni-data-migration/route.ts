import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  // 1. Verify Vercel Cron
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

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
      const body = await res.text();

      // Log detailed error internally only
      console.error("Migration API failed", {
        status: res.status,
        body,
      });

      return NextResponse.json(
        { error: "Migration failed" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "University migration triggered via cron",
    });
  } catch (err) {
    // Internal logging only
    console.error("Migration cron execution error", err);

    return NextResponse.json(
      { error: "Migration failed" },
      { status: 500 }
    );
  }
}
