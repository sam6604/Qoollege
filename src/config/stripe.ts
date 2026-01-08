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

// Bundle definitions for grade-based payments (25% discount)
export const BUNDLES = {
  GRADE_9: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_9_ID || "bundle_grade_9",
    name: "9th Grade Bundle",
    grade: 9,
    gradeLabel: "All High School Years",
    price: 2999,
    originalPrice: 3999,
    yearlyPrice: 999,
    discount: 25,
    savings: 1000,
    duration: "4 years",
    durationMonths: 48,
    description: "Complete college prep mastery",
    popular: false,
  },
  GRADE_10: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_10_ID || "bundle_grade_10",
    name: "10th Grade Bundle",
    grade: 10,
    gradeLabel: "Sophomore + Junior + Senior",
    price: 2249,
    originalPrice: 2999,
    yearlyPrice: 999,
    discount: 25,
    savings: 750,
    duration: "3 years",
    durationMonths: 36,
    description: "Comprehensive preparation journey",
    popular: true,
  },
  GRADE_11: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_11_ID || "bundle_grade_11",
    name: "11th Grade Bundle",
    grade: 11,
    gradeLabel: "Junior + Senior Year",
    price: 1499,
    originalPrice: 1999,
    yearlyPrice: 999,
    discount: 25,
    savings: 500,
    duration: "2 years",
    durationMonths: 24,
    description: "Perfect for college application years",
    popular: true,
  },
  GRADE_12: {
    id: process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_12_ID || "bundle_grade_12",
    name: "12th Grade Bundle",
    grade: 12,
    gradeLabel: "Senior Year",
    price: 999,
    originalPrice: 999,
    yearlyPrice: 999,
    discount: 0,
    savings: 0,
    duration: "1 year",
    durationMonths: 12,
    description: "Complete Grade 12 college prep package",
    popular: false,
  },
} as const;

export type PlanType = keyof typeof PLANS;
export type BundleType = keyof typeof BUNDLES;
