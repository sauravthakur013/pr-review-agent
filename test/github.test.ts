import assert from "node:assert/strict";
import test from "node:test";
import { fetchGithubActivity } from "../src/hosts/github.js";
import { windowFor } from "../src/window.js";

const window = windowFor(new Date("2026-11-29T12:00:00.000Z"));

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("GitHub records keep a review only when submitted_at is inside the window", async () => {
  const requests: { url: string; authorization: string | null }[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    requests.push({ url, authorization: headers.get("authorization") });
    if (url.endsWith("/user")) return json({ login: "saurav" });
    if (url.includes("reviewed-by")) {
      return json({
        total_count: 1,
        items: [issue(9, "Login crash", "2026-11-28T04:00:00.000Z", "teammate")],
      });
    }
    if (url.includes("is%3Amerged") || url.includes("is:merged")) {
      return json({
        total_count: 1,
        items: [issue(15, "Dashboard filter", "2026-11-20T04:00:00.000Z")],
      });
    }
    if (url.includes("is%3Aunmerged") || url.includes("is:unmerged")) return json({ total_count: 0, items: [] });
    if (url.includes("author%3Asaurav") || url.includes("author:saurav")) {
      return json({
        total_count: 1,
        items: [issue(41, "Add refund webhook", "2026-11-29T04:00:00.000Z")],
      });
    }
    if (url.endsWith("/pulls/15")) {
      return json({ merged_at: "2026-11-29T06:00:00.000Z", closed_at: "2026-11-29T06:00:00.000Z", user: { login: "saurav" } });
    }
    if (url.includes("/pulls/9/reviews")) {
      return json([
        { user: { login: "saurav" }, state: "APPROVED", submitted_at: "2026-11-20T04:00:00.000Z" },
        { user: { login: "saurav" }, state: "COMMENTED", submitted_at: "2026-11-29T08:00:00.000Z" },
      ]);
    }
    return json({ message: `unexpected ${url}` }, 404);
  };

  const activity = await fetchGithubActivity({
    token: "test-token",
    source: "github personal",
    window,
    fetchImpl,
  });

  assert.equal(activity.login, "saurav");
  const raised = activity.pullRequests.find((item) => item.number === 41);
  const merged = activity.pullRequests.find((item) => item.number === 15);
  const reviewed = activity.pullRequests.find((item) => item.number === 9);
  assert.equal(raised?.authoredByMe, true);
  assert.equal(merged?.mergedAt, "2026-11-29T06:00:00.000Z");
  assert.equal(reviewed?.reviewedByMeAt, "2026-11-29T08:00:00.000Z");
  assert.ok(requests.every((request) => request.authorization === "Bearer test-token"));
  assert.ok(requests.every((request) => !request.url.includes("test-token")));
});

function issue(number: number, title: string, createdAt: string, author = "saurav") {
  return {
    number,
    title,
    html_url: `https://github.com/acme/api/pull/${number}`,
    state: "open",
    created_at: createdAt,
    closed_at: null,
    user: { login: author },
    repository_url: "https://api.github.com/repos/acme/api",
  };
}
