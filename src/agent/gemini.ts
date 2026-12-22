export type GeminiPart = {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
  functionResponse?: { id?: string; name: string; response: Record<string, unknown> };
};

export type GeminiContent = {
  role: "user" | "model";
  parts: GeminiPart[];
};

export type Usage = {
  prompt: number;
  completion: number;
  total: number;
};

export type GeminiTurn = {
  content: GeminiContent;
  text: string;
  calls: { id?: string; name: string; args: Record<string, unknown> }[];
  usage: Usage;
};

export async function generateGeminiTurn(options: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  contents: GeminiContent[];
  tools: readonly unknown[];
}): Promise<GeminiTurn> {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${options.model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": options.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: options.systemPrompt }] },
      contents: options.contents,
      tools: [{ functionDeclarations: options.tools }],
      toolConfig: { functionCallingConfig: { mode: "AUTO" } },
    }),
    signal: AbortSignal.timeout(60000),
  });
  const body = (await response.json()) as {
    error?: { message?: string };
    candidates?: { content?: GeminiContent }[];
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
  };
  if (!response.ok) {
    throw new Error(body.error?.message || `Gemini request failed with HTTP ${response.status}`);
  }
  const content = body.candidates?.[0]?.content;
  if (!content) throw new Error("Gemini returned no answer");
  const parts = content.parts ?? [];
  const calls = parts
    .filter((part) => part.functionCall?.name)
    .map((part) => ({
      id: part.functionCall?.id,
      name: part.functionCall!.name,
      args: part.functionCall?.args ?? {},
    }));
  const text = parts
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join("\n")
    .trim();
  const usage = body.usageMetadata ?? {};
  return {
    content: { role: "model", parts },
    text,
    calls,
    usage: {
      prompt: usage.promptTokenCount ?? 0,
      completion: usage.candidatesTokenCount ?? 0,
      total: usage.totalTokenCount ?? 0,
    },
  };
}
