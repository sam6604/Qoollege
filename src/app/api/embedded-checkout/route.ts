import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";

export async function POST(request: Request) {
  try {
    const { priceId, email, promotekitReferral } = await request.json();

    // Create a checkout session with client-side redirect handling
    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
      payment_method_types: ["card", "cashapp"],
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
              coupon: "Mrlc91o9",
            },
          ]
        : undefined,
      metadata: {
        promotekit_referral: promotekitReferral,
      },

      mode: "subscription",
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
