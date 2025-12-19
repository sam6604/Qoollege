import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    QSTASH_URL: z.string().url(),
    QSTASH_TOKEN: z.string().min(1),
    QSTASH_CURRENT_SIGNING_KEY: z.string().min(1),
    QSTASH_NEXT_SIGNING_KEY: z.string().min(1),
    DATABASE_URL: z.string().url(),
    DATABASE_URL_PROD: z.string().url().optional(),
    DATABASE_URL_DEV: z.string().url().optional(),
    MIGRATION_DEV_USER_ID: z.string().uuid().optional(),
    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    AUTH_SECRET: z.string().min(1),
    GEMINI_API_KEY: z.string().min(1),
    RESEND_API_KEY: z.string().min(1),
    STRIPE_SECRET_KEY: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(1),
    STRIPE_WEBHOOK_SECRET: z.string().min(1),
    POSTHOG_WEBHOOK_SECRET: z.string().min(1),
    POSTHOG_SURVEY_ID: z.string().min(1),
    WELCOME_VIDEO_URL: z.string().url(),
    CRON_SECRET: z.string().min(1),
    // Admin user IDs for better-auth admin plugin (comma-separated UUIDs)
    ADMIN_USER_IDS: z.string().optional(),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
  },

  /**
   * The prefix that client-side variables must have. This is enforced both at
   * a type-level and at runtime.
   */

  client: {
    NEXT_PUBLIC_PORTAL_URL: z.string().url(),
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1),
    NEXT_PUBLIC_POSTHOG_KEY: z.string().min(1),
    NEXT_PUBLIC_POSTHOG_HOST: z.string().url(),
    NEXT_PUBLIC_MARKETING_URL: z.string().url(),
    NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID: z.string().min(1),
    NEXT_PUBLIC_STRIPE_YEARLY_PRICE_ID: z.string().min(1),
    NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_9_ID: z.string().min(1),
    NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_10_ID: z.string().min(1),
    NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_11_ID: z.string().min(1),
    NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_12_ID: z.string().min(1),
  },

  /**
   * What object holds the environment variables at runtime. This is usually
   * `process.env` or `import.meta.env`.
   */
  runtimeEnv: {
    QSTASH_URL: process.env.QSTASH_URL,
    QSTASH_TOKEN: process.env.QSTASH_TOKEN,
    QSTASH_CURRENT_SIGNING_KEY: process.env.QSTASH_CURRENT_SIGNING_KEY,
    QSTASH_NEXT_SIGNING_KEY: process.env.QSTASH_NEXT_SIGNING_KEY,
    DATABASE_URL: process.env.DATABASE_URL,
    DATABASE_URL_PROD: process.env.DATABASE_URL_PROD,
    DATABASE_URL_DEV: process.env.DATABASE_URL_DEV,
    MIGRATION_DEV_USER_ID: process.env.MIGRATION_DEV_USER_ID,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    AUTH_SECRET: process.env.AUTH_SECRET,
    GEMINI_API_KEY:
      process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    POSTHOG_WEBHOOK_SECRET: process.env.POSTHOG_WEBHOOK_SECRET,
    POSTHOG_SURVEY_ID: process.env.POSTHOG_SURVEY_ID,
    WELCOME_VIDEO_URL: process.env.WELCOME_VIDEO_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    ADMIN_USER_IDS: process.env.ADMIN_USER_IDS,
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_PORTAL_URL: process.env.NEXT_PUBLIC_PORTAL_URL,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    NEXT_PUBLIC_MARKETING_URL: process.env.NEXT_PUBLIC_MARKETING_URL,
    NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID:
      process.env.NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID,
    NEXT_PUBLIC_STRIPE_YEARLY_PRICE_ID:
      process.env.NEXT_PUBLIC_STRIPE_YEARLY_PRICE_ID,
    NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_9_ID:
      process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_9_ID,
    NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_10_ID:
      process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_10_ID,
    NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_11_ID:
      process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_11_ID,
    NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_12_ID:
      process.env.NEXT_PUBLIC_STRIPE_BUNDLE_GRADE_12_ID,
  },

  /**
   * By default, this library will feed the environment variables directly to
   * the Zod validator.
   *
   * This means that if you have an empty string for a value that is supposed
   * to be a number (e.g. `PORT=` in a ".env" file), Zod will incorrectly flag
   * it as a type mismatch violation. Additionally, if you have an empty string
   * for a value that is supposed to be a string with a default value (e.g.
   * `DOMAIN=` in an ".env" file), the default value will never be applied.
   *
   * In order to solve these issues, we recommend that all new projects
   * explicitly specify this option as true.
   */
  /**
   * Run `build` or `dev` with SKIP_ENV_VALIDATION to skip env validation. This is especially
   * useful for Docker builds.
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,

  /**
   * Makes it so that empty strings are treated as undefined. `SOME_VAR: z.string()` and
   * `SOME_VAR=''` will throw an error.
   */
  emptyStringAsUndefined: true,
});
