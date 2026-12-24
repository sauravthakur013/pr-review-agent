import assert from "node:assert/strict";
import test from "node:test";
import { fetchGithubActivity } from "../src/hosts/github.js";
import { windowFor } from "../src/window.js";

const window = windowFor(new Date("2026-11-29T12:00:00.000Z"));

test("GitHub search keeps paging after page 3", async () => {
  const pages: number[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname === "/user") return json({ login: "saurav" });
    if (url.pathname === "/search/issues") {
      const page = Number(url.searchParams.get("page") ?? "1");
      pages.push(page);
      if (url.searchParams.get("q")?.includes("created:")) {
        if (page < 4) {
          return json({
            total_count: 151,
            items: Array.from({ length: 50 }, (_, index) => issue(page * 100 + index, `Raised ${page}-${index}`)),
          });
        }
        return json({ total_count: 151, items: [issue(999, "Raised last")] });
      }
      return json({ total_count: 0, items: [] });
    }
    return json({ message: `unexpected ${url}` }, 404);
  };

  const activity = await fetchGithubActivity({
    token: "test-token",
    source: "github personal",
    window,
    fetchImpl,
  });

  assert.ok(pages.includes(4));
  assert.equal(activity.pullRequests.filter((item) => item.authoredByMe).length, 151);
});

test("GitHub retries one temporary search failure", async () => {
  let searchCalls = 0;
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/user")) return json({ login: "saurav" });
    if (url.includes("/search/issues")) {
      searchCalls += 1;
      if (searchCalls === 1) return json({ message: "temporary" }, 503);
      return json({ total_count: 0, items: [] });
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
  assert.ok(searchCalls >= 5);
});

test("GitHub prints a clear rate-limit message", async () => {
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/user")) return json({ login: "saurav" });
    return json({ message: "rate limited" }, 429);
  };

  await assert.rejects(
    () =>
      fetchGithubActivity({
        token: "test-token",
        source: "github personal",
        window,
        fetchImpl,
      }),
    /GitHub rate limit\. Wait a few minutes and run the command again/,
  );
});

function issue(number: number, title: string) {
  return {
    number,
    title,
    html_url: `https://github.com/acme/api/pull/${number}`,
    state: "open",
    created_at: "2026-11-29T04:00:00.000Z",
    closed_at: null,
    user: { login: "saurav" },
    repository_url: "https://api.github.com/repos/acme/api",
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
