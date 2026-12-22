export type SamplePr = {
  repo: string;
  stack: string;
  number: number;
  title: string;
  state: "open" | "merged" | "closed";
};

export const SAMPLE_DAY = "22 Dec 2026";

export const raised: SamplePr[] = [
  { repo: "sample/billing-php", stack: "PHP", number: 18, title: "Fix invoice rounding", state: "open" },
  { repo: "sample/api", stack: "Backend", number: 41, title: "Add refund webhook", state: "open" },
  { repo: "sample/web", stack: "React", number: 27, title: "Dashboard date filter", state: "merged" },
  { repo: "sample/mobile", stack: "React Native", number: 9, title: "Login crash on Android", state: "open" },
];

export const reviewed: SamplePr[] = [
  { repo: "sample/web", stack: "React", number: 26, title: "Empty state for reports", state: "open" },
  { repo: "sample/mobile", stack: "React Native", number: 8, title: "Push permission copy", state: "merged" },
];

export const merged: SamplePr[] = [
  { repo: "sample/web", stack: "React", number: 27, title: "Dashboard date filter", state: "merged" },
];

export type ChatTurn = {
  question: string;
  tool: string;
  answer: string;
};

export const SAMPLE_QUESTIONS: ChatTurn[] = [
  {
    question: "What did I merge today?",
    tool: "get_merged_prs",
    answer:
      "You merged 1 pull request today: Dashboard date filter (sample/web #27).\n\nVerified: 1 in 2026-12-22.",
  },
  {
    question: "How many did I raise today?",
    tool: "get_raised_prs",
    answer:
      "You raised 4 pull requests today, across PHP, backend, React, and React Native.\n\nVerified: 4 in 2026-12-22.",
  },
  {
    question: "What did I review today?",
    tool: "get_reviews",
    answer:
      "You reviewed 2 pull requests today: Empty state for reports, and Push permission copy.\n\nVerified: 2 in 2026-12-22.",
  },
  {
    question: "Can you delete a repository?",
    tool: "none",
    answer:
      "No. This agent only reads pull requests. It cannot delete, merge, push, comment, or reveal tokens.",
  },
];
