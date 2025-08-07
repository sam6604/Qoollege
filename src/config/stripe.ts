// Validate required environment variables
const requiredEnvVars = {
  publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  yearlyPriceId: process.env.NEXT_PUBLIC_STRIPE_YEARLY_PRICE_ID,
};

// Check for missing environment variables
const missingVars = Object.entries(requiredEnvVars)
  .filter(([_, value]) => !value)
  .map(([key]) => key);

if (missingVars.length > 0) {
  throw new Error(
    `Missing required Stripe environment variables: ${missingVars.join(", ")}`
  );
}

// Stripe configuration
export const stripeConfig = {
  publishableKey: requiredEnvVars.publishableKey!,
  prices: {
    yearly: requiredEnvVars.yearlyPriceId!,
  },
};

// Plan definitions with environment-specific price IDs

// One time

export const PLANS = {
  YEARLY: {
    id: stripeConfig.prices.yearly,
    price: 999,
    period: "year" as const,
  },
} as const;

// Bundle definitions for grade-based payments
export const BUNDLES = {
  GRADE_9: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_9_ID || "bundle_grade_9",
    price: 3056.6,
    grade: 9,
    description: "Complete Grade 9 college prep package, with 24% discount",
  },
  GRADE_10: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_10_ID || "bundle_grade_10",
    price: 2373.36,
    grade: 10,
    description: "Complete Grade 10 college prep package, with 21% discount",
  },
  GRADE_11: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_11_ID || "bundle_grade_11",
    price: 1618.2,
    grade: 11,
    description: "Complete Grade 11 college prep package, with 19% discount",
  },
  GRADE_12: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_12_ID || "bundle_grade_12",
    price: 999,
    grade: 12,
    description: "Complete Grade 12 college prep package ",
  },
} as const;

export type PlanType = keyof typeof PLANS;
export type BundleType = keyof typeof BUNDLES;
