import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { tryCatch } from "@/lib/try-catch";
import { like, eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";

/**
 * API Route: Link Counselor to Students
 * 
 * This endpoint creates counselor-student linkages based on email domain filtering.
 * It extracts all users matching a specific email pattern and links them to a counselor.
 * Uses linked_account_access table with linkage_type = "COUNSELOR".
 * 
 * Supports both GET and POST methods:
 * - GET: /api/scripts/counselling-linking?userId=xxx&emailPattern=%hcps.net%
 * - POST: /api/scripts/counselling-linking with JSON body { userId, emailPattern }
 */

async function handleLinking(req: NextRequest) {
  try {
    // Parse request - support both query params and JSON body
    let userId: string | undefined;
    let emailPattern: string | undefined;

    // Try to get from query parameters first
    const { searchParams } = new URL(req.url);
    userId = searchParams.get("userId") || undefined;
    emailPattern = searchParams.get("emailPattern") || undefined;

    // If not in query params, try JSON body
    if (!userId) {
      try {
        const body = await req.json();
        userId = body.userId;
        emailPattern = body.emailPattern;
      } catch (jsonError) {
        // Body might be empty, which is fine if we got query params
      }
    }
    
    // Validate required fields
    if (!userId || typeof userId !== "string") {
      return NextResponse.json(
        { error: "userId is required and must be a string (provide via query param or JSON body)" },
        { status: 400 }
      );
    }

    // Default email pattern if not provided
    const pattern = emailPattern || "%hcps.net%";

    // Verify the counselor exists
    const { data: counselor, error: counselorError } = await tryCatch(
      db.query.user.findFirst({
        where: eq(schema.user.id, userId),
      })
    );

    if (counselorError) {
      console.error("Error fetching counselor:", counselorError);
      return NextResponse.json(
        { error: "Failed to verify counselor" },
        { status: 500 }
      );
    }

    if (!counselor) {
      return NextResponse.json(
        { error: "Counselor not found" },
        { status: 404 }
      );
    }

    // Extract all users with emails matching the pattern
    const { data: students, error: studentsError } = await tryCatch(
      db
        .select({
          id: schema.user.id,
          email: schema.user.email,
          name: schema.user.name,
        })
        .from(schema.user)
        .where(like(schema.user.email, pattern))
    );

    if (studentsError) {
      console.error("Error fetching students:", studentsError);
      return NextResponse.json(
        { error: "Failed to fetch students" },
        { status: 500 }
      );
    }

    if (!students || students.length === 0) {
      return NextResponse.json(
        { 
          message: "No students found matching the email pattern",
          pattern,
          studentsLinked: 0
        },
        { status: 200 }
      );
    }

    // Filter out the counselor from the students list if they match the pattern
    const filteredStudents = students.filter(student => student.id !== userId);

    if (filteredStudents.length === 0) {
      return NextResponse.json(
        { 
          message: "No eligible students found (counselor excluded)",
          pattern,
          studentsLinked: 0
        },
        { status: 200 }
      );
    }

    // Get existing COUNSELOR linkages to avoid duplicates
    const { data: existingLinkages, error: existingError } = await tryCatch(
      db
        .select()
        .from(schema.linkedAccountAccess)
        .where(
          and(
            eq(schema.linkedAccountAccess.linkedUserId, userId),
            eq(schema.linkedAccountAccess.linkageType, "COUNSELOR")
          )
        )
    );

    if (existingError) {
      console.error("Error fetching existing linkages:", existingError);
      return NextResponse.json(
        { error: "Failed to check existing linkages" },
        { status: 500 }
      );
    }

    const existingStudentIds = new Set(
      (existingLinkages || []).map(link => link.studentUserId)
    );

    // Prepare linkages for students that aren't already linked
    const newLinkages = filteredStudents
      .filter(student => !existingStudentIds.has(student.id))
      .map(student => ({
        id: randomUUID(),
        linkedUserId: userId,
        studentUserId: student.id,
        linkageType: "COUNSELOR" as const,
      }));

    if (newLinkages.length === 0) {
      return NextResponse.json(
        {
          message: "All eligible students are already linked to this counselor",
          pattern,
          totalStudentsFound: filteredStudents.length,
          alreadyLinked: filteredStudents.length,
          newlyLinked: 0,
        },
        { status: 200 }
      );
    }

    // Insert the new linkages in bulk
    const { data: insertedLinkages, error: insertError } = await tryCatch(
      db
        .insert(schema.linkedAccountAccess)
        .values(newLinkages)
        .returning()
    );

    if (insertError) {
      console.error("Error creating linkages:", insertError);
      return NextResponse.json(
        { error: "Failed to create counselor-student linkages" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Counselor-student linkages created successfully",
        data: {
          counselorId: userId,
          counselorEmail: counselor.email,
          pattern,
          totalStudentsFound: filteredStudents.length,
          alreadyLinked: existingStudentIds.size,
          newlyLinked: newLinkages.length,
          students: filteredStudents.map(s => ({
            id: s.id,
            email: s.email,
            name: s.name,
          })),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Unexpected error in counselling-linking:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Export both GET and POST handlers
export async function GET(req: NextRequest) {
  return handleLinking(req);
}

export async function POST(req: NextRequest) {
  return handleLinking(req);
}
