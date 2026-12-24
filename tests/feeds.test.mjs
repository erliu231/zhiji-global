import { test } from "node:test";
import assert from "node:assert/strict";
import { editions } from "../lib/editions.ts";
import { parseSource, through } from "../lib/collect.ts";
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
