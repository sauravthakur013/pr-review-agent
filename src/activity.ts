import { fetchGithubActivity, fetchOpenAuthoredPrs } from "./hosts/github.js";
import type { PullRequest, Window } from "./types.js";

export type ActivityResult = {
  pullRequests: PullRequest[];
  warnings: string[];
  logins: string[];
};

export type ActivityOptions = {
  fetchImpl?: typeof fetch;
};

function accounts(): { token: string; source: string }[] {
  return [
    { token: process.env.GITHUB_TOKEN, source: "github personal" },
    { token: process.env.GITHUB_WORK_TOKEN, source: "github work" },
  ].filter((account): account is { token: string; source: string } => Boolean(account.token));
}

export async function collectGithubActivity(window: Window, options: ActivityOptions = {}): Promise<ActivityResult> {
  const connected = accounts();
  if (connected.length === 0) {
    throw new Error("No GitHub token yet. Put GITHUB_TOKEN or GITHUB_WORK_TOKEN in .env.");
  }
  const pullRequests: PullRequest[] = [];
  const warnings: string[] = [];
  const logins: string[] = [];
  for (const account of connected) {
    try {
      const activity = await fetchGithubActivity({
        token: account.token,
        source: account.source,
        window,
        fetchImpl: options.fetchImpl,
      });
      pullRequests.push(...activity.pullRequests);
      warnings.push(...activity.warnings);
      logins.push(`${activity.login} (${account.source})`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown GitHub error";
      warnings.push(`${account.source}: ${message}`);
    }
  }
  if (logins.length === 0 && warnings.length > 0) {
    throw new Error(warnings.join(" "));
  }
  return { pullRequests, warnings, logins };
}

export async function collectOpenAuthoredPrs(options: ActivityOptions = {}): Promise<ActivityResult> {
  const connected = accounts();
  if (connected.length === 0) {
    throw new Error("No GitHub token yet. Put GITHUB_TOKEN or GITHUB_WORK_TOKEN in .env.");
  }
  const pullRequests: PullRequest[] = [];
  const warnings: string[] = [];
  const logins: string[] = [];
  for (const account of connected) {
    try {
      const activity = await fetchOpenAuthoredPrs({
        token: account.token,
        source: account.source,
        fetchImpl: options.fetchImpl,
      });
      pullRequests.push(...activity.pullRequests);
      logins.push(`${activity.login} (${account.source})`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown GitHub error";
      warnings.push(`${account.source}: ${message}`);
    }
  }
  if (logins.length === 0 && warnings.length > 0) {
    throw new Error(warnings.join(" "));
  }
  return { pullRequests, warnings, logins };
}
