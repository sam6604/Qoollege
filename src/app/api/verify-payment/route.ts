import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id");

    if (!sessionId) {
      return NextResponse.json(
        { status: "error", message: "Session ID is required" },
        { status: 400 }
      );
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.status === "complete") {
      // Normalize customer to string id, with subscription fallback
      let customerId: string | null = null;
      const customerRaw = session.customer as any;
      if (typeof customerRaw === "string") {
        customerId = customerRaw;
      } else if (customerRaw?.id) {
        customerId = customerRaw.id;
      }

      // Fallback: derive from subscription if missing
      let subscriptionId: string | null = null;
      const subscriptionRaw = session.subscription as any;
      if (typeof subscriptionRaw === "string") {
        subscriptionId = subscriptionRaw;
      } else if (subscriptionRaw?.id) {
        subscriptionId = subscriptionRaw.id;
      }

      if (!customerId && subscriptionId) {
        try {
          const subscription =
            await stripe.subscriptions.retrieve(subscriptionId);
          const subCustomerRaw = subscription.customer as any;
          customerId =
            typeof subCustomerRaw === "string"
              ? subCustomerRaw
              : subCustomerRaw?.id || null;
        } catch (e) {
          console.warn(
            "Failed to retrieve subscription for customer fallback",
            e
          );
        }
      }

      return NextResponse.json({
        status: "complete",
        customer: customerId,
        subscription: subscriptionId,
        customer_email: session.customer_email || null,
      });
    } else {
      // Payment is still pending or failed
      return NextResponse.json({
        status: session.status,
        message: "Payment has not been completed",
      });
    }
  } catch (error: any) {
    console.error("Error verifying payment:", error);
    return NextResponse.json(
      { status: "error", message: error.message },
      { status: 500 }
    );
  }
}
