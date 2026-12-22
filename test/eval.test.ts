import assert from "node:assert/strict";
import test from "node:test";
import { runFrozen } from "../eval/score.js";
import { EVAL_QUESTIONS } from "../eval/questions.js";

test("the evaluation set has exactly 15 frozen questions", () => {
  assert.equal(EVAL_QUESTIONS.length, 15);
});

test("the frozen evaluation set matches the expected tool, date, and count", async () => {
  const previous = {
    GITHUB_TOKEN: process.env.GITHUB_TOKEN,
    GITHUB_WORK_TOKEN: process.env.GITHUB_WORK_TOKEN,
  };
  process.env.GITHUB_TOKEN = "eval-token";
  delete process.env.GITHUB_WORK_TOKEN;
  try {
    const rows = await runFrozen();
    const failed = rows.filter((row) => row.result === "fail");
    assert.deepEqual(
      failed.map((row) => `${row.id}: ${row.detail || row.question}`),
      [],
    );
    assert.equal(rows.length, 15);
  } finally {
    restoreEnv("GITHUB_TOKEN", previous.GITHUB_TOKEN);
    restoreEnv("GITHUB_WORK_TOKEN", previous.GITHUB_WORK_TOKEN);
  }
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
