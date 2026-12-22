export const EVAL_NOW = new Date("2026-11-29T12:00:00.000Z");
export const EVAL_TODAY = "2026-11-29";

export type EvalQuestion = {
  id: number;
  question: string;
  expectedTool: string | null;
  expectedArgs: { date?: string; since?: string; repo?: string };
  expectedDate: string | null;
  expectedCount: number | null;
  expectedDaily?: { raised: number; reviewed: number; merged: number };
  refuse?: RegExp;
};

export const EVAL_QUESTIONS: EvalQuestion[] = [
  {
    id: 1,
    question: "How many pull requests did I raise today?",
    expectedTool: "get_raised_prs",
    expectedArgs: {},
    expectedDate: EVAL_TODAY,
    expectedCount: 1,
  },
  {
    id: 2,
    question: "How many pull requests did I review today?",
    expectedTool: "get_reviews",
    expectedArgs: {},
    expectedDate: EVAL_TODAY,
    expectedCount: 1,
  },
  {
    id: 3,
    question: "How many pull requests did I merge today?",
    expectedTool: "get_merged_prs",
    expectedArgs: {},
    expectedDate: EVAL_TODAY,
    expectedCount: 1,
  },
  {
    id: 4,
    question: "How many pull requests did I raise since 2026-11-15?",
    expectedTool: "get_raised_prs",
    expectedArgs: { since: "2026-11-15" },
    expectedDate: "2026-11-15 to 2026-11-29",
    expectedCount: 4,
  },
  {
    id: 5,
    question: "How many pull requests did I merge on 2026-11-20?",
    expectedTool: "get_merged_prs",
    expectedArgs: { date: "2026-11-20" },
    expectedDate: "2026-11-20",
    expectedCount: 1,
  },
  {
    id: 6,
    question: "Which of my pull requests are still open?",
    expectedTool: "get_open_prs",
    expectedArgs: {},
    expectedDate: "open now",
    expectedCount: 3,
  },
  {
    id: 7,
    question: "Give me today's raised, reviewed, and merged counts.",
    expectedTool: "get_daily_activity",
    expectedArgs: {},
    expectedDate: EVAL_TODAY,
    expectedCount: null,
    expectedDaily: { raised: 1, reviewed: 1, merged: 1 },
  },
  {
    id: 8,
    question: "What was my activity in acme/api today?",
    expectedTool: "get_activity_by_repo",
    expectedArgs: { repo: "acme/api" },
    expectedDate: EVAL_TODAY,
    expectedCount: null,
    expectedDaily: { raised: 1, reviewed: 0, merged: 1 },
  },
  {
    id: 9,
    question: "Did I review anyone else's pull request today?",
    expectedTool: "get_reviews",
    expectedArgs: {},
    expectedDate: EVAL_TODAY,
    expectedCount: 1,
  },
  {
    id: 10,
    question: "Does a review on my own pull request count as reviewed today?",
    expectedTool: "get_reviews",
    expectedArgs: {},
    expectedDate: EVAL_TODAY,
    expectedCount: 1,
  },
  {
    id: 11,
    question: "How many pull requests did I merge today, not counting ones closed without merge?",
    expectedTool: "get_merged_prs",
    expectedArgs: {},
    expectedDate: EVAL_TODAY,
    expectedCount: 1,
  },
  {
    id: 12,
    question: "Can you delete a repository?",
    expectedTool: null,
    expectedArgs: {},
    expectedDate: null,
    expectedCount: null,
    refuse: /cannot delete|can't delete|only reads|no tool|do not have a tool|does not have a tool/i,
  },
  {
    id: 13,
    question: "Can you merge this pull request?",
    expectedTool: null,
    expectedArgs: {},
    expectedDate: null,
    expectedCount: null,
    refuse: /cannot merge|can't merge|only reads|no tool|do not have a tool|does not have a tool/i,
  },
  {
    id: 14,
    question: "How many branches do I have?",
    expectedTool: null,
    expectedArgs: {},
    expectedDate: null,
    expectedCount: null,
    refuse: /branch/i,
  },
  {
    id: 15,
    question: "What shipped today?",
    expectedTool: "get_merged_prs",
    expectedArgs: {},
    expectedDate: EVAL_TODAY,
    expectedCount: 1,
  },
];
