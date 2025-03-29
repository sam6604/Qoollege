"use server";

import { stripe } from "@/lib/stripe";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

/**
 * Creates a Stripe customer portal session and redirects the user to it
 */
export async function createCustomerPortalSession() {
  try {
    // Get the current session
    const session = await auth();

    if (!session?.user?.scid) {
      throw new Error("No customer ID found in session");
    }

    // Create a portal session
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: session.user.scid,
      return_url: `${
        process.env.NEXT_PUBLIC_MARKETING_URL || process.env.NEXT_PUBLIC_API_URL
      }/dashboard`,
    });

    // Redirect to the portal URL
    redirect(portalSession.url);
  } catch (error) {
    console.error("Error creating customer portal session:", error);
    throw error;
  }
}
