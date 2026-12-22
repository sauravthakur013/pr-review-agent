import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { loadEnv } from "./env.js";
import { answerChat, type ChatMessage } from "./agent/chat.js";

loadEnv();

const port = 8787;
const html = await readFile(new URL("./ui/chat.html", import.meta.url), "utf8");

const server = createServer(async (request, response) => {
  try {
    if (request.method === "GET" && request.url === "/") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(html);
      return;
    }
    if (request.method === "POST" && request.url === "/api/chat") {
      const body = JSON.parse(await readBody(request)) as { message?: string; history?: ChatMessage[] };
      const message = body.message?.trim();
      if (!message) {
        writeJson(response, 400, { error: "Type a question first." });
        return;
      }
      const reply = await answerChat(message, Array.isArray(body.history) ? body.history : []);
      writeJson(response, 200, reply);
      return;
    }
    writeJson(response, 404, { error: "Not found" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat failed";
    writeJson(response, 500, { error: message });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Chat is on http://127.0.0.1:${port}`);
});

function writeJson(response: import("node:http").ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

function readBody(request: import("node:http").IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk) => chunks.push(chunk as Buffer));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}
