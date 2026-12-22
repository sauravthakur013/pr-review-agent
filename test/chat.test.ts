import assert from "node:assert/strict";
import test from "node:test";
import { verifiedLine } from "../src/agent/tools.js";
import { SYSTEM_PROMPT } from "../src/agent/systemPrompt.js";

test("the system prompt forbids invented counts and write actions", () => {
  assert.match(SYSTEM_PROMPT, /never invent counts/);
  assert.match(SYSTEM_PROMPT, /merge, delete, push/);
});

test("verified line uses the tool count, not a guessed number", () => {
  assert.equal(
    verifiedLine({
      window: "2026-06-01 to 2026-12-15",
      count: 5,
      items: [],
      warnings: [],
    }),
    "Verified: 5 in 2026-06-01 to 2026-12-15.",
  );
});
