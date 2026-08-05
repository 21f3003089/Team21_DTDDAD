const roadmap = (input) => ({
  title: "One confident publish, then repeat",
  summary: `A four-week path designed for ${input.time || "3 hours / week"}.`,
  weeks: [
    { week: 1, title: "Start small", outcome: "Capture an authentic idea and publish one useful post.", actions: ["Save one real observation", "Choose a useful angle", "Create and check one post"] },
    { week: 2, title: "Practice your hook", outcome: "Build confidence speaking or writing a strong opening.", actions: ["Draft three hooks", "Practice one privately", "Keep the strongest version"] },
    { week: 3, title: "Build a rhythm", outcome: "Repeat the workflow with less planning effort.", actions: ["Reuse your production blocks", "Publish once", "Save one audience question"] },
    { week: 4, title: "Review and adapt", outcome: "Choose the next creator skill to improve.", actions: ["Review controllable actions", "Notice one useful signal", "Choose a new mission"] }
  ]
});

export class FallbackProvider {
  constructor(reason = "Demo mode") {
    this.name = "demo";
    this.reason = reason;
  }

  async generateRoadmap(input) { return roadmap(input); }

  async analyzeIdea({ text, mimeType }) {
    return {
      title: text?.slice(0, 72) || "A visual idea worth developing",
      summary: text || "A visual reference was added to the Idea Vault.",
      type: mimeType ? "Visual reference" : "Observation",
      themes: ["authentic", "beginner-friendly"],
      possibleAngles: ["What I wish I knew", "A simple checklist", "A common mistake and fix"]
    };
  }

  async generateContent({ profile, idea }) {
    const niche = profile?.niche || "your niche";
    const source = idea?.title || idea?.text || "a useful observation";
    return {
      directions: [
        { title: `5 things I wish I knew about ${source}`, format: "5-slide carousel", audience: "Beginners", rationale: `Personal, practical, and relevant to ${niche}.`, hook: `This felt complicated until I learned these five things.` },
        { title: `${source}: a simple starter guide`, format: "45-second short video", audience: "First-timers", rationale: "A clear teaching format with one takeaway.", hook: "If you are starting today, begin here." },
        { title: `The mistake I made with ${source}`, format: "Story post", audience: "Peers", rationale: "Uses lived experience without sounding generic.", hook: "I overcomplicated this for weeks." }
      ]
    };
  }

  async generatePlan({ direction, profile }) {
    const days = profile?.days || ["Tue", "Thu", "Sat"];
    return {
      title: direction?.title || "Your next content project",
      totalMinutes: 75,
      tasks: [
        { title: "Research three essential points", minutes: 20, day: days[0] || "Tue", type: "Research" },
        { title: "Write the content outline", minutes: 20, day: days[1] || "Thu", type: "Draft" },
        { title: "Practice the opening privately", minutes: 15, day: days[2] || "Sat", type: "Practice" },
        { title: "Create, check, and publish", minutes: 20, day: days[2] || "Sat", type: "Publish" }
      ]
    };
  }

  async getPulse({ profile }) {
    return {
      generatedAt: new Date().toISOString(),
      disclaimer: "Demo signals for product validation; verify against live platform data before publishing.",
      signals: [
        { title: `Beginner mistakes in ${profile?.niche || "your niche"}`, type: "Format opportunity", fit: 92, why: "Specific, saveable educational content matches your current goal.", recommendation: "Use a five-point checklist with a personal opening." },
        { title: "What I wish I knew when I started", type: "Evergreen pattern", fit: 86, why: "Combines lived experience with a clear audience promise.", recommendation: "Keep one surprising lesson and one action." }
      ]
    };
  }

  async analyzePractice() {
    return {
      score: 78,
      transcript: "Practice recording received.",
      strengths: ["The promise is understandable immediately", "The tone feels natural and reassuring"],
      improvements: ["Pause for one second after the opening sentence", "Stress the final audience benefit"],
      nextTakePrompt: "Try once more, 10% slower, with a pause after the hook."
    };
  }

  async checkContent({ text }) {
    const isDetailed = (text || "").trim().length > 120;
    return {
      score: isDetailed ? 91 : 76,
      ready: isDetailed,
      checks: {
        hook: { score: 86, feedback: "The opening makes a clear promise." },
        clarity: { score: isDetailed ? 92 : 72, feedback: isDetailed ? "The flow is specific and easy to follow." : "Add one concrete example or checklist." },
        audienceFit: { score: 89, feedback: "The language is accessible for a beginner." },
        caption: { score: isDetailed ? 88 : 70, feedback: isDetailed ? "The caption supports the post." : "End with one useful next action." }
      },
      suggestedRevision: isDetailed ? "" : "Add a three-item checklist readers can save and use today.",
      safetyNote: "Review factual, financial, medical, or legal claims before publishing."
    };
  }
}
