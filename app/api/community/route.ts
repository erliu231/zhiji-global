import { env } from "cloudflare:workers";
import { identify, json, readBody } from "@/lib/member";
import {
  safeText,
  validateTopic,
  pageSize,
  replySize,
  stageNames,
  matchingProducts,
  type Topic,
  type Reply,
  type Rating,
  type Draft,
} from "@/lib/community";

export const dynamic = "force-dynamic";
const error = (message: string, status = 400) =>
  json({ error: message }, status);
const missing = () => error("这条内容已被删除", 404);
const denied = () => error("没有操作权限", 403);
const changed = () => error("登录账号已变化，请刷新页面", 409);
const uuid = (id: unknown): id is string =>
  typeof id === "string" && /^[0-9a-f-]{36}$/.test(id);
const limitPage = (value: string | null) =>
  Math.min(100000, Math.max(0, Math.trunc(Number(value) || 0)));

export async function GET(request: Request) {
  const member = await identify(request);
  if (!member) return error("登录后才能进入内测社区", 401);
  if (request.headers.get("x-zhiji-member") !== member.key) return changed();
  const { id, admin } = member;
  const db = env.DB;
  if (!db) return error("社区暂时不可用", 503);
  const params = new URL(request.url).searchParams;
  const topic = params.get("topic");
  const page = limitPage(params.get("page"));
  // Never serialize author IDs, emails or other people's personal actions.
  const select = `SELECT t.id, t.byline, t.kind, t.product, t.title, t.body, t.stars, t.stage,
    t.created, t.updated, t.author=? AS mine,
    EXISTS(SELECT 1 FROM votes WHERE topic=t.id AND author=?) AS voted,
    EXISTS(SELECT 1 FROM reports WHERE topic=t.id AND author=?) AS reported,
    (SELECT count(*) FROM replies WHERE topic=t.id) AS replies,
    (SELECT count(*) FROM votes WHERE topic=t.id) AS votes,
    ${admin ? "(SELECT count(*) FROM reports WHERE topic=t.id)" : "0"} AS reports
    FROM topics t`;
  const ratings = db
    .prepare(
      `SELECT product, round(avg(stars),1) AS average, count(*) AS count,
      max(CASE WHEN author=? THEN id END) AS own FROM topics WHERE stars IS NOT NULL
      GROUP BY product ORDER BY count DESC, average DESC, product`,
    )
    .bind(id);
  if (params.has("ratings")) return json((await ratings.all<Rating>()).results);
  if (topic !== null) {
    if (!uuid(topic)) return missing();
    const post = await db
      .prepare(select + " WHERE t.id=?")
      .bind(id, id, id, topic)
      .first<Topic>();
    if (!post) return missing();
    const replies = await db
      .prepare(
        `SELECT id,byline,body,created,author=? AS mine FROM replies
      WHERE topic=? ORDER BY created DESC,id DESC LIMIT ? OFFSET ?`,
      )
      .bind(id, topic, replySize + 1, page * replySize)
      .all<Reply>();
    return json({
      post,
      replies: replies.results.slice(0, replySize),
      more: replies.results.length > replySize,
    });
  }
  const filter: string[] = [],
    args: string[] = [id, id, id];
  for (const key of ["kind", "product", "stage"] as const) {
    const val = params.get(key);
    if (val) {
      filter.push("t." + key + "=?");
      args.push(val.slice(0, 120));
    }
  }
  if (params.get("mine") === "1") {
    filter.push(
      "(t.author=? OR EXISTS (SELECT 1 FROM replies WHERE topic=t.id AND author=?))",
    );
    args.push(id, id);
  }
  if (params.get("reports") === "1") {
    if (!admin) return denied();
    filter.push("EXISTS (SELECT 1 FROM reports WHERE topic=t.id)");
  }
  const q = params.get("q")?.trim().toLowerCase().slice(0, 80);
  if (q) {
    const products = matchingProducts(q);
    filter.push(
      "(instr(lower(t.title || ' ' || t.body || ' ' || t.byline),?) OR t.product IN (SELECT value FROM json_each(?)))",
    );
    args.push(q, JSON.stringify(products));
  }
  const where = filter.length ? " WHERE " + filter.join(" AND ") : "";
  const order = params.get("sort") === "top" ? "(votes+replies) DESC," : "";
  const list = db
    .prepare(
      select +
        where +
        " ORDER BY " +
        order +
        " t.created DESC,t.id DESC LIMIT ? OFFSET ?",
    )
    .bind(...args, pageSize + 1, page * pageSize);
  const [rows, scores, stages, flags] = await db.batch([
    list,
    ratings,
    db.prepare(
      "SELECT stage,count(*) AS count FROM topics WHERE kind='idea' GROUP BY stage",
    ),
    db.prepare(
      admin
        ? "SELECT count(DISTINCT topic) AS n FROM reports"
        : "SELECT 0 AS n",
    ),
  ]);
  return json({
    rows: rows.results.slice(0, pageSize),
    more: rows.results.length > pageSize,
    ratings: scores.results,
    stages: stages.results,
    flags: (flags.results[0] as { n: number })?.n || 0,
  });
}

