import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export async function POST(request: Request) {
  try {
    // Get the current session using Better Auth
    const headersList = await headers();
    const authSession = await auth.api.getSession({
      headers: headersList,
    });

    // Check if user is authenticated
    if (!authSession || !authSession.user) {
      return NextResponse.json(
        { message: "Unauthorized - Please sign in again" },
        { status: 401 }
      );
    }

    const { priceId, promotekitReferral, paymentMode, grade, returnPath } =
      await request.json();

    // Use email from the authenticated session
    const email = authSession.user.email;

    // Determine the mode based on paymentMode parameter
    const mode = paymentMode === "payment" ? "payment" : "subscription";

    // Determine the return URL based on context
    const origin = request.headers.get("origin");
    const defaultReturnUrl = `${origin}/onboarding?session_id={CHECKOUT_SESSION_ID}`;
    const returnUrl = returnPath
      ? `${origin}${returnPath}?session_id={CHECKOUT_SESSION_ID}`
      : defaultReturnUrl;

    // Create a checkout session with client-side redirect handling
    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
      // payment_method_types: ["card", "cashapp"],
      customer_email: email,
      // Always create a Customer for one-time payments so we can reliably update session with scid
      ...(mode === "payment" ? { customer_creation: "always" as const } : {}),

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
        return_path: returnPath || "/onboarding",
        
      },

      mode: mode,
      allow_promotion_codes: promotekitReferral ? undefined : true,

      // Use dynamic return_url based on context
      return_url: returnUrl,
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
