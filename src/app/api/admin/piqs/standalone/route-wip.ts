// import { auth } from "@/old-next-auth";
// import { NextRequest, NextResponse } from "next/server";

// const API_BASE_URL = process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:8000";

// export async function GET(request: NextRequest) {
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

//     // Fetch standalone PIQs (where university_id and program_id are null)
//     const response = await fetch(`${API_BASE_URL}/api/admin/piqs/standalone`, {
//       method: "GET",
//       headers: {
//         Authorization: `Bearer ${(session as any).accessToken}`,
//         "Content-Type": "application/json",
//       },
//     });

//     if (!response.ok) {
//       throw new Error(`API request failed: ${response.status}`);
//     }

//     const data = await response.json();
//     return NextResponse.json(data);
//   } catch (error) {
//     console.error("Error fetching standalone PIQs:", error);
//     return NextResponse.json(
//       { error: "Failed to fetch standalone PIQs" },
//       { status: 500 }
//     );
//   }
// }
