export function githubFixture(): typeof fetch {
  return async (input) => {
    const url = String(input);
    if (url.endsWith("/user")) return json({ login: "saurav" });

    if (url.includes("reviewed-by")) {
      return json({
        total_count: 2,
        items: [
          issue(9, "Login crash", "2026-11-28T04:00:00.000Z", "teammate", "acme/web"),
          issue(20, "My own notes", "2026-11-18T04:00:00.000Z", "saurav", "acme/api"),
        ],
      });
    }
    if (url.includes("is%3Amerged") || url.includes("is:merged")) {
      return json({
        total_count: 2,
        items: [
          issue(15, "Dashboard filter", "2026-11-20T04:00:00.000Z", "saurav", "acme/api"),
          issue(18, "Empty state for reports", "2026-11-20T05:00:00.000Z", "saurav", "acme/web"),
        ],
      });
    }
    if (url.includes("is%3Aunmerged") || url.includes("is:unmerged")) {
      return json({
        total_count: 1,
        items: [issue(22, "Abandoned spike", "2026-11-12T04:00:00.000Z", "saurav", "acme/api", "closed")],
      });
    }
    if (url.includes("is%3Aopen") || url.includes("is:open")) {
      return json({
        total_count: 3,
        items: [
          issue(41, "Add refund webhook", "2026-11-29T04:00:00.000Z", "saurav", "acme/api"),
          issue(8, "Push permission copy", "2026-11-10T04:00:00.000Z", "saurav", "acme/mobile"),
          issue(20, "My own notes", "2026-11-18T04:00:00.000Z", "saurav", "acme/api"),
        ],
      });
    }
    if (url.includes("author%3Asaurav") || url.includes("author:saurav")) {
      return json({
        total_count: 6,
        items: [
          issue(41, "Add refund webhook", "2026-11-29T04:00:00.000Z", "saurav", "acme/api"),
          issue(18, "Empty state for reports", "2026-11-20T05:00:00.000Z", "saurav", "acme/web"),
          issue(15, "Dashboard filter", "2026-11-20T04:00:00.000Z", "saurav", "acme/api"),
          issue(20, "My own notes", "2026-11-18T04:00:00.000Z", "saurav", "acme/api"),
          issue(22, "Abandoned spike", "2026-11-12T04:00:00.000Z", "saurav", "acme/api", "closed"),
          issue(8, "Push permission copy", "2026-11-10T04:00:00.000Z", "saurav", "acme/mobile"),
        ],
      });
    }
    if (url.endsWith("/pulls/15")) {
      return json({
        merged_at: "2026-11-29T06:00:00.000Z",
        closed_at: "2026-11-29T06:00:00.000Z",
        user: { login: "saurav" },
      });
    }
    if (url.endsWith("/pulls/18")) {
      return json({
        merged_at: "2026-11-20T07:00:00.000Z",
        closed_at: "2026-11-20T07:00:00.000Z",
        user: { login: "saurav" },
      });
    }
    if (url.includes("/pulls/9/reviews")) {
      return json([{ user: { login: "saurav" }, state: "COMMENTED", submitted_at: "2026-11-29T08:00:00.000Z" }]);
    }
    if (url.includes("/pulls/20/reviews")) {
      return json([{ user: { login: "saurav" }, state: "COMMENTED", submitted_at: "2026-11-29T09:00:00.000Z" }]);
    }
    if (url.endsWith("/pulls/22")) {
      return json({
        merged_at: null,
        closed_at: "2026-11-29T09:00:00.000Z",
        user: { login: "saurav" },
      });
    }
    return json({ message: `unexpected ${url}` }, 404);
  };
}

function issue(
  number: number,
  title: string,
  createdAt: string,
  author: string,
  repo: string,
  state = "open",
) {
  return {
    number,
    title,
    html_url: `https://github.com/${repo}/pull/${number}`,
    state,
    created_at: createdAt,
    closed_at: state === "closed" ? "2026-11-29T09:00:00.000Z" : null,
    user: { login: author },
    repository_url: `https://api.github.com/repos/${repo}`,
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
