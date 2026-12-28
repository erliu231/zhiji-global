import { test } from "node:test";
import assert from "node:assert/strict";
import { editions } from "../lib/editions.ts";
import { collect, failureReason, parseSource, through } from "../lib/collect.ts";
import { newReleases, mergeEntries } from "../lib/reminders.ts";
import { existingReleases } from "../lib/baseline.ts";
import { brands, sources, beijingDay, sourceIds } from "../lib/catalog.ts";

test("curated baseline aligns with the automated import window", () => {
  assert.equal(editions.length, new Set(editions.map((e) => e.id)).size);
  for (const entry of editions) {
    assert(
      entry.date <= through ||
        (entry.date === "2026-12-24" &&
          existingReleases.has(
            entry.source + ":" + entry.url.split("/tag/")[1],
          )) ||
        entry.id === "antimd-2026-12-24-app-2431",
    );
    assert(entry.url.startsWith("https://"));
    assert.match(entry.id, /^[a-z]+-20\d\d-\d\d-\d\d-[a-z0-9-]+$/);
  }
  assert.equal(beijingDay(Date.parse("2026-12-24T16:00:00Z")), "2026-12-25");
});
const fixtures = {
  ds: '<h2>时间: 2027-01-03</h2><h3 id="demo">DeepSeek-V0 更新</h3><p>工具调用更新。</p>',
  glm: "**2027-01-03**\n\nGLM-0 测试模型 API 上线\n\n* 文件输入",
  kimi: '{"title":"Kimi K0","href":"/en/blog/kimi-k0","date":"2027-01-03"}',
  qwen: '<div class="rkb-update" id="region-0-demo"><h3>2027-01-03</h3><h4>qwen0-flash</h4><p>开源模型。</p></div>',
  plan: '<div class="rkb-update" id="demo"><h3>2027-01-03</h3><h4>Qwen0 上线</h4><p>已接入。</p></div>',
  seed: "<tr><td>2027/01/03（最新）</td><td>工具调用能力更新。</td></tr>",
  mini: "## 2027 年 1 月 3 日\n> [card] [MiniMax M0](https://www.minimax.cn/blog/demo)\n> 测试说明",
};
for (const id of ["dsh", "zed", "cc", "openclaw", "codexcli"])
  fixtures[id] =
    '<entry><updated>2027-01-03T00:00:00Z</updated><link href="' +
    sources[id].url +
    '/tag/v2.0.0"/><content>Improve tasks</content></entry>';
for (const id of ["xiaodou", "qwengo", "botapp", "muse"])
  fixtures[id] = JSON.stringify({
    results: [
      {
        trackId: Number(sources[id].url.match(/id(\d+)$/)[1]),
        currentVersionReleaseDate: "2027-01-03T12:00:00Z",
        version: "1.3",
        releaseNotes: "千问 Go! 支持分步执行",
      },
    ],
  });
for (const id of ["qwdesk", "qwweb", "qoderzh"])
  fixtures[id] =
    '<Update label="2027年1月3日" description="1.3">\n- 测试功能\n</Update>';
for (const id of ["grokapp", "grokbot"])
  fixtures[id] =
    '<time dateTime="2027-01-03">Jan 3</time><h3>Updates</h3><p>New assistant integration</p>';
