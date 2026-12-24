import { generateGeminiTurn, type GeminiContent, type GeminiTurn, type Usage } from "./gemini.js";
import { SYSTEM_PROMPT } from "./systemPrompt.js";
import { runTool, TOOL_DECLARATIONS, verifiedLine, type DailyResult, type ToolArgs, type ToolResult } from "./tools.js";

const MAX_TOOL_CALLS = 4;
const HISTORY_CAP = 8;

export type ChatMessage = {
  role: "user" | "assistant";
  text: string;
};

export type ChatReply = {
  text: string;
  tools: { name: string; args: Record<string, unknown> }[];
  usage: Usage;
  verified: string | null;
  durationMs: number;
  countMatched: boolean | null;
};

export type ChatDeps = {
  generateTurn?: (options: {
    apiKey: string;
    model: string;
    systemPrompt: string;
    contents: GeminiContent[];
    tools: readonly unknown[];
  }) => Promise<GeminiTurn>;
  fetchImpl?: typeof fetch;
  now?: Date;
};

export async function answerChat(message: string, history: ChatMessage[], deps: ChatDeps = {}): Promise<ChatReply> {
  const started = Date.now();
  const generateTurn = deps.generateTurn ?? generateGeminiTurn;
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  if (!deps.generateTurn && !apiKey) throw new Error("GEMINI_API_KEY is missing from .env");
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const now = deps.now ?? new Date();

  const contents: GeminiContent[] = history.slice(-HISTORY_CAP).map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.text }],
  }));
  contents.push({ role: "user", parts: [{ text: message }] });

  const tools: { name: string; args: Record<string, unknown> }[] = [];
  const usage: Usage = { prompt: 0, completion: 0, total: 0 };
  let verified: string | null = null;
  let lastResult: ToolResult | DailyResult | null = null;
  let toolCalls = 0;

  for (let step = 0; step < MAX_TOOL_CALLS + 1; step += 1) {
    const turn = await generateTurn({
      apiKey,
      model,
      systemPrompt: SYSTEM_PROMPT,
      contents,
      tools: TOOL_DECLARATIONS,
    });
    usage.prompt += turn.usage.prompt;
    usage.completion += turn.usage.completion;
    usage.total += turn.usage.total;

    if (turn.calls.length === 0) {
      const text = turn.text || "I could not produce an answer.";
      return reply(finishReply(text, verified, lastResult), tools, usage, verified, started, text, lastResult);
    }

    contents.push(turn.content);
    const responses = [];
    for (const call of turn.calls) {
      toolCalls += 1;
      if (toolCalls > MAX_TOOL_CALLS) {
        responses.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { error: "Tool call limit reached. Answer from the results you already have." },
          },
        });
        continue;
      }
      tools.push({ name: call.name, args: call.args });
      try {
        const result = await runTool(call.name, call.args as ToolArgs, now, { fetchImpl: deps.fetchImpl });
        lastResult = result;
        verified = verifiedLine(result);
        responses.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { result },
          },
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Tool failed";
        responses.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { error: errorMessage },
          },
        });
      }
    }
    contents.push({ role: "user", parts: responses });
  }

  return reply(
    finishReply("I stopped after the tool limit.", verified, lastResult),
    tools,
    usage,
    verified,
    started,
    "I stopped after the tool limit.",
    lastResult,
  );
}

function reply(
  text: string,
  tools: ChatReply["tools"],
  usage: Usage,
  verified: string | null,
  started: number,
  modelText: string,
  result: ToolResult | DailyResult | null,
): ChatReply {
  return {
    text,
    tools,
    usage,
    verified,
    durationMs: Date.now() - started,
    countMatched: countMatched(modelText, result),
  };
}

export function countMatched(modelText: string, result: ToolResult | DailyResult | null): boolean | null {
  if (!result) return null;
  return correctModelCount(modelText, result) === modelText;
}

export function correctModelCount(text: string, result: ToolResult | DailyResult | null): string {
  if (!result) return text;
  if ("count" in result) {
    const count = String(result.count);
    return text
      .replace(/\b\d+\b(?=\s+(?:pull requests?|prs?|reviews?)\b)/gi, count)
      .replace(/\b((?:you\s+)?(?:merged|raised|reviewed)|counted|count(?:\s+is)?)\s+\d+\b/gi, `$1 ${count}`);
  }
  return text
    .replace(/\braised\s+\d+\b/gi, `raised ${result.raised.count}`)
    .replace(/\breviewed\s+\d+\b/gi, `reviewed ${result.reviewed.count}`)
    .replace(/\bmerged\s+\d+\b/gi, `merged ${result.merged.count}`);
}

function finishReply(text: string, verified: string | null, result: ToolResult | DailyResult | null): string {
  const corrected = correctModelCount(text, result);
  return verified ? `${corrected}\n\n${verified}` : corrected;
}
