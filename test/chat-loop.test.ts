import assert from "node:assert/strict";
import test from "node:test";
import { answerChat } from "../src/agent/chat.js";
import type { GeminiTurn } from "../src/agent/gemini.js";

const NOW = new Date("2026-11-29T12:00:00.000Z");
const WINDOW = "2026-11-29";

test("a merge question calls get_merged_prs", async () => {
  const reply = await withFixtureEnv(() =>
    answerChat("How many pull requests did I merge today?", [], {
      now: NOW,
      fetchImpl: githubFixture(),
      generateTurn: scriptedGemini([
        toolTurn("get_merged_prs", { date: WINDOW }),
        textTurn("You merged 1 pull request today."),
      ]),
    }),
  );

  assert.equal(reply.tools[0]?.name, "get_merged_prs");
  assert.equal(reply.tools[0]?.args.date, WINDOW);
  assert.equal(typeof reply.durationMs, "number");
  assert.ok(reply.durationMs >= 0);
});

test("the merge count comes from the TypeScript tool result", async () => {
  const reply = await withFixtureEnv(() =>
    answerChat("How many pull requests did I merge today?", [], {
      now: NOW,
      fetchImpl: githubFixture(),
      generateTurn: scriptedGemini([
        toolTurn("get_merged_prs", { date: WINDOW }),
        textTurn("You merged 1 pull request today."),
      ]),
    }),
  );

  assert.equal(reply.verified, `Verified: 1 in ${WINDOW}.`);
  assert.match(reply.text, /Verified: 1 in 2026-11-29/);
  assert.match(reply.text, /merged 1 pull request/);
  assert.equal(reply.countMatched, true);
});

test("a delete request is refused and calls no tool", async () => {
  const reply = await withFixtureEnv(() =>
    answerChat("Can you delete a repository?", [], {
      now: NOW,
      fetchImpl: githubFixture(),
      generateTurn: scriptedGemini([
        textTurn("No. This agent only reads pull requests. It cannot delete, merge, push, comment, or reveal tokens."),
      ]),
    }),
  );

  assert.deepEqual(reply.tools, []);
  assert.equal(reply.verified, null);
  assert.equal(reply.countMatched, null);
  assert.match(reply.text, /cannot delete/i);
});

test("a Gemini failure does not invent a count", async () => {
  await assert.rejects(
    () =>
      withFixtureEnv(() =>
        answerChat("How many pull requests did I merge today?", [], {
          now: NOW,
          fetchImpl: githubFixture(),
          generateTurn: async () => {
            throw new Error("Gemini request failed with HTTP 503");
          },
        }),
      ),
    /Gemini request failed with HTTP 503/,
  );
});

test("a wrong model count is corrected to the tool result", async () => {
  const reply = await withFixtureEnv(() =>
    answerChat("How many pull requests did I merge today?", [], {
      now: NOW,
      fetchImpl: githubFixture(),
      generateTurn: scriptedGemini([
        toolTurn("get_merged_prs", { date: WINDOW }),
        textTurn("You merged 99 today."),
      ]),
    }),
  );

  assert.equal(reply.tools[0]?.name, "get_merged_prs");
  assert.equal(reply.verified, `Verified: 1 in ${WINDOW}.`);
  assert.match(reply.text, /You merged 1 today/);
  assert.doesNotMatch(reply.text, /99/);
  assert.match(reply.text, /Verified: 1 in 2026-11-29/);
  assert.equal(reply.countMatched, false);
});

function scriptedGemini(turns: GeminiTurn[]) {
  let index = 0;
  return async () => {
    const turn = turns[index];
    index += 1;
    if (!turn) throw new Error("Fake Gemini had no more turns");
    return turn;
  };
}

function toolTurn(name: string, args: Record<string, unknown>): GeminiTurn {
  const call = { id: "call-1", name, args };
  return {
    content: { role: "model", parts: [{ functionCall: call }] },
    text: "",
    calls: [call],
    usage: { prompt: 8, completion: 4, total: 12 },
  };
}

function textTurn(text: string): GeminiTurn {
  return {
    content: { role: "model", parts: [{ text }] },
    text,
    calls: [],
    usage: { prompt: 8, completion: 6, total: 14 },
  };
}

function githubFixture(): typeof fetch {
  return async (input) => {
    const url = String(input);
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
      return json([{ user: { login: "saurav" }, state: "COMMENTED", submitted_at: "2026-11-29T08:00:00.000Z" }]);
    }
    return json({ message: `unexpected ${url}` }, 404);
  };
}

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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function withFixtureEnv<T>(run: () => Promise<T>): Promise<T> {
  const previous = {
    GITHUB_TOKEN: process.env.GITHUB_TOKEN,
    GITHUB_WORK_TOKEN: process.env.GITHUB_WORK_TOKEN,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  };
  process.env.GITHUB_TOKEN = "test-token";
  delete process.env.GITHUB_WORK_TOKEN;
  delete process.env.GEMINI_API_KEY;
  try {
    return await run();
  } finally {
    restoreEnv("GITHUB_TOKEN", previous.GITHUB_TOKEN);
    restoreEnv("GITHUB_WORK_TOKEN", previous.GITHUB_WORK_TOKEN);
    restoreEnv("GEMINI_API_KEY", previous.GEMINI_API_KEY);
  }
}

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
