import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  newCode,
  validCode,
  validLimit,
  inviteState,
  digest,
  claimSeat,
} from "../lib/invites.ts";

test("invite codes are URL safe and domain-separated from browser passes", async () => {
  const a = newCode(),
    b = newCode();
  assert.ok(validCode(a));
  assert.notEqual(a, b);
  for (const code of [
    a + "a",
    null,
    [],
    {},
    "x",
    a.slice(0, -1),
    a.replace(/^./, "#"),
  ])
    assert.equal(validCode(code), false);
  assert.notEqual(await digest("join", a), await digest("pass", a));
  assert.notEqual(await digest("member", a), await digest("pass", a));
});
test("slot counts, expiry and revocation are enforced in the database", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(
      readFileSync(
        new URL("../drizzle/0003_gray_satana.sql", import.meta.url),
        "utf8",
      ),
    );
    const add = db.prepare(
      "INSERT INTO beta_invites (id,digest,label,slots,issued,expires) VALUES (?,?,'demo',?,10,100)",
    );
    add.run("one", "abc", 2);
    add.run("two", "xyz", 5);
    const redeem = (name, key, at) =>
      db.prepare(claimSeat).run(name, name, at, key, at).changes;
    assert.equal(redeem("a", "invalid", 20), 0);
    assert.equal(redeem("a", "abc", 20), 1);
    assert.equal(redeem("a", "abc", 20), 0);
    assert.equal(redeem("b", "abc", 21), 1);
    assert.equal(redeem("c", "abc", 21), 0);
    assert.equal(redeem("c", "xyz", 100), 0);
    db.exec("UPDATE beta_invites SET revoked=25 WHERE id='two'");
    assert.equal(redeem("c", "xyz", 26), 0);
  } finally {
    db.close();
  }
});
test("invite lifecycle and limits", () => {
  for (const n of [0, 101, NaN, 1.2, "1", null, -1])
    assert.equal(validLimit(n, 100), false);
  assert.ok(validLimit(100, 100));
  const i = { slots: 2, used: 1, revoked: null, expires: 100 };
  assert.equal(inviteState(i, 99), "可领取");
  assert.equal(inviteState({ ...i, used: 2 }, 99), "已领完");
  assert.equal(inviteState(i, 100), "已过期");
  assert.equal(inviteState({ ...i, revoked: 70 }, 99), "已撤销");
});
