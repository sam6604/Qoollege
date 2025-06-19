// Validate required environment variables
const requiredEnvVars = {
  publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  monthlyPriceId: process.env.NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID,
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
    monthly: requiredEnvVars.monthlyPriceId!,
    yearly: requiredEnvVars.yearlyPriceId!,
  },
};

// Plan definitions with environment-specific price IDs
export const PLANS = {
  MONTHLY: {
    id: stripeConfig.prices.monthly,
    price: 99,
    period: "month" as const,
    savings: null,
  },
  YEARLY: {
    id: stripeConfig.prices.yearly,
    price: 899,
    period: "year" as const,
    savings: "25%", // Compared to paying monthly for a year
  },
} as const;

export type PlanType = keyof typeof PLANS;
