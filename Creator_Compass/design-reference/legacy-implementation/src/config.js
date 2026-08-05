export const config = {
  port: Number(process.env.PORT || 4173),
  provider: process.env.AI_PROVIDER || "gemini",
  demoMode: process.env.AI_DEMO_MODE === "true",
  allowAiFallback: process.env.ALLOW_AI_FALLBACK === "true",
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || "",
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    baseUrl: process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta"
  },
  maxBodyBytes: 15 * 1024 * 1024
};