Object.assign(fixtures, {
  wb: '<h2 id="demo">5.13.0 版本发布 （2027-01-03）</h2><ul><li>支持项目协作</li></ul>',
  codex:
    "<item><title>Codex app</title><link>https://learn.chatgpt.com/docs/changelog/#demo</link><pubDate>Sun, 03 Jan 2027 00:00:00 GMT</pubDate><content:encoded>Codex app for Mac</content:encoded></item>",
  claudeweb:
    '{"_id":"changelog-demo","title":"Files","slug":"file","publishedDate":"2027-01-03","text":"Claude Desktop now supports this"}',
  chatgpt:
    "<h1>January 3, 2027</h1><h2>Your dot can do more</h2><p>ChatGPT dots update</p>",
  antimd:
    "## Antigravity App\n### [v3.0.1](url)\nJanuary 3, 2027\n### New tasks",
  gpt: "### January, 2027\n#### Jan 3\n\nFeature · Model: gpt-demo\n\nSupport for tools.",
  gemini: "## January 3, 2027 {#01-03-2027}\n*   **Gemini**: New model",
});
test("all products have history and logos", async () => {
  const { models } = await import("../lib/catalog.ts");
  const fs = await import("node:fs");
  assert.equal(brands.length, 24);
  for (const id of brands) {
    assert(editions.some((r) => r.brand === id));
    assert(fs.existsSync("public/brands/" + models[id].icon));
  }
});
test("dots is separate, generic Qwen maintenance stays out of Go", () => {
  assert.equal(
    parseSource("chatgpt", fixtures.chatgpt, "2027-01-04")[0].brand,
    "dots",
  );
  assert.deepEqual(
    parseSource(
      "qwengo",
      fixtures.qwengo.replace("千问 Go!", "千问"),
      "2027-01-04",
    ),
    [],
  );
});
test("same-day notices survive and old tags do not alert again", () => {
  const history = newReleases({}, [], ["cc"], "all", []).updated;
  const cc = parseSource(
    "cc",
    fixtures.cc + fixtures.cc.replace("v2.0.0", "v2.0.1"),
    "2027-01-04",
  );
  const first = newReleases(history, cc, ["cc"], "all", []);
  assert.equal(first.alerts.length, 2);
  const edited = parseSource(
    "cc",
    fixtures.cc.replace("01-03", "01-04"),
    "2027-01-04",
  );
  assert.equal(
    newReleases(first.updated, edited, ["cc"], "all", []).alerts.length,
    0,
  );
});
test("no initial, muted, unrelated or failed poll notifications", () => {
  const items = parseSource("cc", fixtures.cc, "2027-01-03");
  for (const [cache, ok, scope, follow] of [
    [{}, ["cc"], "all", []],
    [{ cc: [] }, [], "all", []],
    [{ cc: [] }, ["cc"], "off", []],
    [{ cc: [] }, ["cc"], "following", ["qwen"]],
  ]) {
    assert.equal(newReleases(cache, items, ok, scope, follow).alerts.length, 0);
  }
  assert.equal(
    newReleases({ cc: [] }, items, ["cc"], "following", ["claudecode"]).alerts
      .length,
    1,
  );
});
for (const id of sourceIds)
  test(
    "parser " +
      id +
      " accepts dated releases and ignores future or missing records",
    () => {
      const text = fixtures[id];
      const result = parseSource(id, text, "2027-01-03");
      assert.equal(result.length, 1);
      assert.equal(result[0].date, "2027-01-03");
      assert.equal(result[0].source, id);
      assert.equal(parseSource(id, text, "2027-01-02").length, 0);
      assert.equal(parseSource(id, "<h1>unavailable</h1>").length, 0);
    },
  );
test("only trusted article links are imported", () => {
  const fake = fixtures.mini.replace("www.minimax.cn", "invalid.example");
  assert.deepEqual(parseSource("mini", fake, "2027-01-03"), []);
});

test("Codex CLI releases shared by GitHub and RSS are displayed and announced once", () => {
  const cli = parseSource(
    "codexcli",
    fixtures.codexcli.replace("v2.0.0", "rust-v2.0.0"),
    "2027-01-03",
  );
  const rss = parseSource(
    "codex",
    fixtures.codex.replace("Codex app", "Codex CLI Release: 2.0.0"),
    "2027-01-03",
  );
  const history = { codexcli: [], codex: [] };
  assert.equal(mergeEntries(cli, rss).length, 1);
  const both = newReleases(
    history,
    [...cli, ...rss],
    ["codexcli", "codex"],
    "all",
    [],
  );
  assert.equal(both.alerts.length, 1);
  const first = newReleases(history, cli, ["codexcli"], "all", []);
  assert.equal(
    newReleases(first.updated, rss, ["codex"], "all", []).alerts.length,
    0,
  );
});

