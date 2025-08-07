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
    price: 3199,
    originalPrice: 3999,
    grade: 9,
    description: "Complete college prep mastery - All High School Years",
  },
  GRADE_10: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_10_ID || "bundle_grade_10",
    price: 2399,
    originalPrice: 2999,
    grade: 10,
    description:
      "Comprehensive preparation journey - Sophomore + Junior + Senior",
  },
  GRADE_11: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_11_ID || "bundle_grade_11",
    price: 1599,
    originalPrice: 1999,
    grade: 11,
    description: "Perfect for college application years - Junior + Senior Year",
  },
  GRADE_12: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_12_ID || "bundle_grade_12",
    price: 999,
    originalPrice: 999,
    grade: 12,
    description: "Complete Grade 12 college prep package",
  },
} as const;

export type PlanType = keyof typeof PLANS;
export type BundleType = keyof typeof BUNDLES;
