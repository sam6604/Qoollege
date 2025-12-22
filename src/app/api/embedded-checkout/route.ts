import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getLinkageBetweenUsers } from "@/lib/actions/user/get-user-linkage";
import { isUUID } from "@/lib/utils/data-sanitization";
import { z } from "zod";

// Validation schema for checkout request
const checkoutRequestSchema = z.object({
  priceId: z
    .string()
    .min(1, "Price ID is required")
    .max(255, "Price ID must be under 255 characters")
    .trim(),
  studentId: z
    .string()
    .uuid("Invalid student ID format")
    .optional(),
  paymentMode: z
    .enum(["payment", "subscription"], {
      errorMap: () => ({ message: "Payment mode must be 'payment' or 'subscription'" }),
    })
    .optional()
    .default("subscription"),
  grade: z
    .string()
    .max(50, "Grade must be under 50 characters")
    .trim()
    .optional(),
  returnPath: z
    .string()
    .max(500, "Return path must be under 500 characters")
    .regex(/^\/[a-zA-Z0-9\-_\/?=&]*$/, "Invalid return path format")
    .trim()
    .optional(),
  promotekitReferral: z
    .string()
    .max(100, "Promotekit referral must be under 100 characters")
    .trim()
    .optional(),
});

// Allowed linkage types (from schema)
const ALLOWED_LINKAGE_TYPES = ["GENERAL", "COUNSELOR"] as const;
type LinkageType = typeof ALLOWED_LINKAGE_TYPES[number];

// Helper function to validate linkage type
function isValidLinkageType(type: string | null | undefined): type is LinkageType {
  return type !== null && type !== undefined && ALLOWED_LINKAGE_TYPES.includes(type as LinkageType);
}

// Helper function to sanitize string inputs
function sanitizeString(input: unknown, maxLength: number = 1000): string {
  if (typeof input !== "string") {
    return "";
  }
  // Remove null bytes and control characters
  return input
    .replace(/\0/g, "")
    .replace(/[\x00-\x1F\x7F-\x9F]/g, "")
    .trim()
    .slice(0, maxLength);
}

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

    // Parse and validate request body
    const rawBody = await request.json();
    const validationResult = checkoutRequestSchema.safeParse(rawBody);

    if (!validationResult.success) {
      return NextResponse.json(
        { 
          message: "Invalid request parameters",
          errors: validationResult.error.errors 
        },
        { status: 400 }
      );
    }

    const {
      priceId,
      promotekitReferral,
      paymentMode,
      grade,
      returnPath,
      studentId,
    } = validationResult.data;

    const payerId = authSession.user.id;

    // Validate payerId is a valid UUID (should always be from auth, but double-check)
    if (!isUUID(payerId)) {
      console.error("Invalid payer ID from auth session", { payerId });
      return NextResponse.json(
        { message: "Invalid authentication" },
        { status: 401 }
      );
    }

    // Validate and sanitize studentId
    let beneficiaryStudentId: string;
    if (studentId) {
      // Additional validation: ensure studentId is a valid UUID
      if (!isUUID(studentId)) {
        return NextResponse.json(
          { message: "Invalid student ID format" },
          { status: 400 }
        );
      }
      beneficiaryStudentId = studentId;
    } else {
      beneficiaryStudentId = payerId;
    }

    // 🔐 AUTHORIZATION CHECK
    if (beneficiaryStudentId !== payerId) {
      const linkage = await getLinkageBetweenUsers(
        payerId,
        beneficiaryStudentId
      );

      // Validate linkage exists and linkage type is valid
      if (!linkage) {
        console.error("No linkage found", {
          payerId,
          beneficiaryStudentId,
        });
        return NextResponse.json(
          { received: true }, // acknowledge
          { status: 200 }
        );
      }

      // Validate linkage type against allowed values
      if (!isValidLinkageType(linkage.linkageType)) {
        console.error("Invalid linkage type", {
          payerId,
          beneficiaryStudentId,
          linkageType: linkage.linkageType,
        });
        return NextResponse.json(
          { received: true }, // acknowledge
          { status: 200 }
        );
      }

      // Only allow GENERAL linkage type for checkout
      if (linkage.linkageType !== "GENERAL") {
        console.error("Unauthorized upgrade attempt - linkage type not GENERAL", {
          payerId,
          beneficiaryStudentId,
          linkageType: linkage.linkageType,
        });
        return NextResponse.json(
          { received: true }, // acknowledge
          { status: 200 }
        );
      }
    }

    // Use email from the authenticated session
    const email = authSession.user.email;
    if (!email) {
      return NextResponse.json(
        { message: "User email not found" },
        { status: 400 }
      );
    }

    // Determine the mode based on paymentMode parameter (already validated by schema)
    const mode = paymentMode === "payment" ? "payment" : "subscription";

    // Determine the return URL based on context
    const origin = request.headers.get("origin");
    if (!origin) {
      return NextResponse.json(
        { message: "Origin header is required" },
        { status: 400 }
      );
    }

    const defaultReturnUrl = `${origin}/onboarding?session_id={CHECKOUT_SESSION_ID}`;
    const returnUrl = returnPath
      ? `${origin}${returnPath}?session_id={CHECKOUT_SESSION_ID}`
      : defaultReturnUrl;

    // Sanitize metadata values before storing
    const sanitizedGrade = grade ? sanitizeString(grade, 50) : "";
    const sanitizedReturnPath = returnPath ? sanitizeString(returnPath, 500) : "/onboarding";
    const sanitizedPromotekitReferral = promotekitReferral 
      ? sanitizeString(promotekitReferral, 100) 
      : undefined;

    // Create a checkout session with client-side redirect handling
    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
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
      discounts: sanitizedPromotekitReferral
        ? [
            {
              // prod
              coupon: "MzcsN00q",
              // test
              // coupon: "m9AOai02",
            },
          ]
        : undefined,
      metadata: {
        // Sanitized values in metadata
        promotekit_referral: sanitizedPromotekitReferral || "",
        userName: "Test User",
        grade: sanitizedGrade,
        payment_type: mode,
        return_path: sanitizedReturnPath,
        studentId: studentId || "",
        beneficiary_student_id: beneficiaryStudentId,
        paid_by_user_id: payerId,
        paid_by_email: email,
      },

      mode: mode,

      // adding metadata for payment intent metadata and invoice metadata
      ...(mode === "payment" && sanitizedPromotekitReferral
        ? {
            payment_intent_data: {
              metadata: {
                promotekit_referral: sanitizedPromotekitReferral,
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
                paid_by_email: email,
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
                paid_by_email: email,
              },
            },
          }
        : {}),
      ...(mode === "subscription" && sanitizedPromotekitReferral
        ? {
            subscription_data: {
              metadata: {
                promotekit_referral: sanitizedPromotekitReferral,
                userName: "Test User",
                beneficiary_student_id: beneficiaryStudentId,
                paid_by_user_id: payerId,
                paid_by_email: email,
              },
            },
          }
        : {}),

      // if promotekit referral is present,no promotion codes allowed
      // else promotion code is allowed
      allow_promotion_codes: sanitizedPromotekitReferral ? undefined : true,

      // Use dynamic return_url based on context
      return_url: returnUrl,
    });

    // response to frontend with session id and client secret for stripe checkout page
    return NextResponse.json({
      id: session.id,
      client_secret: session.client_secret,
    });
  } catch (error: any) {
    console.error("Checkout route error:", error);
    return NextResponse.json(
      { message: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