import {
  priorityReason,
  interpret,
  ranked,
  reportFor,
  shiftDay,
} from "../lib/insight.ts";
import { serviceRequest, validateBrief } from "../lib/briefs.ts";
test("priority distinguishes minor fixes, previews, migrations and model launches", () => {
  const item = {
    ...editions[0],
    id: "test",
    title: "版本 1.3",
    kind: "版本更新",
    note: "",
    summary: "修复显示问题",
  };
  assert.equal(priorityReason(item), "");
  assert.equal(
    priorityReason({ ...item, kind: "模型发布", title: "内测版本" }),
    "",
  );
  assert.equal(priorityReason({ ...item, note: "No breaking changes" }), "");
  for (const patch of [
    { kind: "模型发布" },
    { kind: "开源发布" },
    { note: "Deprecated API" },
    { title: "价格下调" },
    { kind: "预览版", note: "Critical security fix" },
  ]) {
    const major = { ...item, ...patch };
    assert(priorityReason(major));
    assert.equal(ranked([item, major])[0], major);
  }
});
test("each entry has a Chinese reading, automated entries preserve the original", () => {
  for (const e of editions)
    assert.match(interpret(e).insight.impact, /[一-龥]/);
  const e = {
    ...editions[0],
    id: "new",
    note: "原文摘要 · Added support for tool calling.",
  };
  const auto = interpret(e);
  assert.match(auto.insight.original, /Added/);
  assert.equal(auto.insight.mode, "local");
  const revised = interpret(e, {
    id: e.id,
    title: "支持工具调用",
    summary: "可以新增工具。",
    impact: "可先测试。",
  });
  assert.equal(revised.insight.mode, "brief");
  assert.equal(revised.insight.original, auto.insight.original);
  assert.equal(revised.title, "可以使用外部工具");
  assert.equal(revised.summary, "可以新增工具。");
  assert.equal(revised.insight.impact, "可先测试。");
});
test("morning report uses publication dates with no padding on quiet days", () => {
  assert.equal(shiftDay("2027-01-01", -1), "2026-12-31");
  const day = reportFor(editions, "2026-12-23", []);
  assert.equal(day.list.length, 10);
  assert.equal(day.count, 8);
  assert(day.major.length);
  assert.equal(reportFor(editions, "2026-01-01", []).list.length, 0);
});
test("writer rejects browser and untrusted requests", () => {
  const url = "https://example.chatgpt.site/api/digest";
  const headers = { "x-zhiji-brief": "1" };
  assert(serviceRequest(new Request(url, { headers })));
  for (const more of [
    { origin: "https://invalid.test" },
    { "oai-authenticated-user-id": "demo" },
    { "sec-fetch-site": "same-origin" },
  ])
    assert.equal(
      serviceRequest(new Request(url, { headers: { ...headers, ...more } })),
      false,
    );
  assert.equal(serviceRequest(new Request(url)), false);
  assert.equal(
    serviceRequest(new Request("https://example.com/api/digest", { headers })),
    false,
  );
});
test("writer binds readings to a unique, known article and its actual date", () => {
  const issue = {
    date: "2026-12-23",
    lead: "昨日动态汇总。",
    items: [
      {
        id: "codex-2026-12-23-cli-stable",
        title: "更新了命令行",
        summary: "可以配置。",
        impact: "按需使用。",
      },
    ],
  };
  const valid = (input) => validateBrief(input, editions, "2026-12-24");
  assert.deepEqual(valid(issue), issue);
  for (const patch of [
    { date: "2026-12-24" },
    { date: "2026-12-22" },
    { items: [...issue.items, ...issue.items] },
    { lead: "不应包含 https://example.org" },
    { items: [{ ...issue.items[0], id: "unknown" }] },
  ])
    assert.equal(valid({ ...issue, ...patch }), null);
});

import { morningNotice } from "../lib/insight.ts";
test("morning notifications use Beijing hours and never send stale or duplicate reports", () => {
  const now = Date.parse("2026-12-24T00:00:00Z");
  const note = morningNotice(now, "", editions, []);
  assert.equal(note.day, "2026-12-24");
  assert.match(note.body, /10 条更新/);
  assert.equal(morningNotice(now - 1, "", editions, []), null);
  assert.equal(morningNotice(now + 4 * 3600000, "", editions, []), null);
  assert.equal(morningNotice(now, note.day, editions, []), null);
  assert.equal(morningNotice(now, "", [], []), null);
});

