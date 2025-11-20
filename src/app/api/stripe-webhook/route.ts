// webhook that responds with some data and invokes some function based on the event type and updates the db accordingly
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { env } from "@/env";
import { detectAffiliateReferral } from "@/lib/stripe-webhook-utils";

const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-02-24.acacia",
});

const webhookSecret = env.STRIPE_WEBHOOK_SECRET;

/**
 * Maps Stripe subscription status to our database allowed values.
 * Stripe has many statuses, but our DB only supports: "active" | "canceled" | "inactive"
 */
function mapStripeSubscriptionStatus(
  stripeStatus: Stripe.Subscription.Status
): "active" | "canceled" | "inactive" {
  // Direct matches
  if (stripeStatus === "active") return "active";
  if (stripeStatus === "canceled") return "canceled";

  // Trialing users should have active access
  if (stripeStatus === "trialing") return "active";

  // All other statuses (incomplete, incomplete_expired, past_due, unpaid, paused, etc.)
  // map to inactive
  return "inactive";
}

// Map stripe subscription status to our db allowed subscription status values
// stripe has many statuses but our db only allows active, inactive and canceled


export async function POST(req: NextRequest) {
  try {
    const body = await req.text();
    // signature is a proof that the request is coming from stripe and not from a malicious source
    const signature = req.headers.get("stripe-signature");

    if (!signature) {
      return NextResponse.json(
        { error: "Missing stripe-signature header" },
        { status: 400 }
      );
    }

    // Verify the webhook signature
    let event: Stripe.Event;
    try { 
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch (err) {
      console.error("Webhook signature verification failed:", err);
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    const eventType = event.type;
    const dataObject = event.data.object;

    // console.log("dataObject", dataObject);
    console.log("Event type", eventType,"event id", event.id);

    console.log(`Received Stripe webhook: ${eventType}`);

    // Handle different event types
    // these are requests by stripe to our server to update the db accordingly
    switch (eventType) {
      case "invoice.payment_succeeded": {
        // Recurring subscription payment succeeded
        const invoice = dataObject as Stripe.Invoice;
        const stripeCustomerId = invoice.customer as string;
        const customerEmail = invoice.customer_email;

        if (customerEmail) {
          const users = await db
            .select()
            .from(schema.user)
            .where(eq(schema.user.email, customerEmail));

          if (users.length > 0) {
            const user = users[0];
            await db
              .update(schema.user)
              .set({
                stripeSubscriptionStatus: "active",
                stripeCustomerId: stripeCustomerId,
                updatedAt: new Date().toISOString(),
              })
              .where(eq(schema.user.id, user.id));
          }
          // check if promotekit_referral is present in invoice metadata if yes update isAffiliate to true
          // This serves as a backup handler to ensure affiliate tracking is accurate for recurring payments
          const subscriptionId = invoice.subscription
            ? typeof invoice.subscription === 'string'
              ? invoice.subscription
              : invoice.subscription.id
            : undefined;
          
          const promotekitReferralFound = await detectAffiliateReferral(
            stripeCustomerId,
            stripe,
            invoice.metadata ?? undefined,
            subscriptionId
          );
          
          // Update isAffiliate flag if promotekit referral found
          if (promotekitReferralFound && stripeCustomerId) {
            try {
              await db
                .update(schema.user)
                .set({
                  isAffiliate: true,
                })
                .where(eq(schema.user.stripeCustomerId, stripeCustomerId));
              console.log("Updated user isAffiliate to true (via invoice.payment_succeeded)");
            } catch (e) {
              console.error("Failed to update isAffiliate:", e);
            }
          }
        }
        break;
      }

      case "customer.subscription.deleted": {
        // Subscription canceled
        const subscription = dataObject as Stripe.Subscription;
        const stripeCustomerId = subscription.customer as string;

        const users = await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.stripeCustomerId, stripeCustomerId));

        if (users.length > 0) {
          const user = users[0];
          await db
            .update(schema.user)
            .set({
              stripeSubscriptionStatus: "canceled",
              updatedAt: new Date().toISOString(),
            })
            .where(eq(schema.user.id, user.id));
        }
        break;
      }

      case "checkout.session.completed": {
        // Handle both subscription and one-time payments
        const session = dataObject as Stripe.Checkout.Session;
        const customerEmail = session.customer_email;
        const stripeCustomerId = session.customer as string;
        const paymentStatus = session.payment_status;
        const amountTotal = (session.amount_total || 0) / 100; // Convert from cents to dollars

        if (paymentStatus === "paid" && customerEmail) {
          const users = await db
            .select()
            .from(schema.user)
            .where(eq(schema.user.email, customerEmail));

          if (users.length > 0) {
            const user = users[0];
            const updateData: Partial<typeof schema.user.$inferInsert> = {
              stripeCustomerId: stripeCustomerId,
              updatedAt: new Date().toISOString(),
            };

            // Check if it's a subscription or one-time payment
            if (session.mode === "subscription") {
              // Handle subscription
              updateData.stripeSubscriptionId = session.subscription as string;
              updateData.stripeSubscriptionStatus = "active";

              // Get subscription details for period end
              if (session.subscription) {
                const subscription = await stripe.subscriptions.retrieve(
                  session.subscription as string
                );
                updateData.currentPeriodEnd = new Date(
                  subscription.current_period_end * 1000
                ).toISOString();
              }
            } else if (session.mode === "payment") {
              // Handle one-time payment
              const purchaseData = {
                session_id: session.id,
                amount: amountTotal,
                currency: session.currency || "usd",
                timestamp: session.created,
                payment_intent: session.payment_intent,
              };

              // Update one-time purchases
              let existingPurchases: any[] = [];
              if (user.oneTimePurchases) {
                try {
                  existingPurchases = JSON.parse(user.oneTimePurchases);
                } catch (e) {
                  console.error("Error parsing existing purchases:", e);
                }
              }
              existingPurchases.push(purchaseData);
              updateData.oneTimePurchases = JSON.stringify(existingPurchases);

              // Update total spent
              updateData.totalSpent = (user.totalSpent || 0) + amountTotal;

              // Set subscription status to active for one-time purchases (bundle)
              updateData.stripeSubscriptionStatus = "active";
            }

            await db
              .update(schema.user)
              .set(updateData)
              .where(eq(schema.user.id, user.id));

            console.log(
              `Updated user ${user.email} - checkout completed (${session.mode})`
            );
            // checkout.session.completed used to set isAffiliate to true :if promotekit_referral is present in metadata 
            // cause it is fired first when checkout is completed 
            //  has direct access to checkout session metadata
            // works for both subscriptions and one time payments
            const promotekitReferralFound = await detectAffiliateReferral(
              stripeCustomerId,
              stripe,
              session.metadata
            );
            
            if (promotekitReferralFound) {
              try {
                await db.update(schema.user)
                  .set({ isAffiliate: true })
                  .where(eq(schema.user.stripeCustomerId, stripeCustomerId));
                console.log("Updated user isAffiliate to true");
              } catch(e) {
                console.error("Failed to update isAffiliate:", e);
              }
            }
          }

        }
        break;
      }

      case "payment_intent.succeeded": {
        // Backup handler for one-time payments
        const paymentIntent = dataObject as Stripe.PaymentIntent;
        const customerEmail = paymentIntent.receipt_email;
        const stripeCustomerId = paymentIntent.customer as string;
        console.log("customerEmail", customerEmail);
        console.log("Payment intent triggered")
        console.log("Payment intent succeeded metadata", paymentIntent.metadata);

        if (customerEmail || stripeCustomerId) {
          let users;
          if (customerEmail) {
            users = await db
              .select()
              .from(schema.user)
              .where(eq(schema.user.email, customerEmail));
          } else {
            users = await db
              .select()
              .from(schema.user)
              .where(eq(schema.user.stripeCustomerId, stripeCustomerId));
          }

          if (users && users.length > 0) {
            const user = users[0];
            await db
              .update(schema.user)
              .set({
                stripeCustomerId: stripeCustomerId,
                stripeSubscriptionStatus: "active",
                updatedAt: new Date().toISOString(),
              })
              .where(eq(schema.user.id, user.id));
          }
          // check if promotekit_referral is present in payment intent metadata if yes update isAffiliate to true
          // This serves as a backup handler to ensure affiliate tracking is accurate
          const checkoutSessionId = paymentIntent.metadata?.checkout_session_id;
          
          const promotekitReferralFound = await detectAffiliateReferral(
            stripeCustomerId,
            stripe,
            paymentIntent.metadata,
            undefined,
            checkoutSessionId
          );
          
          // Update isAffiliate flag if promotekit referral found
          if (promotekitReferralFound && stripeCustomerId) {
            try {
              await db
                .update(schema.user)
                .set({
                  isAffiliate: true,
                })
                .where(eq(schema.user.stripeCustomerId, stripeCustomerId));
              console.log("Updated user isAffiliate to true (via payment_intent.succeeded)");
            } catch (e) {
              console.error("Failed to update isAffiliate:", e);
            }
          }
        }
        break;
      }

      case "customer.subscription.updated": {
        // Handle subscription updates (e.g., plan changes, renewals)
        const subscription = dataObject as Stripe.Subscription;
        const stripeCustomerId = subscription.customer as string;

        const users = await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.stripeCustomerId, stripeCustomerId));

        if (users.length > 0) {
          const user = users[0];
          await db
            .update(schema.user)
            .set({
              stripeSubscriptionId: subscription.id,
              stripeSubscriptionStatus: mapStripeSubscriptionStatus(subscription.status),
              currentPeriodEnd: new Date(
                subscription.current_period_end * 1000
              ).toISOString(),
              updatedAt: new Date().toISOString(),
            })
            .where(eq(schema.user.id, user.id));

          console.log(`Updated user ${user.email} - subscription updated`);
        }
        break;
      }

      default:
        console.log(`Unhandled event type: ${eventType}`);
        console.log("Unhandled event id", event.id);
        console.log("Unhandled event dataObject");
    }
    // returns success response to stripe if even is handled successfully in turn it send data to the server and db is updated acc
    // this is response by us 
    // always respond with 200 status if signature is valid irrespective of event handling success or failure
    return NextResponse.json({ status: "success" });
  } catch (error) {
    console.error("Webhook error:", error);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 }
    );
  }
}


