import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { env } from "@/env";

/**
 * Lightweight in-memory controls for Gemini usage on a single server instance.
 *
 * IMPORTANT:
 * - This is NOT a replacement for distributed rate limiting or billing-side
 *   cost caps. It only protects this process from hot loops and repeated failures.
 */

const WINDOW_MS = 60_000; // 1 minute
const DEFAULT_MAX_CALLS_PER_WINDOW = 60;

// Simple per-instance rate limiting window
let windowStart = Date.now();
let callCount = 0;

// Simple per-instance circuit breaker for repeated failures
const MAX_CONSECUTIVE_FAILURES = 5;
const CIRCUIT_COOLDOWN_MS = 5 * 60_000; // 5 minutes

let consecutiveFailures = 0;
let circuitOpenedAt: number | null = null;

export class GeminiRateLimitError extends Error {
  constructor(message = "Gemini rate limit exceeded") {
    super(message);
    this.name = "GeminiRateLimitError";
  }
}

export class GeminiCircuitBreakerError extends Error {
  constructor(message = "Gemini circuit breaker is currently open") {
    super(message);
    this.name = "GeminiCircuitBreakerError";
  }
}

function assertGeminiEnvConfigured(): void {
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY.trim().length === 0) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables");
  }
}

function assertWithinRateLimit(): void {
  const maxCalls =
    Number.parseInt(process.env.GEMINI_MAX_CALLS_PER_MINUTE ?? "", 10) ||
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

function assertCircuitClosed(): void {
  if (circuitOpenedAt == null) {
    return;
  }

  const now = Date.now();
  if (now - circuitOpenedAt < CIRCUIT_COOLDOWN_MS) {
    throw new GeminiCircuitBreakerError(
      "Gemini calls are temporarily disabled due to repeated failures. Please try again later."
    );
  }

  // Cooldown period has passed; reset circuit
  consecutiveFailures = 0;
  circuitOpenedAt = null;
}

export const noteGeminiSuccess = (): void => {
  consecutiveFailures = 0;
  circuitOpenedAt = null;
};

export const noteGeminiFailure = (): void => {
  consecutiveFailures += 1;
  if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
    circuitOpenedAt = Date.now();
  }
};

/**
 * Returns a configured Google Generative AI client with:
 * - Environment validation for the API key
 * - Basic per-instance rate limiting
 * - Simple per-instance circuit breaker
 */
export const getGoogleGenerativeAIClient = () => {
  assertGeminiEnvConfigured();
  assertCircuitClosed();
  assertWithinRateLimit();

  return createGoogleGenerativeAI({
    apiKey: env.GEMINI_API_KEY,
  });
};


