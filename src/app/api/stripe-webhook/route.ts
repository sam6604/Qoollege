// webhook that responds with some data and invokes some function based on the event type and updates the db accordingly
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { env } from "@/env";
import { detectAffiliateReferral } from "@/lib/stripe-webhook-utils";
import { getLinkageBetweenUsers } from "@/lib/actions/user/get-user-linkage";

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

/**
 * Validates authorization for paid_by_user_id → beneficiary_student_id linkage.
 * Allows self-payment (paid_by_user_id === beneficiary_student_id) or GENERAL linkage type only.
 * @returns true if authorized, false otherwise
 */
async function validateLinkageAuthorization(
  paidByUserId: string,
  beneficiaryStudentId: string | undefined
): Promise<boolean> {
  // If beneficiary is not specified, cannot validate
  if (!beneficiaryStudentId) {
    return false;
  }

  // Allow self-payment (user paying for themselves)
  if (paidByUserId === beneficiaryStudentId) {
    return true;
  }

  // For linked accounts, check if linkage exists and is GENERAL type
  try {
    const linkage = await getLinkageBetweenUsers(paidByUserId, beneficiaryStudentId);
    
    // No linkage found
    if (!linkage) {
      return false;
    }

    // Only allow GENERAL linkage type
    if (linkage.linkageType !== "GENERAL") {
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error validating linkage authorization:", error);
    return false;
  }
}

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
        const beneficiaryStudentId = invoice.metadata?.beneficiary_student_id;
        const paidByUserId = invoice.metadata?.paid_by_user_id;
        console.log("beneficiaryStudentId", beneficiaryStudentId);
        console.log("paidByUserId", paidByUserId);
        console.log("invoice metadata", invoice.metadata);

        // this will check if paid by user id exists or not if yes then will check for the beneficiary student id then update db for the beneficiary student id
        if(paidByUserId) {
          // 🔐 Re-validate linkage authorization before DB updates
          const isAuthorized = await validateLinkageAuthorization(
            paidByUserId,
            beneficiaryStudentId
          );

          if (!isAuthorized) {
            console.error("Unauthorized payment attempt - linkage validation failed", {
              eventType: "invoice.payment_succeeded",
              eventId: event.id,
              paidByUserId,
              beneficiaryStudentId,
            });
            // Return 200 to Stripe without making changes
            break;
          }

          const users = await db
          .select({ 
            id: schema.user.id, 
            stripeCustomerId: schema.user.stripeCustomerId })
          .from(schema.user)
          .where(eq(schema.user.id, beneficiaryStudentId as string));
          
          // this updates db for 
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
          .select({ 
            id: schema.user.id, 
            stripeCustomerId: schema.user.stripeCustomerId 
          })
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
        const session = dataObject as Stripe.Checkout.Session;
      
        if (session.payment_status !== "paid") break;
      
        const beneficiaryStudentId = session.metadata?.beneficiary_student_id;
        console.log("beneficiaryStudentId", beneficiaryStudentId);
        console.log("session metadata", session.metadata);

        if (!beneficiaryStudentId) {
          throw new Error(`Missing beneficiary_student_id in session metadata for event ${event.id}`);
        }
        
        const users = await db
          .select({ 
            id: schema.user.id, 
            stripeCustomerId: schema.user.stripeCustomerId 
          })
          .from(schema.user)
          .where(eq(schema.user.id, beneficiaryStudentId));
      
        if (!users.length) {
          throw new Error("Beneficiary student not found");
        }
      
        const user = users[0];
      
        const updateData: Partial<typeof schema.user.$inferInsert> = {
          stripeCustomerId: session.customer as string,
          updatedAt: new Date().toISOString(),
        };
      
        if (session.mode === "subscription") {
          updateData.stripeSubscriptionId =
            session.subscription as string;
          updateData.stripeSubscriptionStatus = "active";
      
          const subscription = await stripe.subscriptions.retrieve(
            session.subscription as string
          );
      
          updateData.currentPeriodEnd = new Date(
            subscription.current_period_end * 1000
          ).toISOString();
        }
      
        await db
          .update(schema.user)
          .set(updateData)
          .where(eq(schema.user.id, beneficiaryStudentId));
      
        break;
      }
      

      case "payment_intent.succeeded": {
        // Backup handler for one-time payments
        const paymentIntent = dataObject as Stripe.PaymentIntent;
        const beneficiaryStudentId = paymentIntent.metadata?.beneficiary_student_id;
        const paidByUserId = paymentIntent.metadata?.paid_by_user_id;
        console.log("beneficiaryStudentId", beneficiaryStudentId);
        console.log("paidByUserId", paidByUserId);
        console.log("payment intent metadata", paymentIntent.metadata);
        const stripeCustomerId = paymentIntent.customer as string;
        console.log("Payment intent triggered")
        console.log("Payment intent succeeded metadata", paymentIntent.metadata);

        // if (customerEmail || stripeCustomerId) {
        if(paidByUserId) {
          // 🔐 Re-validate linkage authorization before DB updates
          const isAuthorized = await validateLinkageAuthorization(
            paidByUserId,
            beneficiaryStudentId
          );

          if (!isAuthorized) {
            console.error("Unauthorized payment attempt - linkage validation failed", {
              eventType: "payment_intent.succeeded",
              eventId: event.id,
              paidByUserId,
              beneficiaryStudentId,
            });
            // Return 200 to Stripe without making changes
            break;
          }

          let users;
          if(beneficiaryStudentId) {
            users = await db
              .select({ 
                id: schema.user.id, 
                stripeCustomerId: schema.user.stripeCustomerId 
              })
              .from(schema.user)
              .where(eq(schema.user.id, beneficiaryStudentId as string));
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
          .select({ 
            id: schema.user.id, 
            stripeCustomerId: schema.user.stripeCustomerId,
            email: schema.user.email
          })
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


