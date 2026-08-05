import test from "node:test";
import assert from "node:assert/strict";
import { FallbackProvider } from "../src/ai/fallback.js";

const ai = new FallbackProvider();

test("roadmap produces four actionable weeks", async () => {
  const result = await ai.generateRoadmap({ niche:"Personal finance", time:"3 hours / week" });
  assert.equal(result.weeks.length, 4);
  assert.ok(result.weeks.every((week) => week.actions.length >= 3));
});

test("content generator returns three distinct directions", async () => {
  const result = await ai.generateContent({ profile:{ niche:"Design" }, idea:{ title:"My first critique" } });
  assert.equal(result.directions.length, 3);
  assert.ok(result.directions.every((direction) => direction.hook));
});

test("pre-publish check requires a sufficiently concrete draft", async () => {
  const short = await ai.checkContent({ text:"Here is my post." });
  const detailed = await ai.checkContent({ text:"A practical opening. First, collect the source material. Second, compare the three options. Third, use this checklist to make a decision today. Save this guide and verify the details before acting." });
  assert.equal(short.ready, false);
  assert.equal(detailed.ready, true);
  assert.ok(detailed.score > short.score);
});
