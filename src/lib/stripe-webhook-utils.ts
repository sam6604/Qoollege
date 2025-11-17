import Stripe from "stripe";

/**
 * Detects if a promotekit_referral is present in any of the available metadata sources.
 * Checks metadata sources in priority order:
 * 1. Direct metadata (from invoice/payment intent/session)
 * 2. Subscription metadata (if subscriptionId provided)
 * 3. Checkout session metadata (via checkoutSessionId or by listing customer sessions)
 *
 * @param stripeCustomerId - The Stripe customer ID
 * @param stripe - Stripe instance for API calls
 * @param directMetadata - Optional metadata from invoice/payment intent/session
 * @param subscriptionId - Optional subscription ID to check subscription metadata
 * @param checkoutSessionId - Optional checkout session ID to check session metadata
 * @returns Promise<boolean> indicating if promotekit_referral was found
 */
export async function detectAffiliateReferral(
  stripeCustomerId: string,
  stripe: Stripe,
  directMetadata?: Stripe.Metadata | null,
  subscriptionId?: string,
  checkoutSessionId?: string
): Promise<boolean> {
  // Priority 1: Check direct metadata (invoice/payment intent/session)
  if (directMetadata?.promotekit_referral) {
    console.log("MetaData from direct source", directMetadata);
    return true;
  }

  // Priority 2: Check subscription metadata (if subscriptionId provided)
  if (subscriptionId) {
    try {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      if (subscription.metadata?.promotekit_referral) {
        console.log("MetaData from subscription", subscription.metadata);
        return true;
      }
    } catch (e) {
      console.error("Failed to retrieve subscription:", e);
    }
  }

  // Priority 3: Check checkout session metadata
  if (stripeCustomerId) {
    try {
      // If checkoutSessionId is provided, retrieve that specific session
      if (checkoutSessionId) {
        const session = await stripe.checkout.sessions.retrieve(checkoutSessionId);
        if (session.metadata?.promotekit_referral) {
          console.log("MetaData from checkout session (via provided ID)", session.metadata);
          return true;
        }
      }

      // Otherwise, list checkout sessions for this customer
      const sessionsLimit = subscriptionId ? 10 : 1; // Use 10 for invoice handler, 1 for payment intent handler
      const sessions = await stripe.checkout.sessions.list({
        customer: stripeCustomerId,
        limit: sessionsLimit,
      });

      if (sessions.data.length > 0) {
        // If we have a subscriptionId, try to find the session that created this subscription
        if (subscriptionId) {
          const matchingSession = sessions.data.find(
            (session) => session.subscription === subscriptionId
          );

          if (matchingSession?.metadata?.promotekit_referral) {
            console.log("MetaData from checkout session (found via subscription)", matchingSession.metadata);
            return true;
          }
        }

        // Fallback: check the most recent session
        const mostRecentSession = sessions.data[0];
        if (mostRecentSession.metadata?.promotekit_referral) {
          console.log("MetaData from checkout session (most recent)", mostRecentSession.metadata);
          return true;
        }
      }
    } catch (e) {
      console.error("Failed to retrieve checkout session:", e);
    }
  }

  return false;
}


