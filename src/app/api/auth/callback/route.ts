import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { handlePostSignup } from "@/lib/actions/post-signup";

/**
 * OAuth callback handler
 * Handles post-signup actions for OAuth (Google) signups
 */
export async function GET(request: NextRequest) {
  try {
    const headersList = await headers();
    const session = await auth.api.getSession({
      headers: headersList,
    });

    // If we have a session, check if this is a new user that needs post-signup processing
    if (session?.user) {
      const { user } = session;

      // Check if user has any roles assigned
      const { db } = await import("@/db/db");
      const { userRoles } = await import("@/db/schema");
      const { eq } = await import("drizzle-orm");

      const existingRole = await db.query.userRoles.findFirst({
        where: eq(userRoles.userId, user.id),
      });

      // If no role exists, this is likely a new OAuth signup
      const isNewUser = !existingRole;
      if (isNewUser) {
        await handlePostSignup({
          userId: user.id,
          email: user.email,
          firstName: (user as any).firstName,
          name: user.name || undefined,
        });
      }

      // Redirect to home page with isNewUser flag if it's a new user
      const redirectUrl = new URL("/", request.url);
      if (isNewUser) {
        redirectUrl.searchParams.set("isNewUser", "true");
      }
      return NextResponse.redirect(redirectUrl);
    }

    // Redirect to home page if no session
    return NextResponse.redirect(new URL("/", request.url));
  } catch (error) {
    console.error("Error in OAuth callback:", error);
    // Still redirect to home even if there's an error
    return NextResponse.redirect(new URL("/", request.url));
  }
}