test("published morning issue and notifications ignore extra candidates, even for filtered alerts", () => {
  const date = "2026-12-25";
  const entries = editions.slice(0, 9).map((e, i) => ({
    ...e, date, id: "item-" + i, brand: i < 7 ? "codex" : "openclaw",
    title: "产品更新", summary: "修复问题", kind: i < 7 ? "版本更新" : "模型发布",
    note: "", version: "v1.0",
  }));
  const items = entries.slice(0, 7).map(({ id }) => ({
    id, title: "已核实版本", summary: "版本优化", impact: "正常使用",
  }));
  const issue = { date, lead: "昨日早报导读", items };
  const report = reportFor(entries, date, [issue]);
  assert.equal(report.list.length, 7);
  assert.equal(report.count, 1);
  assert.equal(report.major.length, 0);
  assert.equal(report.extra, 2);
  assert.equal(report.missing, 0);
  const now = Date.parse("2026-12-26T00:01:00Z");
  assert.match(morningNotice(now, "", entries, [issue]).body, /7 条更新。昨日早报导读/);
  assert.equal(morningNotice(now, "", entries, [issue], e => e.brand === "openclaw"), null);
  assert.doesNotMatch(morningNotice(now, "", entries, [issue], e => e.id === "item-0").body, /昨日早报导读/);
  const empty = { ...issue, items: [], lead: "本期未收录" };
  assert.equal(reportFor(entries, date, [empty]).list.length, 0);
  assert.equal(morningNotice(now, "", entries, [empty]), null);
  assert.equal(reportFor(entries, date, []).list.length, 9);
  assert.equal(reportFor(entries.slice(1), date, [issue]).missing, 1);
  assert.equal(morningNotice(now, "", entries.slice(1), [issue]), null);
  const restored = reportFor(entries.slice(7), date, [{ ...issue, records: entries }]);
  assert.equal(restored.list.length, 7);
  assert(restored.list.every(e => e.insight.mode === "brief"));
  assert.equal(restored.extra, 2);
  assert.equal(restored.missing, 0);
});

test("brief writer keeps operational notes and manually typed totals out of reader copy", () => {
  const date = "2026-12-23";
  const article = editions.find(e => e.date === date);
  const item = { id: article.id, title: "更新了命令行", summary: "减少了重复操作。", impact: "可以按需启用。" };
  const draft = { date, items: [item], lead: "新版支持批量处理文档。" };
  const check = b => validateBrief(b, editions, "2026-12-24");
  for (const copy of [
    "部分来源刷新失败，以下仅收录已由官方原文复核的 7 条。",
    "生成早报时，豆包 Seed 和 OpenClaw 未能刷新。",
    "刷新没有成功。", "数据源暂时无法连接。", "部分信息源采集超时。",
  ]) {
    const stale = { ...draft, lead: draft.lead + copy };
    assert.equal(check(stale), null);
    for (const key of ["title", "summary", "impact"])
      assert.equal(check({ ...draft, items: [{ ...item, [key]: copy }] }), null);
    assert(!reportFor(editions, date, [stale]).lead.includes(copy));
    const notification = morningNotice(Date.parse("2026-12-24T00:01Z"), "", editions, [stale]);
    assert(!notification.body.includes(copy));
  }
  assert.equal(check({ ...draft, lead: "本期精选 3 款产品的 10 条动态。" }), null);
  assert.equal(check({ ...draft, items: [{...item, format:"bogus"}] }), null);
  assert(check({ ...draft, lead: "千问办公修复了连接器刷新失败的问题。" }));
});

test("reader follows editorial order and counts every version once", () => {
  const date = "2026-12-23";
  const selected = editions.filter(e => e.date === date).slice(0, 4).reverse();
  const items = selected.map(({id}, i) => ({
    id, title: "新功能上线", summary: "用户可直接使用。", impact: "可按需启用。",
    ...(i === 3 ? {format:"version"} : {}),
  }));
  const issue = validateBrief({date, lead:"今日功能亮点。", items}, editions, "2026-12-24");
  const report = reportFor(editions, date, [issue]);
  assert.deepEqual(report.highlights, selected.slice(0, 3));
  assert.deepEqual(report.versions, selected.slice(3));
  assert.equal(report.highlights.length + report.versions.length, report.list.length);
  assert.equal(report.extra, 6);
});

test("retry transient failures once without masking permanent or content errors", async (t) => {
  const xml = fixtures.cc.replace("2027-01-03", "2020-01-03");
  let calls = 0;
  const mock = t.mock.method(globalThis, "fetch", async () =>
    ++calls === 1 ? new Response("", { status: 503 }) : new Response(xml),
  );
  assert.equal((await collect("cc")).length, 1);
  assert.equal(calls, 2);
  for (const [status, reason, expected] of [
    [429, "limited", 1], [403, "blocked", 1], [200, "format", 1],
    [504, "timeout", 2], [0, "network", 2],
  ]) {
    calls = 0;
    mock.mock.mockImplementation(async () => {
      calls++;
      if (!status) throw new TypeError("offline");
      return new Response("unexpected", { status });
    });
    await assert.rejects(collect("cc"), err => failureReason(err) === reason);
    assert.equal(calls, expected);
  }
});
