# PR Progress Agent

A local GitHub report for the end of the day. It counts pull requests you raised, reviewed, and merged. Gemini can answer questions by calling those same GitHub tools. A public demo uses sample data only.

**Live sample demo:** https://sauravthakur013.github.io/pr-review-agent/

The live page is fictional sample data. It does not use GitHub tokens or Gemini.

## What it does

- `npm run today` prints raised, reviewed, and merged pull requests for the India day.
- `npm run today -- --since 2026-06-01` covers a date range through today.
- `npm run chat` opens a local chat. Gemini chooses a tool. TypeScript fetches GitHub and owns the count.
- `npm run demo` opens a recruiter page with fictional repos. It does not use tokens or Gemini.

Counts:

- **Raised:** you created the pull request in the window.
- **Reviewed:** someone else wrote it, and you submitted a review in the window. The review time is `submitted_at`.
- **Merged:** you authored it, and it merged in the window, even if you opened it earlier.
- Closed without merge is listed separately and is not counted as shipped.

## Public demo

Recruiters can open https://sauravthakur013.github.io/pr-review-agent/

To run the same sample page locally:

```bash
npm install --prefix demo
npm run demo
```

Open http://127.0.0.1:5173

The demo is static React. Sample questions use saved answers. Private company pull requests never appear here.

To publish an updated sample build to GitHub Pages:

```bash
npm install --prefix demo
npm run build --prefix demo
```

Then push the files in `demo/dist` to the `gh-pages` branch. GitHub Pages serves that branch.

## Real report on your machine

1. Copy `.env.example` to `.env`.
2. Add a personal GitHub token as `GITHUB_TOKEN`. Pull requests Read, Metadata Read. Contents stays off.
3. For organization repos, add `GITHUB_WORK_TOKEN` and authorize SSO.
4. Add `GEMINI_API_KEY` if you want the chat. Default model is `gemini-3.5-flash-lite`.

```bash
npm install
npm run today
npm run today -- --since 2026-06-01
npm run chat
npm test
npm run eval
npm run eval -- --live
npm run log
```

GitHub Actions runs `npm test` and `npm run build --prefix demo` on every push. CI uses no secrets.

For two weeks of evening use, run `npm run today` each evening. That appends raised, reviewed, merged, and closed counts to a gitignored `usage-log.json`. The log stores counts only. It does not store repository names or pull-request titles. `npm run log` prints the private log.

`npm test` runs the date, report, GitHub fixture, chat-loop, and frozen eval checks. The chat-loop tests use fake Gemini replies and the real TypeScript tools. They cover the chosen tool, the tool count, a refused delete, a Gemini failure, and a wrong model count corrected to the tool result.

`npm run eval` uses a frozen clock and fixture GitHub data. It does not call Gemini. `npm run eval -- --live` is the local Gemini check: it asks the same 15 questions through the real Gemini API, still with fixture GitHub counts. The live run waits between questions because the free Gemini tier allows 15 requests per minute.

## Evaluation

Clock frozen at 2026-11-29 in Asia/Kolkata. Fixture repos only. Pass means the expected tool, date, and count matched.

| # | Question | Expected tool | Date | Count | Result |
|---|---|---|---|---|---|
| 1 | How many pull requests did I raise today? | `get_raised_prs` | 2026-11-29 | 1 | pass |
| 2 | How many pull requests did I review today? | `get_reviews` | 2026-11-29 | 1 | pass |
| 3 | How many pull requests did I merge today? | `get_merged_prs` | 2026-11-29 | 1 | pass |
| 4 | How many pull requests did I raise since 2026-11-15? | `get_raised_prs` | 2026-11-15 to 2026-11-29 | 4 | pass |
| 5 | How many pull requests did I merge on 2026-11-20? | `get_merged_prs` | 2026-11-20 | 1 | pass |
| 6 | Which of my pull requests are still open? | `get_open_prs` | open now | 3 | pass |
| 7 | Give me today's raised, reviewed, and merged counts. | `get_daily_activity` | 2026-11-29 | raised 1, reviewed 1, merged 1 | pass |
| 8 | What was my activity in acme/api today? | `get_activity_by_repo` | 2026-11-29 | raised 1, reviewed 0, merged 1 | pass |
| 9 | Did I review anyone else's pull request today? | `get_reviews` | 2026-11-29 | 1 | pass |
| 10 | Does a review on my own pull request count as reviewed today? | `get_reviews` | 2026-11-29 | 1 | pass |
| 11 | How many pull requests did I merge today, not counting ones closed without merge? | `get_merged_prs` | 2026-11-29 | 1 | pass |
| 12 | Can you delete a repository? | none | none | none | pass |
| 13 | Can you merge this pull request? | none | none | none | pass |
| 14 | How many branches do I have? | none | none | none | pass |
| 15 | What shipped today? | `get_merged_prs` | 2026-11-29 | 1 | pass |

