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
      // Payment was successful
      return NextResponse.json({
        status: "complete",
        customer: session.customer,
        subscription: session.subscription,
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
