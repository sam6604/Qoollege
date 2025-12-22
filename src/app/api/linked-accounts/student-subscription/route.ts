import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { headers } from "next/headers";

export async function GET(request: NextRequest) {
  try {
    const headersList = await headers();
    const session = await auth.api.getSession({
      headers: headersList,
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const studentId = searchParams.get("studentId");

    if (!studentId) {
      return NextResponse.json(
        { error: "Student ID is required" },
        { status: 400 }
      );
    }

    // Verify the current user has access to this student's data
    const access = await db.query.linkedAccountAccess.findFirst({
      where: and(
        eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
        eq(schema.linkedAccountAccess.studentUserId, studentId)
      ),
    });

    if (!access) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Get the student's subscription status
    const student = await db.query.user.findFirst({
      where: eq(schema.user.id, studentId),
      columns: {
        stripeSubscriptionStatus: true,
        stripeCustomerId: true,
      },
    });
    console.log(access);
    console.log("linkageType", access?.linkageType);
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    return NextResponse.json({
      subscriptionActive: student.stripeSubscriptionStatus === "active",
      scid: student.stripeCustomerId || undefined,
      linkageType: access?.linkageType || undefined,
    });
  } catch (error) {
    console.error("Error fetching student subscription:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
