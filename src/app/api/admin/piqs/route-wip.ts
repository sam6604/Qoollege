// import { auth } from "@/old-next-auth";
// import { NextRequest, NextResponse } from "next/server";

// const API_BASE_URL = process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:8000";

// export async function POST(request: NextRequest) {
//   try {
//     const session = await auth();

//     if (!session?.user?.email) {
//       return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//     }

//     if (
//       !session.user.roles.includes("STAFF") &&
//       !session.user.roles.includes("SUPERUSER")
//     ) {
//       return NextResponse.json(
//         { error: "Insufficient permissions" },
//         { status: 403 }
//       );
//     }

//     const body = await request.json();

//     // Create standalone PIQ (without university_id and program_id)
//     const response = await fetch(`${API_BASE_URL}/api/admin/piqs`, {
//       method: "POST",
//       headers: {
//         Authorization: `Bearer ${(session as any).accessToken}`,
//         "Content-Type": "application/json",
//       },
//       body: JSON.stringify({
//         question: body.question,
//         word_limit: body.word_limit,
//         is_active: body.is_active,
//         extra_data: body.extra_data || {},
//         // Explicitly set university_id and program_id to null for standalone PIQs
//         university_id: null,
//         program_id: null,
//       }),
//     });

//     if (!response.ok) {
//       const errorData = await response.json().catch(() => ({}));
//       throw new Error(
//         errorData.detail || `API request failed: ${response.status}`
//       );
//     }

//     const data = await response.json();
//     return NextResponse.json(data);
//   } catch (error) {
//     console.error("Error creating PIQ:", error);
//     return NextResponse.json(
//       { error: "Failed to create PIQ" },
//       { status: 500 }
//     );
//   }
// }
