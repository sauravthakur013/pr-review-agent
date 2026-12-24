import { existsSync, readFileSync, writeFileSync } from "node:fs";

export const USAGE_LOG_PATH = "usage-log.json";

export type UsageDay = {
  date: string;
  raised: number;
  reviewed: number;
  merged: number;
  closed: number;
};

export function readUsageLog(path = USAGE_LOG_PATH): UsageDay[] {
  if (!existsSync(path)) return [];
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  if (!Array.isArray(parsed)) throw new Error("usage-log.json must be a list of daily counts");
  return parsed.map(assertUsageDay);
}

export function appendUsageDay(day: UsageDay, path = USAGE_LOG_PATH): UsageDay[] {
  const next = readUsageLog(path).filter((item) => item.date !== day.date);
  next.push(assertUsageDay(day));
  next.sort((left, right) => left.date.localeCompare(right.date));
  writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`);
  return next;
}

export function formatUsageLog(days: UsageDay[]): string {
  if (days.length === 0) return "No evening counts yet. Run npm run today in the evening.";
  const lines = ["Private evening counts. No repository names.", ""];
  for (const day of days) {
    lines.push(`${day.date}  raised ${day.raised}  reviewed ${day.reviewed}  merged ${day.merged}  closed ${day.closed}`);
  }
  lines.push("", `${days.length} evening${days.length === 1 ? "" : "s"} logged. Keep this for two weeks.`);
  return lines.join("\n");
}

function assertUsageDay(value: unknown): UsageDay {
  if (!value || typeof value !== "object") throw new Error("usage log row is invalid");
  const row = value as Record<string, unknown>;
  const date = String(row.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("usage log date must be YYYY-MM-DD");
  return {
    date,
    raised: count(row.raised),
    reviewed: count(row.reviewed),
    merged: count(row.merged),
    closed: count(row.closed),
  };
}

function count(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error("usage log counts must be whole numbers");
  }
  return value;
}
