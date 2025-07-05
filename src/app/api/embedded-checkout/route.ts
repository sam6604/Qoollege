import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";

export async function POST(request: Request) {
  try {
    const { priceId, email, promotekitReferral, paymentMode, grade } =
      await request.json();

    // Determine the mode based on paymentMode parameter
    const mode = paymentMode === "payment" ? "payment" : "subscription";

    // Create a checkout session with client-side redirect handling
    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
      // payment_method_types: ["card", "cashapp"],
      customer_email: email,

      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      discounts: promotekitReferral
        ? [
            {
              coupon: "MzcsN00q",
            },
          ]
        : undefined,
      metadata: {
        promotekit_referral: promotekitReferral,
        grade: grade || "",
        payment_type: mode,
      },

      mode: mode,
      allow_promotion_codes: promotekitReferral ? undefined : true,
      // Use a special return_url that will be handled client-side
      return_url: `${request.headers.get(
        "origin"
      )}/onboarding?session_id={CHECKOUT_SESSION_ID}`,
    });

    return NextResponse.json({
      id: session.id,
      client_secret: session.client_secret,
    });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
