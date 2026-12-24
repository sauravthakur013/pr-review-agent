import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { appendUsageDay, formatUsageLog, readUsageLog } from "../src/usageLog.js";

test("the private usage log stores counts and no repository names", () => {
  const path = join(mkdtempSync(join(tmpdir(), "usage-log-")), "usage-log.json");
  appendUsageDay({ date: "2026-12-23", raised: 2, reviewed: 1, merged: 1, closed: 0 }, path);
  appendUsageDay({ date: "2026-12-24", raised: 0, reviewed: 0, merged: 0, closed: 0 }, path);
  appendUsageDay({ date: "2026-12-24", raised: 1, reviewed: 0, merged: 1, closed: 0 }, path);

  const days = readUsageLog(path);
  assert.equal(days.length, 2);
  assert.deepEqual(days[1], { date: "2026-12-24", raised: 1, reviewed: 0, merged: 1, closed: 0 });

  const raw = readFileSync(path, "utf8");
  assert.doesNotMatch(raw, /repo|title|inversa|OwlX|github\.com/i);
  assert.match(formatUsageLog(days), /raised 1/);
  assert.match(formatUsageLog(days), /2 evenings logged/);
});
