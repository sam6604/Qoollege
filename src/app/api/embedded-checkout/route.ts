import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getLinkageBetweenUsers } from "@/lib/actions/user/get-user-linkage";

export async function POST(request: Request) {
  try {
    // Get the current session using Better Auth
    const headersList = await headers();
    const authSession = await auth.api.getSession({
      headers: headersList,
    });
    const body = await request.json();
    console.log("Meta data received in embedded-checkout route", body);
    // Check if user is authenticated
    if (!authSession || !authSession.user) {
      return NextResponse.json(
        { message: "Unauthorized - Please sign in again" },
        { status: 401 }
      );
    }
    // extracting promotekit referral from the request body
    // const { priceId, promotekitReferral="TestPromotekitReferral", paymentMode, grade, returnPath } =
    const { priceId, promotekitReferral, paymentMode, grade, returnPath, studentId } =
      body;
      const payerId = authSession.user.id;
      const beneficiaryStudentId = studentId || payerId; // if studentId is not present, then use payerId as beneficiaryStudentId
      // which means student itself is paying for the upgrade
      console.log("beneficiaryStudentId", beneficiaryStudentId);
      console.log("payerId", payerId);
      console.log("body", body);
      // 🔐 AUTHORIZATION CHECK (ADD HERE)
      if (beneficiaryStudentId !== payerId) {
        const linkage = await getLinkageBetweenUsers(
          payerId,
          beneficiaryStudentId
        );
      
        if (!linkage || linkage.linkageType !== "GENERAL") {
          return NextResponse.json(
            { message: "Not allowed to upgrade this student" },
            { status: 403 }
          );
        }
      }
      
    // Use email from the authenticated session
    const email = authSession.user.email;

    // const email = "test@test.com"; // TEMPORARY TESTING

    // Determine the mode based on paymentMode parameter
    const mode = paymentMode === "payment" ? "payment" : "subscription";

    // Determine the return URL based on context
    const origin = request.headers.get("origin");
    const defaultReturnUrl = `${origin}/onboarding?session_id={CHECKOUT_SESSION_ID}`;
    const returnUrl = returnPath
      ? `${origin}${returnPath}?session_id={CHECKOUT_SESSION_ID}`
      : defaultReturnUrl;

    // Create a checkout session with client-side redirect handling
    // this is passed to stripe checkout page along with all other parameters and discount code if present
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
      // if promotekit referral is present, adds the discount to the checkout session
      discounts: promotekitReferral
        ? [
            {
              // prod
              coupon: "MzcsN00q",
              // test
              // coupon: "m9AOai02",
            },
          ]
        // else no discount is added
        : undefined,
      metadata: {
        // adds promotekit referral to the metadata
        // so that it can be used to track the referral like from where the user came from
        //  its basically the data-promotekit attribute in the script tag in the layout.tsx file
        // which is nothing but our promotekit referral code that links to the affiliate page
        promotekit_referral: promotekitReferral,
        userName: "Test User",
        grade: grade || "",
        payment_type: mode,
        return_path: returnPath || "/onboarding",
        studentId: studentId || "", //add condition to check 
        beneficiary_student_id: beneficiaryStudentId,
        paid_by_user_id: payerId,
        paid_by_email: authSession.user.email,
      },

      mode: mode,

      // adding metadata for payment intent metadata and invoice metadata
      ...(mode === "payment" && promotekitReferral
        ? {
            payment_intent_data: {
              metadata: {
                promotekit_referral: promotekitReferral,
                userName: "Test User",
              },
            },
          }
        : {}),
        ...(mode === "payment"
          ? {
              payment_intent_data: {
                metadata: {
                  userName: "Test User",
                  beneficiary_student_id: beneficiaryStudentId,
                  paid_by_user_id: payerId,
                  paid_by_email: authSession.user.email,
                },
              },
            }
          : {}),
          ...(mode === "subscription"
            ? {
                subscription_data: {
                  metadata: {
                    userName: "Test User",
                    beneficiary_student_id: beneficiaryStudentId,
                    paid_by_user_id: payerId,
                    paid_by_email: authSession.user.email,
                  },
                },
              }
            : {}),
        
      ...(mode === "subscription" && promotekitReferral
        ? {
            subscription_data: {
              metadata: {
                promotekit_referral: promotekitReferral,
                userName: "Test User",
                beneficiary_student_id: beneficiaryStudentId,
                paid_by_user_id: payerId,
                paid_by_email: authSession.user.email,
              },
            },
          }
        : {}),
      
      // if promotekit referral is present,no promotion codes allowed
      // else promotion code is allowed
      allow_promotion_codes: promotekitReferral ? undefined : true,

      // Use dynamic return_url based on context
      // 
      return_url: returnUrl,
    });
    // response to frontend with session id and client secret for stripe checkout page, against which payment is made and is referred for db updates and other stuff
    return NextResponse.json({
      id: session.id,
      client_secret: session.client_secret,
    });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
