import { collectGithubActivity } from "./activity.js";
import { loadEnv } from "./env.js";
import { buildReport, formatReport } from "./report.js";
import { appendUsageDay } from "./usageLog.js";
import { calendarDay, windowFor } from "./window.js";

loadEnv();

const since = readSince(process.argv.slice(2));
const window = windowFor(new Date(), since);

try {
  const activity = await collectGithubActivity(window);
  for (const login of activity.logins) console.error(`Read GitHub as ${login}`);
  const report = buildReport(activity.pullRequests, window);
  console.log(formatReport(report, window.label));
  if (!since) {
    appendUsageDay({
      date: calendarDay(new Date()),
      raised: report.raised.length,
      reviewed: report.reviewed.length,
      merged: report.merged.length,
      closed: report.closed.length,
    });
    console.error("Saved private count log for today. No repository names.");
  }
  if (activity.warnings.length > 0) {
    console.log("");
    for (const warning of activity.warnings) console.log(`Note: ${warning}`);
  }
} catch (error) {
  const message = error instanceof Error ? error.message : "Unknown error";
  console.log(message);
  process.exitCode = 1;
}

function readSince(args: string[]): string | undefined {
  const index = args.indexOf("--since");
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value) throw new Error("--since needs a date, for example --since 2026-11-23");
  return value;
}
