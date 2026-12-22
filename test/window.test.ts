import assert from "node:assert/strict";
import test from "node:test";
import { inWindow, windowFor } from "../src/window.js";

test("a pull request at 11:30pm India time stays on that India day", () => {
  const window = windowFor(new Date("2026-11-29T18:00:00.000Z"));
  assert.equal(window.label, "2026-11-29");
  assert.equal(inWindow("2026-11-29T18:00:00.000Z", window), true);
  assert.equal(inWindow("2026-11-29T19:00:00.000Z", window), false);
});

test("half an hour after India midnight belongs to the next day", () => {
  const window = windowFor(new Date("2026-11-29T19:00:00.000Z"));
  assert.equal(window.label, "2026-11-30");
  assert.equal(inWindow("2026-11-29T19:00:00.000Z", window), true);
});

test("--since starts at that India morning and ends tonight", () => {
  const window = windowFor(new Date("2026-11-29T18:00:00.000Z"), "2026-11-23");
  assert.equal(window.label, "2026-11-23 to 2026-11-29");
  assert.equal(inWindow("2026-11-22T18:30:00.000Z", window), true);
  assert.equal(inWindow("2026-11-22T18:29:00.000Z", window), false);
});
