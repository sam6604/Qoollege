import { type NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { getToken } from "next-auth/jwt";

export async function POST(request: NextRequest) {
  try {
    // Get the current session token
    const token = await getToken({ req: request });

    if (!token?.scid) {
      return NextResponse.redirect(
        new URL("/dashboard?error=no-subscription", request.url)
      );
    }

    // Create a portal session
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: token.scid as string,
      return_url: `${
        process.env.NEXT_PUBLIC_MARKETING_URL ||
        process.env.NEXT_PUBLIC_PORTAL_URL
      }/dashboard`,
    });

    // Redirect to the portal URL
    return NextResponse.redirect(portalSession.url);
  } catch (error) {
    console.error("Error creating customer portal session:", error);
    return NextResponse.redirect(
      new URL("/dashboard?error=billing-portal-error", request.url)
    );
  }
}
