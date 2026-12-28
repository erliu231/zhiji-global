import { test } from "node:test";
import assert from "node:assert/strict";
import {
  subjects,
  matchingProducts,
  validateTopic,
  safeText,
} from "../lib/community.ts";
import { storageKey, setAccountStorage, guest } from "../app/account.ts";
import { serviceRequest } from "../lib/briefs.ts";

const draft = {
  kind: "review",
  title: " 整理纪要 ",
  body: "两份录音，校对后省了不少时间。",
  product: "deepseek",
  stars: 4,
};
test("community search recognizes catalog names, English IDs and makers", () => {
  for (const term of ["Qwen", "通义千问", "阿里云"])
    assert.ok(matchingProducts(term).includes("qwen"));
  assert.ok(matchingProducts("deep seek").includes("deepseek"));
});
test("every distinct catalog product can be rated, and so can the app", () => {
  assert.ok(subjects.length >= 115);
  assert.equal(new Set(subjects.map((s) => s.id)).size, subjects.length);
  for (const { id } of [...subjects, { id: "zhiji" }]) {
    const r = validateTopic({ ...draft, product: id, byline: "admin" });
    assert.equal(r.title, "整理纪要");
    assert.equal(r.product, id);
    assert.equal(r.stars, 4);
    assert.equal(r.byline, undefined);
  }
});
test("invalid reviews cannot distort a product score or a suggestion", () => {
  for (const stars of [0, -1, null, 4.5, "5", 6, false])
    assert.throws(() => validateTopic({ ...draft, stars }));
  for (const product of ["", "unknown", "__proto__", true])
    assert.throws(() => validateTopic({ ...draft, product }));
  assert.throws(() => validateTopic({ ...draft, kind: "idea" }));
  assert.equal(
    validateTopic({ ...draft, kind: "idea", product: "zhiji" }).stars,
    null,
  );
  assert.equal(
    validateTopic({ ...draft, kind: "talk", product: "" }).stars,
    null,
  );
  assert.throws(() => validateTopic({ ...draft, kind: "__proto__" }));
});
test("block common accidental disclosures and malformed content", () => {
  for (const input of [
    "   ",
    "member@example.test",
    "１３８１２３４５６７８",
    "sk-" + "x".repeat(16),
    "\u202ehello",
    "a".repeat(601),
    null,
    {},
  ])
    assert.throws(() => safeText(input, 600));
  assert.equal(
    safeText(" 使用 / 命令测试中文！ ", 600),
    "使用 / 命令测试中文！",
  );
});
test("member preferences are separate and guests cannot claim the owner's storage", () => {
  setAccountStorage(guest);
  assert.throws(() => storageKey("zj:", "queue"));
  setAccountStorage({ key: "owner", admin: true, byline: "" });
  assert.equal(storageKey("zj:", "marks"), "zj:marks");
  setAccountStorage({ key: "b", admin: false, byline: "" });
  assert.notEqual(storageKey("zj:", "queue"), "zj:queue");
  assert.notEqual(storageKey("zj3:", "watched"), "zj3:watched");
  assert.equal(storageKey("zj:", "offline"), "zj:offline");
});
test("community visitors cannot submit a daily brief", () => {
  const headers = {
    "oai-authenticated-user-id": "member",
    "X-Zhiji-Brief": "1",
  };
  assert.equal(
    serviceRequest(
      new Request("https://example.chatgpt.site/api/digest", { headers }),
    ),
    false,
  );
});
