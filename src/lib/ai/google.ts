import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { env } from "@/env";

/**
 * Lightweight in-memory rate limiting for Gemini usage on a single server instance.
 *
 * This does NOT replace a proper distributed rate limiter, but it:
 * - Prevents accidental hot loops from exploding costs
 * - Provides a clear failure mode when limits are reached
 */

const WINDOW_MS = 60_000; // 1 minute
const DEFAULT_MAX_CALLS_PER_WINDOW = 60;

let windowStart = Date.now();
let callCount = 0;

export class GeminiRateLimitError extends Error {
  constructor(message = "Gemini rate limit exceeded") {
    super(message);
    this.name = "GeminiRateLimitError";
  }
}

function assertGeminiEnvConfigured(): void {
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY.trim().length === 0) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables");
  }
}

function assertWithinRateLimit(): void {
  const maxCalls =
    Number.parseInt(env.GEMINI_MAX_CALLS_PER_MINUTE ?? "", 10) ||
    DEFAULT_MAX_CALLS_PER_WINDOW;

  const now = Date.now();
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    callCount = 0;
  }

  if (callCount >= maxCalls) {
    throw new GeminiRateLimitError(
      `Gemini usage exceeded ${maxCalls} calls per minute window on this instance`
    );
  }

  callCount += 1;
}

/**
 * Returns a configured Google Generative AI client with:
 * - Environment validation for the API key
 * - Basic per-instance rate limiting
 *
 * Callers should:
 * - Catch GeminiRateLimitError and degrade gracefully
 * - Treat generic errors as configuration/runtime failures
 */
export const getGoogleGenerativeAIClient = () => {
  assertGeminiEnvConfigured();
  assertWithinRateLimit();

  return createGoogleGenerativeAI({
    apiKey: env.GEMINI_API_KEY,
  });
};