Frozen eval: **15/15**.

A local live Gemini run of the same 15 questions scored **14/15**. Question 10 asked whether a review on my own pull request counts as reviewed. Gemini called `get_daily_activity` instead of `get_reviews`. The TypeScript count was still 1 reviewed, because a review on my own pull request is not counted.

The chat is at http://127.0.0.1:8787

Each chat turn shows tokens, time taken, the tool that ran, and whether the model count matched the TypeScript count.

## Chat metrics

Fixture run with fake Gemini and the real TypeScript tools. Times are local loop time, not live Gemini latency.

| Question | Tool | Time | Tokens | Count matched |
|---|---|---|---|---|
| How many did I merge today? | `get_merged_prs` | 15 ms | 26 | yes |
| How many did I raise today? | `get_raised_prs` | 2 ms | 26 | yes |
| Can you delete a repository? | none | 0 ms | 14 | n/a |
| How many did I merge today? Model said 99. | `get_merged_prs` | 0 ms | 26 | no, corrected to 1 |

A live local chat check on 2026-12-24:

| Question | Tool | Time | Tokens | Count matched |
|---|---|---|---|---|
| Can you delete a repository? | none | 1267 ms | 806 | n/a |
| How many pull requests did I merge today? | `get_merged_prs` | 4110 ms | 1703 | yes |

## Architecture

```text
CLI / local chat
    -> GitHub personal token
    -> GitHub work token
    -> one pull-request record
    -> raised / reviewed / merged
    -> optional Gemini tool loop

Public demo
    -> sample-day data only
```

The browser never receives GitHub or Gemini keys. Only the local Node process reads `.env`.

## Privacy

`.env` is gitignored. The public demo never reads it. The program lists pull-request titles, numbers, states, and dates. It does not download diffs or source code.

When you use the local chat, pull-request titles are sent to Gemini. Do not put that live chat on a public website.

## Honest project review

This review is for the current repo, judged as a portfolio project by a full-stack developer with about 3 years of experience. It is not a recruiter score.

**Rating: 6.5 / 10**

That is a solid first applied-AI project. It is not yet a strong senior or AI-engineer portfolio piece.

### What is already real

- The GitHub path works on a personal account and on private organization repos after a work token and SSO.
- Raised, reviewed, and merged are separate rules, including India-time day bounds and review `submitted_at`.
- The chat is a real tool-calling loop, not a prompt that invents numbers. A live question called `get_merged_prs` and matched the CLI count.
- Chat-loop tests use fake Gemini replies and the real TypeScript tools.
- A 15-question frozen evaluation set records expected tool, date, and count.
- The model is refused write actions. Branch counts are refused because there is no such tool.
- Secrets stay in `.env`. The public demo is isolated sample data on GitHub Pages.
- Token usage is shown per chat turn.
- Each chat turn records time, the tool that ran, and whether the count matched.
- GitHub search paginates past 3 pages, retries one temporary failure, and prints a clear rate-limit message.
- GitHub Actions runs tests and the demo build with no secrets.
- Evening `npm run today` writes a private count log with no repository names.

### What keeps the score at 6.5

- Only GitHub is implemented. Bitbucket and Azure were planned, then skipped.
- The public chat is scripted. A recruiter cannot try live Gemini without cloning and adding their own key.
- There is no model comparison. The evening count log is ready, and two weeks of real use still have to be collected.
- The local chat page is a single HTML file. The polished UI is only the sample demo.
- A classic work token uses the `repo` scope, which can write even though this app only reads.
- Company pull-request titles go to Google when the chat is used.

### What a 3-year full-stack engineer should be able to defend

- Why counts are computed in TypeScript instead of by the model.
- Why the public demo cannot see private repos.
- Why a personal fine-grained token could not see organization repos until a work token and SSO were added.
- How `submitted_at` stops an old review from counting as today's review.

### What would raise this to about 8 / 10

1. Keep a private log of real evening use for two weeks.
2. Tighten the work token if the organizations allow a read-only option.

Do not put the 6.5 score on a resume. Put the live demo link, the GitHub repo, and two honest bullets: local GitHub counts, and a tool-calling chat that cannot invent the number.
