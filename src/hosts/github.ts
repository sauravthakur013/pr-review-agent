import type { PullRequest, Window } from "../types.js";
import { inWindow, searchPadding } from "../window.js";

const API = "https://api.github.com";
const REVIEW_CAP = 50;

type SearchItem = {
  number: number;
  title: string;
  html_url: string;
  state: string;
  created_at: string;
  closed_at: string | null;
  user: { login: string } | null;
  repository_url: string;
};

type Review = {
  user: { login: string } | null;
  state: string;
  submitted_at: string | null;
};

type PullDetails = {
  merged_at: string | null;
  closed_at: string | null;
  user: { login: string } | null;
};

export type GithubActivity = {
  login: string;
  pullRequests: PullRequest[];
  warnings: string[];
};

export async function fetchGithubActivity(options: {
  token: string;
  source: string;
  window: Window;
  fetchImpl?: typeof fetch;
}): Promise<GithubActivity> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const headers = githubHeaders(options.token);
  const login = await fetchLogin(fetchImpl, headers);
  const padding = searchPadding(options.window);
  const warnings: string[] = [];

  const [created, merged, closed, reviewCandidates] = await Promise.all([
    searchIssues(fetchImpl, headers, `is:pr author:${login} created:${padding}`),
    searchIssues(fetchImpl, headers, `is:pr author:${login} is:merged merged:${padding}`),
    searchIssues(fetchImpl, headers, `is:pr author:${login} is:closed is:unmerged closed:${padding}`),
    searchIssues(fetchImpl, headers, `is:pr reviewed-by:${login} updated:${padding}`),
  ]);

  const records: PullRequest[] = [];
  for (const item of created) {
    records.push(toRecord(options.source, item, login, { authoredByMe: true }));
  }
  for (const item of merged) {
    const details = await fetchPull(fetchImpl, headers, item);
    records.push(
      toRecord(options.source, item, login, {
        authoredByMe: true,
        mergedAt: details.merged_at,
        closedAt: details.closed_at,
        state: "merged",
      }),
    );
  }
  for (const item of closed) {
    records.push(toRecord(options.source, item, login, { authoredByMe: true, state: "closed" }));
  }

  const candidates = reviewCandidates.filter((item) => item.user?.login !== login).slice(0, REVIEW_CAP);
  if (reviewCandidates.filter((item) => item.user?.login !== login).length > REVIEW_CAP) {
    warnings.push(`${options.source}: only the first ${REVIEW_CAP} review candidates were checked`);
  }
  for (const item of candidates) {
    const reviewedAt = await myReviewTime(fetchImpl, headers, item, login, options.window);
    if (!reviewedAt) continue;
    records.push(toRecord(options.source, item, login, { authoredByMe: false, reviewedByMeAt: reviewedAt }));
  }

  return { login, pullRequests: records, warnings };
}

export async function fetchOpenAuthoredPrs(options: {
  token: string;
  source: string;
  fetchImpl?: typeof fetch;
}): Promise<GithubActivity> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const headers = githubHeaders(options.token);
  const login = await fetchLogin(fetchImpl, headers);
  const open = await searchIssues(fetchImpl, headers, `is:pr author:${login} is:open`);
  return {
    login,
    pullRequests: open.map((item) => toRecord(options.source, item, login, { authoredByMe: true, state: "open" })),
    warnings: [],
  };
}

function githubHeaders(token: string): HeadersInit {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "User-Agent": "pr-progress-agent",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

async function fetchLogin(fetchImpl: typeof fetch, headers: HeadersInit): Promise<string> {
  const response = await fetchImpl(`${API}/user`, { headers, signal: AbortSignal.timeout(20000) });
  await assertOk(response, "GitHub user lookup");
  const body = (await response.json()) as { login?: string };
  if (!body.login) throw new Error("GitHub did not return a login for this token");
  return body.login;
}

async function searchIssues(fetchImpl: typeof fetch, headers: HeadersInit, query: string): Promise<SearchItem[]> {
  const items: SearchItem[] = [];
  for (let page = 1; page <= 3; page += 1) {
    const url = new URL(`${API}/search/issues`);
    url.searchParams.set("q", query);
    url.searchParams.set("per_page", "50");
    url.searchParams.set("page", String(page));
    const response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(20000) });
    await assertOk(response, "GitHub search");
    const body = (await response.json()) as { items?: SearchItem[]; total_count?: number };
    const pageItems = body.items ?? [];
    items.push(...pageItems);
    if (pageItems.length < 50 || items.length >= (body.total_count ?? 0)) break;
  }
  return items;
}

async function fetchPull(fetchImpl: typeof fetch, headers: HeadersInit, item: SearchItem): Promise<PullDetails> {
  const { owner, repo } = repoParts(item.repository_url);
  const response = await fetchImpl(`${API}/repos/${owner}/${repo}/pulls/${item.number}`, {
    headers,
    signal: AbortSignal.timeout(20000),
  });
  await assertOk(response, "GitHub pull request");
  return (await response.json()) as PullDetails;
}

async function myReviewTime(
  fetchImpl: typeof fetch,
  headers: HeadersInit,
  item: SearchItem,
  login: string,
  window: Window,
): Promise<string | null> {
  const { owner, repo } = repoParts(item.repository_url);
  const response = await fetchImpl(`${API}/repos/${owner}/${repo}/pulls/${item.number}/reviews?per_page=100`, {
    headers,
    signal: AbortSignal.timeout(20000),
  });
  await assertOk(response, "GitHub reviews");
  const reviews = (await response.json()) as Review[];
  const mine = reviews
    .filter((review) => review.user?.login === login && review.submitted_at && review.state !== "PENDING")
    .map((review) => review.submitted_at as string)
    .filter((submittedAt) => inWindow(submittedAt, window))
    .sort();
  return mine.at(-1) ?? null;
}

function toRecord(
  source: string,
  item: SearchItem,
  login: string,
  extra: Partial<PullRequest> & { authoredByMe: boolean },
): PullRequest {
  const { owner, repo } = repoParts(item.repository_url);
  return {
    source,
    repo: `${owner}/${repo}`,
    number: item.number,
    title: item.title,
    url: item.html_url,
    author: item.user?.login ?? login,
    authoredByMe: extra.authoredByMe,
    state: extra.state ?? (item.state === "closed" ? "closed" : "open"),
    createdAt: item.created_at,
    mergedAt: extra.mergedAt ?? null,
    closedAt: extra.closedAt ?? item.closed_at,
    reviewedByMeAt: extra.reviewedByMeAt ?? null,
  };
}

function repoParts(repositoryUrl: string): { owner: string; repo: string } {
  const parts = repositoryUrl.split("/");
  const repo = parts.at(-1);
  const owner = parts.at(-2);
  if (!owner || !repo) throw new Error(`Could not read the repository from ${repositoryUrl}`);
  return { owner, repo };
}

async function assertOk(response: Response, action: string): Promise<void> {
  if (response.ok) return;
  if (response.status === 401) {
    throw new Error(`${action} was rejected. The token is missing, expired, or not authorized for this organization.`);
  }
  if (response.status === 403 || response.status === 429) {
    throw new Error(`${action} hit a GitHub rate limit. Wait a few minutes and run the command again.`);
  }
  throw new Error(`${action} failed with HTTP ${response.status}.`);
}
