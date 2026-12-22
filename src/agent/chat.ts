import { generateGeminiTurn, type GeminiContent, type Usage } from "./gemini.js";
import { SYSTEM_PROMPT } from "./systemPrompt.js";
import { runTool, TOOL_DECLARATIONS, verifiedLine, type ToolArgs } from "./tools.js";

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
};

export async function answerChat(message: string, history: ChatMessage[]): Promise<ChatReply> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is missing from .env");
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  const contents: GeminiContent[] = history.slice(-HISTORY_CAP).map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.text }],
  }));
  contents.push({ role: "user", parts: [{ text: message }] });

  const tools: { name: string; args: Record<string, unknown> }[] = [];
  const usage: Usage = { prompt: 0, completion: 0, total: 0 };
  let verified: string | null = null;
  let toolCalls = 0;

  for (let step = 0; step < MAX_TOOL_CALLS + 1; step += 1) {
    const turn = await generateGeminiTurn({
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
      return {
        text: verified ? `${text}\n\n${verified}` : text,
        tools,
        usage,
        verified,
      };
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
        const result = await runTool(call.name, call.args as ToolArgs);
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

  return {
    text: verified ? `I stopped after the tool limit.\n\n${verified}` : "I stopped after the tool limit.",
    tools,
    usage,
    verified,
  };
}
