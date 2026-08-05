import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "./src/load-env.js";
import { config } from "./src/config.js";
import { createAIProvider } from "./src/ai/index.js";
import { getState, id, resetState, updateState } from "./src/store.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(root, "../frontend");
const ai = createAIProvider();

const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": types[".json"], "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

async function body(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > config.maxBodyBytes) throw Object.assign(new Error("Request is too large"), { status: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Invalid JSON body"), { status: 400 }); }
}

function cleanMedia(input) {
  if (!input) return {};
  const match = input.data?.match(/^data:([^;]+);base64,(.+)$/s);
  if (match) return { mimeType: match[1], data: match[2] };
  return { mimeType: input.mimeType, data: input.data };
}

const routes = {
  "GET /api/health": async () => ({ ok: true, ai: ai.name, liveAI: ai.name === "gemini", demoMode: config.demoMode, allowFallback: config.allowAiFallback, model: ai.model || null }),
  "GET /api/state": async () => getState(),
  "POST /api/reset": async () => resetState(),
  "PUT /api/profile": async (request) => {
    const input = await body(request);
    const roadmap = await ai.generateRoadmap(input);
    await updateState((db) => { db.profile = input; db.roadmap = roadmap; });
    return { profile: input, roadmap };
  },
  "POST /api/roadmap": async (request) => {
    const input = await body(request);
    const roadmap = await ai.generateRoadmap(input);
    await updateState((db) => { db.profile = { ...(db.profile || {}), ...input }; db.roadmap = roadmap; });
    return roadmap;
  },
  "POST /api/ideas": async (request) => {
    const input = await body(request);
    const media = cleanMedia(input.media);
    const analysis = await ai.analyzeIdea({ text: input.text, ...media });
    const idea = { id: id("idea"), createdAt: new Date().toISOString(), text: input.text || "", image: media.mimeType?.startsWith("image/") ? input.media.data : null, analysis };
    await updateState((db) => { db.ideas.unshift(idea); });
    return idea;
  },
  "POST /api/content/generate": async (request) => {
    const input = await body(request);
    const state = await getState();
    return ai.generateContent({ profile: state.profile, idea: input.idea, signal: input.signal || null });
  },
  "POST /api/plans": async (request) => {
    const input = await body(request);
    const state = await getState();
    const generated = await ai.generatePlan({ direction: input.direction, profile: state.profile });
    const project = { ...generated, id: id("project"), direction: input.direction, createdAt: new Date().toISOString(), tasks: generated.tasks.map((task, index) => ({ ...task, id: id("task"), done: index === 0 })) };
    await updateState((db) => { db.projects.unshift(project); });
    return project;
  },
  "POST /api/pulse": async () => {
    const state = await getState();
    return ai.getPulse({ profile: state.profile });
  },
  "POST /api/practice": async (request) => {
    const input = await body(request);
    const media = cleanMedia(input.media);
    if (!media.data || !media.mimeType?.startsWith("audio/")) throw Object.assign(new Error("An audio recording is required"), { status: 400 });
    const feedback = await ai.analyzePractice(media);
    const practice = { id: id("practice"), createdAt: new Date().toISOString(), feedback };
    await updateState((db) => { db.practices.unshift(practice); db.actions.push({ type: "practice", at: practice.createdAt }); });
    return practice;
  },
  "POST /api/prepublish": async (request) => {
    const input = await body(request);
    if (!input.text?.trim()) throw Object.assign(new Error("Draft content is required"), { status: 400 });
    const state = await getState();
    return ai.checkContent({ text: input.text, profile: state.profile, direction: input.direction });
  },
  "POST /api/actions": async (request) => {
    const input = await body(request);
    return updateState((db) => {
      const at = new Date().toISOString();
      db.actions.push({ ...input, at });
      if (input.type === "published") {
        db.rewards.coins += 40;
        db.rewards.streak += 1;
        if (!db.rewards.badges.includes("First Publish")) db.rewards.badges.push("First Publish");
      }
      return { actions: db.actions, rewards: db.rewards };
    });
  }
};

async function serveStatic(request, response) {
  const requestPath = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const relative = requestPath === "/" ? "index.html" : requestPath.slice(1);
  const target = path.resolve(publicDir, relative);
  if (!target.startsWith(`${publicDir}${path.sep}`) && target !== publicDir) return json(response, 403, { error: "Forbidden" });
  try {
    const info = await stat(target);
    const file = info.isDirectory() ? path.join(target, "index.html") : target;
    const content = await readFile(file);
    response.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    response.end(content);
  } catch {
    json(response, 404, { error: "Not found" });
  }
}

createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  const handler = routes[`${request.method} ${pathname}`];
  if (!handler) return pathname.startsWith("/api/") ? json(response, 404, { error: "API route not found" }) : serveStatic(request, response);
  try { json(response, 200, await handler(request)); }
  catch (error) {
    console.error(error);
    json(response, error.status || 500, { error: error.message || "Unexpected server error" });
  }
}).listen(config.port, () => {
  console.log(`Creator Compass running at http://localhost:${config.port}`);
  console.log(`AI provider: ${ai.name}${config.demoMode ? " (demo mode)" : ` (${config.gemini.model})`}`);
});
