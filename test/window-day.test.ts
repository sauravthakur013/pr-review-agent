import assert from "node:assert/strict";
import test from "node:test";
import { inWindow, windowForDay, windowFromArgs } from "../src/window.js";

test("a single past day ends before the next India morning", () => {
  const window = windowForDay("2026-06-18", new Date("2026-12-15T12:00:00.000Z"));
  assert.equal(window.label, "2026-06-18");
  assert.equal(inWindow("2026-06-17T18:30:00.000Z", window), true);
  assert.equal(inWindow("2026-06-18T18:30:00.000Z", window), false);
});

test("date wins over since", () => {
  const window = windowFromArgs(new Date("2026-12-15T12:00:00.000Z"), { date: "2026-06-18", since: "2026-06-01" });
  assert.equal(window.label, "2026-06-18");
});
