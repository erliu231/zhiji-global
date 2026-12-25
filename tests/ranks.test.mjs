import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  keys,
  rankedRows,
  sourceFor,
  takeHistory,
  arrived,
  calendarDay,
  suites,
} from "../lib/rank.ts";
import {
  computeTable,
  agentTable,
  speedTable,
  releases,
  modelsTable,
  repositories,
} from "../lib/scores.ts";
import { products } from "../lib/products.ts";
const snapshot = JSON.parse(
  fs.readFileSync(new URL("../lib/rank-data.json", import.meta.url)),
);
test("Live directory has unique products, active feed links and a version index", () => {
  assert(products.length >= 76);
  assert.equal(new Set(products.map((x) => x.id)).size, products.length);
  const logs = Object.entries(snapshot)
    .filter(([k]) => k.startsWith("feed"))
    .flatMap(([, v]) => v.rows);
  for (const p of products) assert.equal(new URL(p.url).protocol, "https:");
  for (const p of repositories) assert(logs.some((r) => r.id === p.id));
  assert(snapshot.model.rows.length >= 100);
});
test("Seven boards, all numerical descending, correct regions and no synthetic scores", () => {
  for (const b of keys) {
    const data = snapshot[sourceFor(b)].rows;
    const ranked = rankedRows(data, b);
    assert(ranked.length > 1, b);
    for (const [i, x] of ranked.entries()) {
      assert(Number.isFinite(x.score[b]));
      if (i) assert(x.score[b] <= ranked[i - 1].score[b]);
    }
    for (const a of ["国内", "海外"])
      assert(rankedRows(data, b, a).every((x) => x.area === a));
  }
  for (const suite of suites(snapshot.model.rows))
    assert(
      rankedRows(snapshot.model.rows, "code", "", suite).every(
        (r) => r.suite === suite,
      ),
    );
});
test("Rank ties, repeated and missing entries, and crossing into top 3", () => {
  const rows = [30, 26, 26, 18, null].map((general, i) => ({
    score: { general },
    id: String(i),
  }));
  assert.deepEqual(
    rankedRows([...rows, ...rows], "general").map((x) => x.pos),
    [1, 2, 2, 4],
  );
  assert.deepEqual(
    arrived({ a: 4, b: 1, c: 5 }, { a: 3, b: 2, c: 1, d: 2 }, ["a", "b", "d"]),
    ["a"],
  );
  assert.deepEqual(arrived({ a: 3 }, { a: 3 }, ["a"]), []);
});
test("History uses actual source days, expires old rows and never backfills", () => {
  const at = Date.parse("2026-12-25T16:00Z");
  const hist = takeHistory({ "2026-10-01": {} }, "model", {
    ...snapshot.model,
    at,
  });
  assert.deepEqual(Object.keys(hist), ["2026-12-26"]);
  assert.equal(calendarDay(at - 1), "2026-12-25");
  assert(hist["2026-12-26"]["general|国内|"]);
});
test("Failure and malformed data do not replace a good snapshot", async () => {
  await assert.rejects(() =>
    modelsTable(async () => '{"data":[]}', Date.now()),
  );
  assert.throws(() => agentTable("<html>blocked</html>", Date.now()));
  assert.throws(() => computeTable("heading,header\nempty,record", Date.now()));
  assert.throws(() =>
    releases(
      repositories[0],
      '<entry><link href="https://example.com/"/><updated>2026-12-10</updated></entry>',
    ),
  );
});
test("Compute parsing accepts quoted commas, exponents, and no hardware", () => {
  const rows = computeTable(
    'Model,Domain,Organization,Training compute (FLOP),Publication date,Country (of organization)\n"Test, A",Language,"X, Y",2.1e25,2025-02-04,China',
    Date.now(),
  ).rows;
  assert.equal(rows[0].score.compute, 2.1e25);
  assert.equal(rows[0].area, "国内");
  assert.equal(rows[0].hardware, "");
});
test("Speed board excludes stale, insufficient and unreliable samples", () => {
  const now = Date.now();
  const ok = {
    provider: "P",
    slug: "a",
    displayName: "Test",
    lastTestedAt: new Date(now).toISOString(),
    avgTps24h: 53,
    sampleCount24h: 6,
    successRate24h: 1,
  };
  const rows = speedTable(
    JSON.stringify({
      rows: [
        ok,
        { ...ok, slug: "b", sampleCount24h: 3 },
        { ...ok, slug: "c", successRate24h: 0.3 },
        { ...ok, slug: "d", lastTestedAt: "2020-01-01" },
      ],
    }),
    now,
  ).rows;
  assert.equal(rows.length, 1);
});
