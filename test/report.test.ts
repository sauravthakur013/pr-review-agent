import assert from "node:assert/strict";
import test from "node:test";
import { buildReport } from "../src/report.js";
import type { PullRequest } from "../src/types.js";
import { windowFor } from "../src/window.js";

const window = windowFor(new Date("2026-11-29T12:00:00.000Z"));

function pull(overrides: Partial<PullRequest>): PullRequest {
  return {
    source: "github personal",
    repo: "acme/api",
    number: 1,
    title: "Add refund webhook",
    url: "https://github.com/acme/api/pull/1",
    author: "me",
    authoredByMe: true,
    state: "open",
    createdAt: "2026-11-29T04:00:00.000Z",
    mergedAt: null,
    closedAt: null,
    reviewedByMeAt: null,
    ...overrides,
  };
}

test("raised, reviewed, and merged use different times", () => {
  const report = buildReport(
    [
      pull({ number: 1, title: "Opened today" }),
      pull({
        number: 2,
        title: "Merged today",
        state: "merged",
        createdAt: "2026-11-20T04:00:00.000Z",
        mergedAt: "2026-11-29T06:00:00.000Z",
      }),
      pull({
        number: 3,
        title: "Reviewed today",
        repo: "acme/mobile",
        author: "teammate",
        authoredByMe: false,
        reviewedByMeAt: "2026-11-29T08:00:00.000Z",
      }),
      pull({
        number: 4,
        title: "Closed without merge",
        state: "closed",
        createdAt: "2026-11-20T04:00:00.000Z",
        closedAt: "2026-11-29T09:00:00.000Z",
      }),
    ],
    window,
  );

  assert.deepEqual(report.raised.map((item) => item.number), [1]);
  assert.deepEqual(report.merged.map((item) => item.number), [2]);
  assert.deepEqual(report.reviewed.map((item) => item.number), [3]);
  assert.deepEqual(report.closed.map((item) => item.number), [4]);
  assert.match(report.standup, /Raised 1, reviewed 1, merged 1/);
  assert.match(report.standup, /Merged today/);
});

test("a review on my own pull request is not counted as reviewed", () => {
  const report = buildReport(
    [
      pull({
        authoredByMe: true,
        reviewedByMeAt: "2026-11-29T08:00:00.000Z",
      }),
    ],
    window,
  );
  assert.equal(report.reviewed.length, 0);
  assert.equal(report.raised.length, 1);
});
