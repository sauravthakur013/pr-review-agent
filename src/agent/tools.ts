import { collectGithubActivity, collectOpenAuthoredPrs } from "../activity.js";
import { buildReport } from "../report.js";
import type { PullRequest, Window } from "../types.js";
import { windowFromArgs } from "../window.js";

export type ToolArgs = {
  date?: string;
  since?: string;
  repo?: string;
};

export type ToolResult = {
  window: string;
  count: number;
  items: CompactPr[];
  warnings: string[];
};

type CompactPr = {
  source: string;
  repo: string;
  number: number;
  title: string;
  state: string;
  createdAt: string;
  mergedAt: string | null;
  reviewedByMeAt: string | null;
};

const ITEM_CAP = 30;

export const TOOL_DECLARATIONS = [
  {
    name: "get_raised_prs",
    description: "Pull requests the user created in a date window. Default is today in Asia/Kolkata.",
    parameters: dateParams(),
  },
  {
    name: "get_merged_prs",
    description: "Pull requests the user authored that were merged in a date window. Default is today.",
    parameters: dateParams(),
  },
  {
    name: "get_reviews",
    description: "Pull requests written by someone else that the user reviewed in a date window. Default is today.",
    parameters: dateParams(),
  },
  {
    name: "get_open_prs",
    description: "Pull requests the user authored that are still open right now. Date arguments are ignored.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_activity_by_repo",
    description: "Raised, reviewed, and merged pull requests for one repository in a date window.",
    parameters: {
      type: "object",
      properties: {
        repo: { type: "string", description: "Repository name or owner/name, for example web or sample/web" },
        date: { type: "string", description: "One day, YYYY-MM-DD" },
        since: { type: "string", description: "Start day through today, YYYY-MM-DD" },
      },
      required: ["repo"],
    },
  },
  {
    name: "get_daily_activity",
    description: "Raised, reviewed, merged, and closed-without-merge counts for a date window. Default is today.",
    parameters: dateParams(),
  },
] as const;

function dateParams() {
  return {
    type: "object",
    properties: {
      date: { type: "string", description: "One day, YYYY-MM-DD. Overrides since." },
      since: { type: "string", description: "Start day through today, YYYY-MM-DD" },
    },
  };
}

export async function runTool(
  name: string,
  args: ToolArgs,
  now = new Date(),
  options: { fetchImpl?: typeof fetch } = {},
): Promise<ToolResult | DailyResult> {
  if (name === "get_open_prs") {
    const activity = await collectOpenAuthoredPrs({ fetchImpl: options.fetchImpl });
    return pack("open now", activity.pullRequests, activity.warnings);
  }

  const window = windowFromArgs(now, args);
  const activity = await collectGithubActivity(window, { fetchImpl: options.fetchImpl });
  const report = buildReport(activity.pullRequests, window);

  if (name === "get_raised_prs") return pack(window.label, report.raised, activity.warnings);
  if (name === "get_merged_prs") return pack(window.label, report.merged, activity.warnings);
  if (name === "get_reviews") return pack(window.label, report.reviewed, activity.warnings);
  if (name === "get_daily_activity") {
    return {
      window: window.label,
      raised: pack(window.label, report.raised, activity.warnings),
      reviewed: pack(window.label, report.reviewed, activity.warnings),
      merged: pack(window.label, report.merged, activity.warnings),
      closed: pack(window.label, report.closed, activity.warnings),
      standup: report.standup,
      warnings: activity.warnings,
    };
  }
  if (name === "get_activity_by_repo") {
    const needle = (args.repo ?? "").trim().toLowerCase();
    if (!needle) throw new Error("get_activity_by_repo needs a repo");
    const match = (pullRequest: PullRequest) => pullRequest.repo.toLowerCase().includes(needle);
    return {
      window: window.label,
      raised: pack(window.label, report.raised.filter(match), activity.warnings),
      reviewed: pack(window.label, report.reviewed.filter(match), activity.warnings),
      merged: pack(window.label, report.merged.filter(match), activity.warnings),
      closed: pack(window.label, report.closed.filter(match), activity.warnings),
      standup: `Filtered to repo matching ${args.repo}.`,
      warnings: activity.warnings,
    };
  }
  throw new Error(`Unknown tool: ${name}`);
}

export type DailyResult = {
  window: string;
  raised: ToolResult;
  reviewed: ToolResult;
  merged: ToolResult;
  closed: ToolResult;
  standup: string;
  warnings: string[];
};

function pack(window: string, pullRequests: PullRequest[], warnings: string[]): ToolResult {
  return {
    window,
    count: pullRequests.length,
    items: pullRequests.slice(0, ITEM_CAP).map(compact),
    warnings,
  };
}

function compact(pullRequest: PullRequest): CompactPr {
  return {
    source: pullRequest.source,
    repo: pullRequest.repo,
    number: pullRequest.number,
    title: pullRequest.title,
    state: pullRequest.state,
    createdAt: pullRequest.createdAt,
    mergedAt: pullRequest.mergedAt,
    reviewedByMeAt: pullRequest.reviewedByMeAt,
  };
}

export function verifiedLine(result: ToolResult | DailyResult): string {
  if ("count" in result) {
    return `Verified: ${result.count} in ${result.window}.`;
  }
  return `Verified: raised ${result.raised.count}, reviewed ${result.reviewed.count}, merged ${result.merged.count} in ${result.window}.`;
}
