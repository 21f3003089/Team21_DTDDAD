import { config } from "../config.js";
import { FallbackProvider } from "./fallback.js";
import { GeminiProvider } from "./gemini.js";

export function createAIProvider() {
  if (config.demoMode || config.provider === "demo") return new FallbackProvider();
  if (config.provider === "gemini") {
    if (!config.gemini.apiKey || config.gemini.apiKey === "replace_with_your_google_ai_studio_key") {
      throw new Error("GEMINI_API_KEY is required. Add a Google AI Studio key to creator-compass-app/backend/.env.");
    }
    return new GeminiProvider({ ...config.gemini, allowFallback: config.allowAiFallback });
  }
  throw new Error(`Unsupported AI provider: ${config.provider}`);
}
