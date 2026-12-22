import { collectGithubActivity } from "./activity.js";
import { loadEnv } from "./env.js";
import { buildReport, formatReport } from "./report.js";
import { windowFor } from "./window.js";

loadEnv();

const since = readSince(process.argv.slice(2));
const window = windowFor(new Date(), since);

try {
  const activity = await collectGithubActivity(window);
  for (const login of activity.logins) console.error(`Read GitHub as ${login}`);
  console.log(formatReport(buildReport(activity.pullRequests, window), window.label));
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
