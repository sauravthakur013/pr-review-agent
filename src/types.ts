export type PullRequestState = "open" | "merged" | "closed";

export type PullRequest = {
  source: string;
  repo: string;
  number: number;
  title: string;
  url: string;
  author: string;
  authoredByMe: boolean;
  state: PullRequestState;
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  reviewedByMeAt: string | null;
};

export type Window = {
  start: Date;
  end: Date;
  label: string;
};

export type Report = {
  raised: PullRequest[];
  reviewed: PullRequest[];
  merged: PullRequest[];
  closed: PullRequest[];
  standup: string;
};
