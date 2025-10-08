import { google } from "@ai-sdk/google";
import { env } from "@/env";

export const geminiConfig = {
  apiKey: env.GEMINI_API_KEY,
  model: "gemini-2.0-flash",
  maxRetries: 3,
  retryDelay: 1000,
};

// Ensure API key is available
if (!geminiConfig.apiKey) {
  throw new Error(
    "GEMINI_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY environment variable is not set"
  );
}

// Set the environment variable that @ai-sdk/google expects by default
if (
  typeof process !== "undefined" &&
  !process.env.GOOGLE_GENERATIVE_AI_API_KEY
) {
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = env.GEMINI_API_KEY;
}

// Configure the Google AI model
// API key is read from GOOGLE_GENERATIVE_AI_API_KEY environment variable (set above)
export const geminiModel = google("gemini-2.0-flash");

export const geminiProModel = google("gemini-2.5-pro");

// Gemini configuration for different use cases
export const piqGenerationConfig = {
  temperature: 0.7,
  topP: 0.95,
  topK: 40,
  maxTokens: 8192,
};

export const ucqGenerationConfig = {
  temperature: 0.7,
  maxTokens: 4096,
};

export const draftGenerationConfig = {
  temperature: 0.7,
  topP: 0.95,
  topK: 40,
  maxTokens: 8192,
};
