import { loadEnv } from "../src/env.js";
import { EVAL_NOW } from "./questions.js";
import { runFrozen, runLive, type EvalRow } from "./score.js";

const live = process.argv.includes("--live");

if (live) loadEnv();

const previous = {
  GITHUB_TOKEN: process.env.GITHUB_TOKEN,
  GITHUB_WORK_TOKEN: process.env.GITHUB_WORK_TOKEN,
};

process.env.GITHUB_TOKEN = "eval-token";
delete process.env.GITHUB_WORK_TOKEN;

try {
  const rows = live ? await runLive() : await runFrozen();
  printTable(rows, live);
  const passed = rows.filter((row) => row.result === "pass").length;
  console.log("");
  console.log(`${passed}/${rows.length} passed`);
  if (passed !== rows.length) process.exitCode = 1;
} finally {
  restoreEnv("GITHUB_TOKEN", previous.GITHUB_TOKEN);
  restoreEnv("GITHUB_WORK_TOKEN", previous.GITHUB_WORK_TOKEN);
}

function printTable(rows: EvalRow[], liveMode: boolean): void {
  console.log(`Eval mode: ${liveMode ? "live Gemini" : "frozen tools"}`);
  console.log(`Frozen clock: ${EVAL_NOW.toISOString()} (Asia/Kolkata day 2026-11-29)`);
  console.log("");
  console.log("| # | Question | Tool | Date | Count | Result |");
  console.log("|---|---|---|---|---|---|");
  for (const item of rows) {
    console.log(`| ${item.id} | ${item.question} | ${item.tool} | ${item.date} | ${item.count} | ${item.result} |`);
    if (item.detail) console.log(`|  | ${item.detail} |  |  |  |  |`);
  }
}

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
