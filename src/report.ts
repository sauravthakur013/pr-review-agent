import type { PullRequest, Report, Window } from "./types.js";
import { inWindow } from "./window.js";

export function dedupe(pullRequests: PullRequest[]): PullRequest[] {
  const map = new Map<string, PullRequest>();
  for (const pullRequest of pullRequests) {
    const key = `${pullRequest.source}:${pullRequest.repo}#${pullRequest.number}`;
    const previous = map.get(key);
    if (!previous) {
      map.set(key, { ...pullRequest });
      continue;
    }
    map.set(key, {
      ...previous,
      title: previous.title || pullRequest.title,
      url: previous.url || pullRequest.url,
      author: previous.author || pullRequest.author,
      authoredByMe: previous.authoredByMe || pullRequest.authoredByMe,
      state: previous.state === "merged" || pullRequest.state === "merged" ? "merged" : pullRequest.state,
      createdAt: previous.createdAt || pullRequest.createdAt,
      mergedAt: previous.mergedAt ?? pullRequest.mergedAt,
      closedAt: previous.closedAt ?? pullRequest.closedAt,
      reviewedByMeAt: previous.reviewedByMeAt ?? pullRequest.reviewedByMeAt,
    });
  }
  return [...map.values()];
}

function byTime(left: PullRequest, right: PullRequest): number {
  return left.createdAt.localeCompare(right.createdAt);
}

export function buildReport(pullRequests: PullRequest[], window: Window): Report {
  const unique = dedupe(pullRequests);
  const raised = unique.filter((pullRequest) => pullRequest.authoredByMe && inWindow(pullRequest.createdAt, window)).sort(byTime);
  const merged = unique.filter((pullRequest) => pullRequest.authoredByMe && inWindow(pullRequest.mergedAt, window)).sort(byTime);
  const reviewed = unique.filter((pullRequest) => !pullRequest.authoredByMe && inWindow(pullRequest.reviewedByMeAt, window)).sort(byTime);
  const closed = unique
    .filter((pullRequest) => pullRequest.authoredByMe && pullRequest.state === "closed" && !pullRequest.mergedAt && inWindow(pullRequest.closedAt, window))
    .sort(byTime);

  return {
    raised,
    reviewed,
    merged,
    closed,
    standup: standup({ raised, reviewed, merged }),
  };
}

function standup(counts: { raised: PullRequest[]; reviewed: PullRequest[]; merged: PullRequest[] }): string {
  const summary = `Raised ${counts.raised.length}, reviewed ${counts.reviewed.length}, merged ${counts.merged.length}.`;
  const titles = counts.merged.map((pullRequest) => pullRequest.title).slice(0, 3);
  if (titles.length === 0) return summary;
  return `${summary} Merged: ${titles.join("; ")}.`;
}

export function formatReport(report: Report, label: string): string {
  const lines = [`Progress for ${label} (Asia/Kolkata)`, ""];
  lines.push(`Raised: ${report.raised.length}`);
  lines.push(...formatLines(report.raised));
  lines.push("", `Reviewed: ${report.reviewed.length}`);
  lines.push(...formatLines(report.reviewed));
  lines.push("", `Merged: ${report.merged.length}`);
  lines.push(...formatLines(report.merged));
  if (report.closed.length > 0) {
    lines.push("", `Closed without merge: ${report.closed.length}`);
    lines.push(...formatLines(report.closed));
  }
  lines.push("", report.standup);
  return lines.join("\n");
}

function formatLines(pullRequests: PullRequest[]): string[] {
  if (pullRequests.length === 0) return ["  none"];
  return pullRequests.map((pullRequest) => `  ${pullRequest.source}  ${pullRequest.repo}  #${pullRequest.number}  ${pullRequest.title}`);
}
