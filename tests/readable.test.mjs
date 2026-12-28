import test from "node:test";
import assert from "node:assert/strict";
import { parseAgents } from "../lib/agents.ts";
import { interpret, reportFor, morningNotice } from "../lib/insight.ts";
import { groupUpdates } from "../lib/readable.ts";

const date = "2026-12-27";
const now = Date.parse("2026-12-28T00:10Z");
const version = (n) => "0.181.0-alpha." + n;
test("a release number heading cannot hide the following fix", () => {
  const lines = [
    "Release " + version(9),
    "Added support for image input.",
    "Critical security fix",
  ];
  const note = lines
    .map((text) => "&lt;li&gt;" + text + "&lt;/li&gt;")
    .join("");
  const e = interpret(build(version(9), note));
  assert.match(e.insight.reason, /安全/);
  assert.match(e.title, /测试版/);
  assert.ok(!e.insight.versionOnly);
});
function build(v, note = "Release " + v, day = date) {
  const atom =
    '<entry><link href="https://github.com/openai/codex/releases/tag/rust-v' +
    v +
    '"/><updated>' +
    day +
    "T10:00:00Z</updated><content>" +
    note +
    "</content></entry>";
  return parseAgents("codexcli", atom, date)[0];
}
const series = Array.from({ length: 9 }, (_, i) =>
  interpret(build(version(32 - i))),
);
test("nine bare CLI tags become one readable item without changing bookmarks or links", () => {
  const report = reportFor(series, date, []);
  assert.equal(report.mainRows.length, 0);
  assert.equal(report.versionRows.length, 1);
  assert.equal(report.list.length, 9);
  const [batch] = report.versionRows;
  assert.match(batch.title, /9 个早期测试版/);
  assert.match(batch.summary, /版本号.*等正式版/);
  assert.doesNotMatch(report.lead, /版本调整|归类|alpha|命令行/);
  assert.deepEqual(batch.items, [...series].reverse());
  assert.equal(new Set(batch.items.map((item) => item.url)).size, 9);
  assert.match(
    morningNotice(now, "", series, []).body,
    /昨日 1 条更新.*9 个测试版/,
  );
  assert.match(
    morningNotice(now, "", series, [], (e) => e.id === series[1].id).body,
    /一个早期测试版/,
  );
  assert.match(series[0].version, /\.32$/);
});

test("only exact numeric siblings collapse, with no assumptions about gaps", () => {
  const older = interpret(build(version(8), ""));
  const items = [
    series[0],
    older,
    interpret(build("0.181.0-beta.9")),
    interpret(build("0.182.0-alpha.9")),
    interpret(build(version(20), undefined, "2026-12-26")),
    interpret(build("0.181.0")),
    interpret(build("0.182.0")),
    { ...series[1], source: "codex" },
    { ...series[2], brand: "harness" },
  ];
  const rows = groupUpdates(items);
  assert.equal(rows.length, items.length - 1);
  assert.deepEqual(rows[0].items, [older, series[0]]);
  assert.match(rows[0].title, /2 个/);
  assert.equal(groupUpdates([series[0]])[0].items.length, 1);
});

test("a real fix, an actionable warning and a feature stay in the morning highlights", () => {
  const entries = [
    interpret(build(version(33), "Fixed a crash when uploading files.")),
    interpret(build(version(34), "Critical security fix")),
    interpret(build(version(35), "Added support for tool calling.")),
    interpret(
      build(version(36), "Release 0.181.0-alpha.36 Improved performance"),
    ),
    interpret(build(version(37), "修复文件保存失败的问题。")),
    interpret(build(version(38), "Release 0.181.0-alpha.41")),
  ];
  const report = reportFor([...series, ...entries], date, []);
  assert.equal(report.mainRows.length, entries.length);
  assert.equal(report.versionRows.length, 1);
  assert.match(report.lead, /安全/);
  assert.equal(report.major[0], entries[1]);
  assert.match(entries[0].title, /闪退/);
  assert.match(entries[2].summary, /日历/);
  assert.match(entries[2].insight.original, /tool calling/);
  assert.match(entries[4].summary, /保存失败/);
  assert.doesNotMatch(entries[3].summary, /归类为/);
});

test("specific readings, negative statements and explicit issue selections are respected", () => {
  const raw = build(version(40));
  const reading = {
    id: raw.id,
    title: "更方便了",
    summary: "改进文件处理。",
    impact: "试试附件。",
  };
  const edited = interpret(raw, reading);
  assert.equal(edited.title, reading.title);
  assert.equal(groupUpdates([...series, edited]).length, 2);
  assert.equal(
    reportFor([...series, edited], date, [
      { date, lead: "特选", items: [reading] },
    ]).lead,
    "特选",
  );
  assert.doesNotMatch(
    interpret(build(version(41), "No support for file uploads.")).title,
    /可以上传/,
  );
  const local = interpret(
    build(
      version(42),
      "新增会话全文搜索：侧边栏可搜索会话标题、正文、思考和工具调用内容。",
    ),
  );
  assert.match(local.summary, /忘了对话标题/);
  assert.match(local.insight.original, /全文搜索/);
});
