import { FallbackProvider } from "./fallback.js";

export class GeminiProvider {
  constructor({ apiKey, model, baseUrl, allowFallback = false }) {
    this.apiKey = apiKey;
    this.model = model;
    this.baseUrl = baseUrl;
    this.name = "gemini";
    this.allowFallback = allowFallback;
    this.fallback = new FallbackProvider("Gemini request failed");
  }

  async request({ prompt, schema, media }) {
    const parts = [{ text: prompt }];
    if (media?.data && media?.mimeType) {
      parts.push({ inline_data: { mime_type: media.mimeType, data: media.data } });
    }
    const response = await fetch(`${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: schema
        }
      }),
      signal: AbortSignal.timeout(45_000)
    });
    if (!response.ok) throw new Error(`Gemini ${response.status}: ${(await response.text()).slice(0, 300)}`);
    const payload = await response.json();
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("");
    if (!text) throw new Error("Gemini returned no content");
    return JSON.parse(text);
  }

  async safely(method, input, request) {
    try {
      const result = await request();
      return { ...result, _meta: { provider: "gemini", model: this.model } };
    }
    catch (error) {
      if (!this.allowFallback) throw new Error(`Gemini ${method} failed: ${error.message}`);
      console.warn(`[AI] ${method} explicitly fell back to demo mode: ${error.message}`);
      const result = await this.fallback[method](input);
      return { ...result, _meta: { provider: "demo", fallbackReason: error.message } };
    }
  }

  async generateRoadmap(input) {
    return this.safely("generateRoadmap", input, () => this.request({
      prompt: `You are a supportive creator coach. Create a realistic four-week roadmap from this profile. Measure controllable actions, avoid promises about reach, and fit the available time.\nPROFILE:\n${JSON.stringify(input)}`,
      schema: { type: "OBJECT", required: ["title", "summary", "weeks"], properties: {
        title: { type: "STRING" }, summary: { type: "STRING" }, weeks: { type: "ARRAY", items: { type: "OBJECT", required: ["week", "title", "outcome", "actions"], properties: { week: { type: "INTEGER" }, title: { type: "STRING" }, outcome: { type: "STRING" }, actions: { type: "ARRAY", items: { type: "STRING" } } } } }
      }}
    }));
  }

  async analyzeIdea(input) {
    return this.safely("analyzeIdea", input, () => this.request({
      prompt: `Analyze this creator's rough idea or visual reference. Do not identify people or infer sensitive traits. Return a faithful summary and three useful content angles.\nNOTES: ${input.text || "No notes provided."}`,
      media: input.data ? { data: input.data, mimeType: input.mimeType } : null,
      schema: { type: "OBJECT", required: ["title", "summary", "type", "themes", "possibleAngles"], properties: {
        title: { type: "STRING" }, summary: { type: "STRING" }, type: { type: "STRING" }, themes: { type: "ARRAY", items: { type: "STRING" } }, possibleAngles: { type: "ARRAY", items: { type: "STRING" } }
      }}
    }));
  }

  async generateContent(input) {
    return this.safely("generateContent", input, () => this.request({
      prompt: `Generate exactly three authentic content directions. Preserve the creator's lived experience; do not invent personal stories. Fit the niche, platform, skill, goal, and available time.\nINPUT:\n${JSON.stringify(input)}`,
      schema: {
        type: "OBJECT",
        required: ["directions"],
        properties: {
          directions: {
            type: "ARRAY", minItems: 3, maxItems: 3,
            items: {
              type: "OBJECT",
              required: ["title", "format", "audience", "rationale", "hook"],
              properties: {
                title: { type: "STRING" }, format: { type: "STRING" },
                audience: { type: "STRING" }, rationale: { type: "STRING" },
                hook: { type: "STRING" }
              }
            }
          }
        }
      }
    }));
  }

  async generatePlan(input) {
    return this.safely("generatePlan", input, () => this.request({
      prompt: `Turn one content direction into four small production tasks. Respect the creator's available days and time. Include research, drafting, practice if useful, checking, and publishing.\nINPUT:\n${JSON.stringify(input)}`,
      schema: { type: "OBJECT", required: ["title", "totalMinutes", "tasks"], properties: {
        title: { type: "STRING" }, totalMinutes: { type: "INTEGER" }, tasks: { type: "ARRAY", minItems: 3, maxItems: 5, items: { type: "OBJECT", required: ["title", "minutes", "day", "type"], properties: { title: { type: "STRING" }, minutes: { type: "INTEGER" }, day: { type: "STRING" }, type: { type: "STRING" } } } }
      }}
    }));
  }

  async getPulse(input) {
    return this.safely("getPulse", input, () => this.request({
      prompt: `Suggest two timely or evergreen platform opportunities for this creator. Your knowledge may not be live: never claim exact current search volume or algorithm facts. Clearly label uncertainty and recommend verification.\nPROFILE:\n${JSON.stringify(input.profile)}`,
      schema: { type: "OBJECT", required: ["generatedAt", "disclaimer", "signals"], properties: {
        generatedAt: { type: "STRING" }, disclaimer: { type: "STRING" }, signals: { type: "ARRAY", items: { type: "OBJECT", required: ["title", "type", "fit", "why", "recommendation"], properties: { title: { type: "STRING" }, type: { type: "STRING" }, fit: { type: "INTEGER" }, why: { type: "STRING" }, recommendation: { type: "STRING" } } } }
      }}
    }));
  }

  async analyzePractice(input) {
    return this.safely("analyzePractice", input, () => this.request({
      prompt: `You are a private, encouraging speaking coach. Analyze delivery, pace, clarity, and confidence only. Do not diagnose emotion or health. Transcribe briefly, name two strengths, and give at most two concrete improvements.`,
      media: { data: input.data, mimeType: input.mimeType },
      schema: { type: "OBJECT", required: ["score", "transcript", "strengths", "improvements", "nextTakePrompt"], properties: {
        score: { type: "INTEGER" }, transcript: { type: "STRING" }, strengths: { type: "ARRAY", items: { type: "STRING" } }, improvements: { type: "ARRAY", items: { type: "STRING" } }, nextTakePrompt: { type: "STRING" }
      }}
    }));
  }

  async checkContent(input) {
    return this.safely("checkContent", input, () => this.request({
      prompt: `Review this draft before publishing. Score hook, clarity, audience fit, and caption. Be concrete and supportive. Flag that factual claims require creator verification. Do not claim guaranteed performance.\nCONTEXT:\n${JSON.stringify({ profile: input.profile, direction: input.direction })}\nDRAFT:\n${input.text}`,
      schema: { type: "OBJECT", required: ["score", "ready", "checks", "suggestedRevision", "safetyNote"], properties: {
        score: { type: "INTEGER" }, ready: { type: "BOOLEAN" }, checks: { type: "OBJECT", required: ["hook", "clarity", "audienceFit", "caption"], properties: {
          hook: { type: "OBJECT", required: ["score", "feedback"], properties: { score: { type: "INTEGER" }, feedback: { type: "STRING" } } },
          clarity: { type: "OBJECT", required: ["score", "feedback"], properties: { score: { type: "INTEGER" }, feedback: { type: "STRING" } } },
          audienceFit: { type: "OBJECT", required: ["score", "feedback"], properties: { score: { type: "INTEGER" }, feedback: { type: "STRING" } } },
          caption: { type: "OBJECT", required: ["score", "feedback"], properties: { score: { type: "INTEGER" }, feedback: { type: "STRING" } } }
        } }, suggestedRevision: { type: "STRING" }, safetyNote: { type: "STRING" }
      }}
    }));
  }
}
