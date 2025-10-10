// import { auth } from "@/old-next-auth";
// import { NextRequest, NextResponse } from "next/server";

// const API_BASE_URL = process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:8000";

// export async function PUT(
//   request: NextRequest,
//   { params }: { params: Promise<{ id: string }> }
// ) {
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
//     const { id } = await params;

//     // Update PIQ
//     const response = await fetch(`${API_BASE_URL}/api/admin/piqs/${id}`, {
//       method: "PUT",
//       headers: {
//         Authorization: `Bearer ${(session as any).accessToken}`,
//         "Content-Type": "application/json",
//       },
//       body: JSON.stringify({
//         question: body.question,
//         word_limit: body.word_limit,
//         is_active: body.is_active,
//         extra_data: body.extra_data || {},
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
//     console.error("Error updating PIQ:", error);
//     return NextResponse.json(
//       { error: "Failed to update PIQ" },
//       { status: 500 }
//     );
//   }
// }

// export async function DELETE(
//   request: NextRequest,
//   { params }: { params: Promise<{ id: string }> }
// ) {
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

//     const { id } = await params;

//     // Delete PIQ (will cascade delete related data due to our model changes)
//     const response = await fetch(`${API_BASE_URL}/essay-genie/piq/${id}`, {
//       method: "DELETE",
//       headers: {
//         Authorization: `Bearer ${(session as any).accessToken}`,
//         "Content-Type": "application/json",
//       },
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
//     console.error("Error deleting PIQ:", error);
//     return NextResponse.json(
//       { error: "Failed to delete PIQ" },
//       { status: 500 }
//     );
//   }
// }
