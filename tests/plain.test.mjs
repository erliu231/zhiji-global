import test from "node:test";
import assert from "node:assert/strict";
import { editions } from "../lib/editions.ts";
import { archiveCopy } from "../lib/archive-copy.ts";
import { interpret, morningNotice, reportFor } from "../lib/insight.ts";
import { explainTerms, kindLabel, plainText, tagLabel } from "../lib/plain.ts";
import { products } from "../lib/products.ts";
import { models, kinds } from "../lib/catalog.ts";
import { guide, keys } from "../lib/rank.ts";
const event = (summary, extra = {}) => ({
  id: "plain-test",
  title: "Codex CLI v2.0.1 更新",
  version: "CLI v2.0.1",
  kind: "版本更新",
  summary,
  brand: "codex",
  source: "codexcli",
  tags: ["命令行", "编程开发"],
  date: "2026-12-27",
  url: "https://example.test",
  ...extra,
});
const jargon =
  /归类为|本次公告涉及|上下文窗口|推理强度|工具调用|原生多模态|多智能体|预览构建|编码工具|模型权重/;
test("all archive items have specific advice and keep technical information, dates, links and keys", () => {
  assert.equal(Object.keys(archiveCopy).length, editions.length);
  for (const e of editions) {
    const a = interpret(e);
    assert.ok(archiveCopy[e.id]);
    assert.doesNotMatch(
      [a.title, a.summary, a.insight.impact].join(" "),
      jargon,
    );
    assert.ok(a.insight.impact.length > 8);
    assert.ok(a.insight.original.includes(e.summary));
    for (const key of ["url", "id", "version", "brand", "kind", "date"])
      assert.equal(a[key], e[key]);
    assert.deepEqual(interpret(a), a);
  }
});
test("catalog and boards supply everyday descriptions without losing source identifiers", () => {
  for (const p of [...Object.values(models), ...products]) {
    assert.ok(p.terms && p.about);
    assert.doesNotMatch(p.about, jargon);
  }
  for (const b of keys) assert.ok(guide[b][0] && guide[b][1]);
  assert.match(guide.speed[1], /片段/);
  assert.match(guide.compute[1], /无法告诉你回答有多快/);
  assert.ok(kinds.every((k) => kindLabel(k)));
  assert.equal(tagLabel("工具调用"), "使用外部工具");
});
test("old classification-only copy never promises a new capability", () => {
  const stale = event(
    "公告涉及编码工具，归类为版本调整。详情可对照下方原文。",
    { title: "Codex CLI · 编码工具 · 版本调整" },
  );
  const a = interpret(stale);
  assert.doesNotMatch(a.title + a.summary, jargon);
  assert.match(a.summary, /写代码.*没有说明/);
  assert.doesNotMatch(a.summary, /新增|更快|性能提升/);
  const b = interpret(
    event("本次公告涉及命令行。点开查看原文摘要和完整说明。", {
      note: "原文摘要 · Release 2.0.1",
    }),
  );
  assert.match(b.summary, /版本号/);
});
test("examples and units only appear for positive evidence and measurements are preserved", () => {
  for (const [source, expected] of [
    ["上下文窗口扩大至 128K Tokens。", /约 12\.8 万.*长文档/],
    ["Increased context length to 1 million tokens.", /长文档/],
    ["新增工具调用能力。", /日历/],
    ["新增多智能体协作。", /分给/],
    ["Added support for MCP servers.", /连接/],
    ["Added support for PDF files.", /PDF/],
  ]) {
    const a = interpret(event(source));
    assert.match(a.summary, expected);
    assert.ok(a.insight.original.includes(source));
  }
  for (const s of [
    "暂不支持多智能体协作。",
    "仅部分用户可用。",
    "尚未开放。",
    "No support for MCP servers.",
  ]) {
    const a = interpret(event(s));
    assert.doesNotMatch(a.title, /可以让多个|能连接更多/);
    if (!s.startsWith("No"))
      assert.match(a.summary, /暂不支持|仅部分用户|尚未开放/);
  }
  assert.match(plainText("暂不支持百万级上下文"), /^暂不支持/);
  assert.match(plainText("仅限团队版，支持工具调用"), /仅限团队版/);
  assert.deepEqual(
    explainTerms("MCP API 以及 API").map((x) => x.term),
    ["API", "MCP"],
  );
});
test("plain summaries also reach the morning issue and alerts while warnings stay important", () => {
  const a = interpret(event("支持多智能体协作。"));
  assert.match(reportFor([a], a.date, []).lead, /分工/);
  assert.match(
    morningNotice(Date.parse("2026-12-28T00:01Z"), "", [a], []).body,
    /分工/,
  );
  for (const note of [
    "Critical security fix",
    "Deprecated API",
    "Pricing changes",
  ])
    assert.ok(interpret(event(note)).insight.reason);
});
