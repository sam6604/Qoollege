import { google } from '@ai-sdk/google';

export const geminiConfig = {
  apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  model: 'gemini-2.0-flash',
  maxRetries: 3,
  retryDelay: 1000,
};

// Ensure API key is available
if (!geminiConfig.apiKey) {
  throw new Error('GEMINI_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY environment variable is not set');
}

// Configure the Google AI model with explicit API key
export const geminiModel = google('gemini-2.0-flash', {
  apiKey: geminiConfig.apiKey,
});

export const geminiProModel = google('gemini-2.5-pro', {
  apiKey: geminiConfig.apiKey,
});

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