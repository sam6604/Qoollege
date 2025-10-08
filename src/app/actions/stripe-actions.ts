"use server";

import { stripe } from "@/lib/stripe";
import { authClient } from "@/lib/auth-client";
import { redirect } from "next/navigation";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { db } from "@/db/db";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";

/**
 * Creates a Stripe customer portal session and redirects the user to it
 */
export async function createCustomerPortalSession() {
  try {
    // Get the current session

    const user = await getUserServer(await headers());

    if (!user?.stripeCustomerId) {
      throw new Error("No customer ID found in session");
    }

    // Create a portal session
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: process.env.NEXT_PUBLIC_PORTAL_URL,
    });

    // Redirect to the portal URL
    redirect(portalSession.url);
  } catch (error) {
    console.error("Error creating customer portal session:", error);
    throw error;
  }
}
