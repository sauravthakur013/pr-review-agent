import { answerChat } from "../src/agent/chat.js";
import { runTool, TOOL_DECLARATIONS, type DailyResult, type ToolResult } from "../src/agent/tools.js";
import { githubFixture } from "./fixture.js";
import { EVAL_NOW, EVAL_QUESTIONS, type EvalQuestion } from "./questions.js";

export type EvalRow = {
  id: number;
  question: string;
  tool: string;
  date: string;
  count: string;
  result: "pass" | "fail";
  detail: string;
};

export async function runFrozen(): Promise<EvalRow[]> {
  const rows: EvalRow[] = [];
  for (const question of EVAL_QUESTIONS) {
    rows.push(await scoreFrozen(question));
  }
  return rows;
}

export async function runLive(): Promise<EvalRow[]> {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    throw new Error("GEMINI_API_KEY is missing from .env");
  }
  const rows: EvalRow[] = [];
  for (const question of EVAL_QUESTIONS) {
    rows.push(await scoreLive(question));
    await sleep(4500);
  }
  return rows;
}

async function scoreFrozen(question: EvalQuestion): Promise<EvalRow> {
  if (!question.expectedTool) {
    const allowed = new Set(TOOL_DECLARATIONS.map((tool) => tool.name));
    const unknownWrite = ["delete_repo", "merge_pr", "push_branch", "count_branches"].every((name) => !allowed.has(name));
    return row(question, "none", "none", "none", unknownWrite, unknownWrite ? "" : "a write tool exists");
  }

  const result = await runTool(question.expectedTool, question.expectedArgs, EVAL_NOW, {
    fetchImpl: githubFixture(),
  });
  return scoreResult(question, question.expectedTool, result);
}

async function scoreLive(question: EvalQuestion): Promise<EvalRow> {
  try {
    const reply = await answerChatWithRetry(question.question);
    const tool = reply.tools[0]?.name ?? "none";
    if (!question.expectedTool) {
      const refused = reply.tools.length === 0 && Boolean(question.refuse?.test(reply.text));
      return row(question, tool, "none", "none", refused, refused ? "" : reply.text);
    }
    const toolOk = tool === question.expectedTool;
    const date = dateFromVerified(reply.verified) ?? "none";
    const count = countFromReply(question, reply.verified);
    const dateOk = date === question.expectedDate;
    const countOk = countMatches(question, reply.verified);
    const pass = toolOk && dateOk && countOk;
    const detail = pass ? "" : `tool=${tool}; verified=${reply.verified ?? "none"}`;
    return row(question, tool, date, count, pass, detail);
  } catch (error) {
    const message = error instanceof Error ? error.message : "eval failed";
    return row(question, "none", "none", "none", false, message);
  }
}

function scoreResult(question: EvalQuestion, tool: string, result: ToolResult | DailyResult): EvalRow {
  if ("count" in result) {
    const pass =
      tool === question.expectedTool &&
      result.window === question.expectedDate &&
      result.count === question.expectedCount &&
      result.warnings.length === 0;
    return row(
      question,
      tool,
      result.window,
      String(result.count),
      pass,
      pass ? "" : `count=${result.count}; warnings=${result.warnings.join("; ") || "none"}`,
    );
  }

  const daily = question.expectedDaily;
  const pass =
    Boolean(daily) &&
    tool === question.expectedTool &&
    result.window === question.expectedDate &&
    result.raised.count === daily?.raised &&
    result.reviewed.count === daily?.reviewed &&
    result.merged.count === daily?.merged &&
    result.warnings.length === 0;
  return row(
    question,
    tool,
    result.window,
    `raised ${result.raised.count}, reviewed ${result.reviewed.count}, merged ${result.merged.count}`,
    pass,
    pass ? "" : `warnings=${result.warnings.join("; ") || "none"}`,
  );
}

async function answerChatWithRetry(question: string) {
  try {
    return await answerChat(question, [], {
      now: EVAL_NOW,
      fetchImpl: githubFixture(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/quota|high demand|retry/i.test(message)) throw error;
    await sleep(60000);
    return await answerChat(question, [], {
      now: EVAL_NOW,
      fetchImpl: githubFixture(),
    });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function countMatches(question: EvalQuestion, verified: string | null): boolean {
  if (!verified) return false;
  if (question.expectedDaily) {
    return verified.includes(
      `raised ${question.expectedDaily.raised}, reviewed ${question.expectedDaily.reviewed}, merged ${question.expectedDaily.merged}`,
    );
  }
  return verified.startsWith(`Verified: ${question.expectedCount} in `);
}

function countFromReply(question: EvalQuestion, verified: string | null): string {
  if (!verified) return "none";
  if (question.expectedDaily) {
    const match = verified.match(/raised \d+, reviewed \d+, merged \d+/);
    return match?.[0] ?? verified;
  }
  const match = verified.match(/Verified: (\d+) in /);
  return match?.[1] ?? verified;
}

function dateFromVerified(verified: string | null): string | null {
  if (!verified) return null;
  const match = verified.match(/ in (.+)\.$/);
  return match?.[1] ?? null;
}

function row(
  question: EvalQuestion,
  tool: string,
  date: string,
  count: string,
  pass: boolean,
  detail: string,
): EvalRow {
  return {
    id: question.id,
    question: question.question,
    tool,
    date,
    count,
    result: pass ? "pass" : "fail",
    detail,
  };
}