export async function POST(request: Request) {
  const raw = await readBody(request, 16000);
  if (raw === null) return error("内容过长", 413);
  const member = await identify(request);
  if (!member) return error("请先登录", 401);
  if (
    !/^application\/json(?:;|$)/i.test(
      request.headers.get("content-type") || "",
    ) ||
    ![null, "same-origin"].includes(request.headers.get("sec-fetch-site"))
  )
    return denied();
  if (request.headers.get("x-zhiji-member") !== member.key) return changed();
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw);
    if (!data || typeof data !== "object") return error("内容格式有误");
  } catch {
    return error("内容格式有误");
  }
  const { id, admin, byline } = member;
  const { action, topic, reply, stage, on } = data;
  const db = env.DB,
    now = Date.now();
  if (!db) return error("社区暂时不可用", 503);
  const ok = (key: string) => json({ ok: true, topic: key });
  if (action === "create" || action === "edit") {
    let draft: Draft;
    try {
      draft = validateTopic(data);
    } catch (e) {
      return error((e as Error).message);
    }
    const { kind, product, stars, title, body } = draft;
    if (action === "edit") {
      if (!uuid(topic)) return missing();
      const result = await db
        .prepare(
          `UPDATE topics SET title=?,body=?,stars=?,updated=? WHERE id=? AND author=?
        AND product=? AND kind=? AND (kind!='idea' OR stage='open')`,
        )
        .bind(title, body, stars, now, topic, id, product, kind)
        .run();
      return result.meta.changes
        ? ok(topic)
        : error("仅作者可修改，已处理的建议请通过回复补充", 403);
    }
    const key = crypto.randomUUID();
    const result = await db
      .prepare(
        `INSERT OR IGNORE INTO topics
      (id,author,byline,kind,product,title,body,stars,created,updated)
      SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM topics WHERE author=? AND created>?)<6`,
      )
      .bind(
        key,
        id,
        byline,
        kind,
        product,
        title,
        body,
        stars,
        now,
        now,
        id,
        now - 60000,
      )
      .run();
    if (result.meta.changes) return ok(key);
    if (
      stars &&
      (await db
        .prepare(
          "SELECT id FROM topics WHERE author=? AND product=? AND stars IS NOT NULL",
        )
        .bind(id, product)
        .first())
    )
      return error("你已评价过这个产品，请在原评价上修改", 409);
    return error("发布较频繁，请稍后再试", 429);
  }
  if (!uuid(topic)) return missing();
  const existing = await db
    .prepare("SELECT author,kind FROM topics WHERE id=?")
    .bind(topic)
    .first<{ author: string; kind: string }>();
  if (!existing) return missing();
  if (action === "delete") {
    if (reply !== undefined) {
      if (!uuid(reply)) return missing();
      const res = await db
        .prepare(
          "DELETE FROM replies WHERE topic=? AND id=? AND (author=? OR ?=1)",
        )
        .bind(topic, reply, id, Number(admin))
        .run();
      if (!res.meta.changes) return denied();
    } else {
      if (!admin && existing.author !== id) return denied();
      await db.prepare("DELETE FROM topics WHERE id=?").bind(topic).run();
    }
  } else if (action === "reply") {
    let body: string;
    try {
      body = safeText(data.body, 600);
    } catch (e) {
      return error((e as Error).message);
    }
    const res = await db
      .prepare(
        `INSERT INTO replies (id,topic,author,byline,body,created)
      SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM replies WHERE author=? AND created>?)<15`,
      )
      .bind(crypto.randomUUID(), topic, id, byline, body, now, id, now - 60000)
      .run();
    if (!res.meta.changes) return error("回复较频繁，请稍后再试", 429);
  } else if (action === "vote" || action === "report") {
    if (typeof on !== "boolean") return error("请选择操作");
    const table = action === "vote" ? "votes" : "reports";
    await db
      .prepare(
        on
          ? "INSERT OR IGNORE INTO " + table + " (topic,author) VALUES(?,?)"
          : "DELETE FROM " + table + " WHERE topic=? AND author=?",
      )
      .bind(topic, id)
      .run();
  } else if (action === "stage") {
    if (!admin) return denied();
    if (
      existing.kind !== "idea" ||
      typeof stage !== "string" ||
      !Object.hasOwn(stageNames, stage)
    )
      return error("进度无效");
    await db
      .prepare("UPDATE topics SET stage=? WHERE id=?")
      .bind(stage, topic)
      .run();
  } else if (action === "resolve") {
    if (!admin) return denied();
    await db.prepare("DELETE FROM reports WHERE topic=?").bind(topic).run();
  } else return error("未知操作");
  return ok(topic);
}
