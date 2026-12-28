"use client";
import { useEffect, useState, useRef } from "react";
import {
  Check,
  CircleAlert,
  Flag,
  Lightbulb,
  Link2,
  MessagesSquare,
  MessageCircle,
  PencilLine,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { accountHeaders, type Account } from "./account";
import { Modal } from "./widgets";
import { Invitation } from "./invitation";
import { until } from "./beta";
import {
  subjects,
  subjectNames,
  kindNames,
  stageNames,
  type BoardData,
  type DetailData,
  type Topic,
  type TopicKind,
  type Rating,
  type Draft,
  type Stage,
} from "@/lib/community";

const kinds = Object.keys(kindNames) as TopicKind[];
const stages = Object.keys(stageNames) as Stage[];
const date = (n: number) =>
  new Date(n + 28800000).toISOString().slice(0, 16).replace("T", " ");
const icons = { talk: MessagesSquare, review: Star, idea: Lightbulb };
const actions = { talk: "发起讨论", review: "写评价", idea: "提建议" };
const prompts = {
  talk: [
    "你在哪件事上用到了智能体？",
    "说说使用场景、操作步骤，或者你遇到的问题。",
  ],
  review: [
    "一句话概括这次体验",
    "你用的是哪个版本？分享一次实际任务，聊聊优点和不足。",
  ],
  idea: [
    "你希望智迹改进什么？",
    "你在哪个页面遇到了什么问题？希望它如何改进？",
  ],
};
type Editor = Draft & { id?: string };
type Filters = {
  kind: TopicKind | "";
  product: string;
  stage: string;
  mine: boolean;
  reports: boolean;
  top: boolean;
  page: number;
};
const defaults: Filters = {
  kind: "",
  product: "",
  stage: "",
  mine: false,
  reports: false,
  top: false,
  page: 0,
};
function useData<T>(params: string | null, reload: number) {
  const [state, set] = useState<{ url: string; result?: T; error?: string }>();
  useEffect(() => {
    if (params === null) {
      set(undefined);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    let alive = true;
    async function load() {
      try {
        const r = await fetch("/api/community?" + params, {
          cache: "no-store",
          headers: accountHeaders(),
          signal: controller.signal,
        });
        const data = (await r.json()) as T & { error?: string };
        if (alive)
          set(
            r.ok
              ? { url: params!, result: data }
              : { url: params!, error: data.error || "请稍后再试" },
          );
      } catch {
        if (alive)
          set({ url: params!, error: "暂时无法读取社区，请检查网络后重试" });
      } finally {
        clearTimeout(timer);
      }
    }
    void load();
    return () => {
      alive = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [params, reload]);
  return state?.url === params ? state : undefined;
}

function Options({ label }: { label: string }) {
  return (
    <>
      <option value="">{label}</option>
      <option value="zhiji">智迹全球版</option>
      {subjects.map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
    </>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="c-stars" aria-label={n + " 星"}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} fill="currentColor" className={i > n ? "off" : ""} />
      ))}
    </span>
  );
}
function Byline({
  name,
  timestamp,
  edited = false,
}: {
  name: string;
  timestamp: number;
  edited?: boolean;
}) {
  return (
    <div className="c-by">
      <span className="c-avatar">
        {name === "智迹团队" ? (
          <img src="/favicon.svg" alt="" />
        ) : (
          <UserRound />
        )}
      </span>
      <b>{name}</b>
      <time>
        {date(timestamp)}
        {edited && " · 已编辑"}
      </time>
    </div>
  );
}
function Badge({ post }: { post: Topic }) {
  return (
    <div className="c-tags">
      <span className={"c-kind " + post.kind}>{kindNames[post.kind]}</span>
      {post.product && post.kind !== "idea" && (
        <b>{subjectNames.get(post.product)}</b>
      )}
      {post.kind === "idea" && (
        <span className={"c-status " + post.stage}>
          {stageNames[post.stage]}
        </span>
      )}
      {!!post.stars && <Stars n={post.stars} />}
      {post.reports > 0 && (
        <span className="c-warn">{post.reports} 条举报</span>
      )}
    </div>
  );
}

function Illustration() {
  return (
    <svg className="c-art" viewBox="0 0 290 186" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="bubble" x1="0%" y1="0%" x2="90%" y2="100%">
          <stop stopColor="#79adff" />
          <stop offset="0.6" stopColor="#3969f6" />
          <stop offset="1" stopColor="#5447dd" />
        </linearGradient>
        <linearGradient id="small" x1="5%" y1="20%" x2="90%" y2="100%">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#e4f0ff" />
        </linearGradient>
      </defs>
      <g transform="rotate(-17 145 90)" stroke="#fff" strokeWidth="1.3">
        <ellipse cx="144" cy="100" rx="144" ry="55" />
        <ellipse cx="144" cy="100" rx="118" ry="38" strokeDasharray="4 6" />
        <circle cx="16" cy="125" r="4" fill="#7d9bfa" />
        <circle cx="264" cy="70" r="4" fill="#ffbd45" />
      </g>
      <g transform="rotate(-10 120 84)">
        <path
          d="M50 65Q50 32 82 32H155Q188 32 188 64V96Q188 126 156 126H111L82 145Q76 149 76 141V126Q50 123 50 95Z"
          fill="#4260cc"
          opacity=".24"
          transform="translate(1 7)"
        />
        <path
          d="M50 65Q50 32 82 32H155Q188 32 188 64V96Q188 126 156 126H111L82 145Q76 149 76 141V126Q50 123 50 95Z"
          fill="url(#bubble)"
          stroke="#b1caff"
          strokeWidth="2"
        />
        {[86, 116, 146].map((x) => (
          <circle key={x} cx={x} cy="77" r="8" fill="white" />
        ))}
      </g>
      <g transform="rotate(12 195 113)">
        <path
          d="M146 104Q146 81 169 81H215Q239 81 239 104V124Q239 145 224 146V158Q224 164 219 160L199 147H168Q146 147 146 125Z"
          fill="#647bcb"
          opacity=".25"
          transform="translate(0 6)"
        />
        <path
          d="M146 104Q146 81 169 81H215Q239 81 239 104V124Q239 145 224 146V158Q224 164 219 160L199 147H168Q146 147 146 125Z"
          fill="url(#small)"
          stroke="white"
          strokeWidth="2"
        />
        <path
          d="M192 94L198 106L212 108L202 118L204 132L192 125L180 132L182 118L172 108L186 106Z"
          fill="#ffbd42"
          stroke="#ffa323"
          strokeLinejoin="round"
        />
      </g>
      <path
        d="M211 17q2 14 15 16q-13 2-15 16q-2-14-15-16q13-2 15-16"
        fill="#ffa834"
      />
      <path
        d="M34 54q2 9 11 11q-9 2-11 11q-2-9-11-11q9-2 11-11"
        fill="#839bff"
      />
    </svg>
  );
}
function Composer({
  initial,
  ratings,
  busy,
  byline,
  publish,
  open,
}: {
  initial: Editor;
  ratings: Rating[];
  busy: boolean;
  byline: string;
  publish: (draft: Editor) => void;
  open: (id: string) => void;
}) {
  const [draft, set] = useState(initial);
  const change = (patch: Partial<Editor>) =>
    set((current) => ({ ...current, ...patch }));
  const { kind, product, stars, title, body } = draft;
  const own =
    !initial.id &&
    kind === "review" &&
    ratings.find((x) => x.product === product)?.own;
  return (
    <form
      className="c-edit"
      onSubmit={(e) => {
        e.preventDefault();
        if (!own && !busy) publish(draft);
      }}
    >
      <div className="c-muted">
        以 <b>{byline}</b> 的身份发布 · 所有内测成员可见
      </div>
      {kind !== "idea" && (
        <label>
          关联产品
          <select
            aria-label="关联产品"
            required={kind === "review"}
            value={product}
            disabled={!!initial.id}
            onChange={(e) => change({ product: e.target.value })}
          >
            <Options
              label={kind === "talk" ? "不限产品" : "选择要评价的产品"}
            />
          </select>
        </label>
      )}
      {own ? (
        <div className="c-existing">
          你已评价过这个产品。
          <button type="button" onClick={() => open(own)}>
            查看或修改原评价
          </button>
        </div>
      ) : (
        <>
          {kind === "review" && (
            <div className="c-rate">
              使用评分
              <div>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-label={n + " 星"}
                    aria-pressed={stars === n}
                    onClick={() => change({ stars: n })}
                  >
                    <Star
                      className={n <= (stars || 0) ? "active" : ""}
                      fill="currentColor"
                    />
                  </button>
                ))}
                <span>
                  {
                    [
                      "点击星星打分",
                      "很不满意",
                      "不太满意",
                      "一般",
                      "满意",
                      "非常满意",
                    ][stars || 0]
                  }
                </span>
              </div>
            </div>
          )}
          <label>
            标题
            <input
              required
              maxLength={60}
              value={title}
              placeholder={prompts[kind][0]}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <label>
            正文
            <textarea
              required
              maxLength={2000}
              rows={6}
              value={body}
              placeholder={prompts[kind][1]}
              onChange={(e) => change({ body: e.target.value })}
            />
          </label>
          <div className="c-footnote">
            请勿发布个人信息、密钥或未公开的资料。
            <span>{body.length} / 2000</span>
          </div>
          <button
            className="c-primary"
            disabled={
              busy ||
              !body.trim() ||
              !title.trim() ||
              (kind === "review" && (!stars || !product))
            }
          >
            <Send />
            {busy ? "保存中…" : initial.id ? "保存修改" : "确认发布"}
          </button>
        </>
      )}
    </form>
  );
}
export function Community({
  account,
  query,
  clearSearch,
  product,
}: {
  account: Account;
  query: string;
  clearSearch: () => void;
  product: string;
}) {
  const [filters, setFilters] = useState<Filters>({
    ...defaults,
    product,
    kind: product ? "review" : "",
  });
  const [keyword, search] = useState(query);
  const [revision, bump] = useState(0);
  const [opened, select] = useState(
    () => location.hash.match(/^#community\/([a-f0-9-]{36})$/)?.[1] || "",
  );
  const [page, setPage] = useState(0);
  const [editor, edit] = useState<Editor | null>(null);
  const [reply, write] = useState("");
  const [pending, wait] = useState(false);
  const [message, warn] = useState("");
  const [copied, markCopied] = useState(false);
  const lock = useRef(false);
  const { admin, byline } = account;
  const reload = () => bump((x) => x + 1);
  const { kind, top, mine, reports, stage } = filters;
  const params = new URLSearchParams({
    kind,
    stage,
    product: filters.product,
    q: keyword,
    page: String(filters.page),
    mine: mine ? "1" : "0",
    reports: reports ? "1" : "0",
    sort: top ? "top" : "new",
  });
  const list = useData<BoardData>(
    account.key ? params.toString() : null,
    revision,
  );
  const detail = useData<DetailData>(
    account.key && opened ? "topic=" + opened + "&page=" + page : null,
    revision,
  );
  const data = list?.result,
    post = detail?.result?.post;
  const ratings = data?.ratings || [],
    rating = ratings.find((r) => r.product === filters.product);
  const totalIdeas = data?.stages.reduce((sum, s) => sum + s.count, 0) || 0;
  const hasFilter = !!(
    filters.product ||
    keyword ||
    mine ||
    reports ||
    stage ||
    filters.page
  );
  const modal = !!(editor || opened);
  useEffect(() => {
    if (keyword === query) return;
    const id = window.setTimeout(() => {
      search(query);
      setFilters((f) => ({ ...f, page: 0 }));
    }, 220);
    return () => clearTimeout(id);
  }, [keyword, query]);
  useEffect(() => {
    if (!opened) history.replaceState(null, "", "#community");
    else history.replaceState(null, "", "#community/" + opened);
  }, [opened]);
  useEffect(() => {
    const update = () => {
      if (!document.hidden && !lock.current) reload();
    };
    window.addEventListener("focus", update);
    const id = window.setInterval(update, 60000);
    return () => {
      window.removeEventListener("focus", update);
      window.clearInterval(id);
    };
  }, []);
  function filter(patch: Partial<Filters>, reset = false) {
    if (reset) {
      clearSearch();
      search("");
    }
    setFilters({ ...(reset ? defaults : filters), page: 0, ...patch });
    warn("");
  }
  function open(id: string) {
    select(id);
    edit(null);
    write("");
    setPage(0);
    warn("");
    markCopied(false);
  }
  function close() {
    if (lock.current) return;
    if (editor) {
      edit(null);
      warn("");
    } else open("");
  }
  function compose(type: TopicKind, title = "") {
    if (type === "review" && rating?.own) {
      open(rating.own);
      return;
    }
    warn("");
    edit({
      kind: type,
      product: type === "idea" ? "zhiji" : filters.product,
      stars: null,
      title,
      body: "",
    });
  }
  async function act(
    action: string,
    input: Record<string, unknown> = {},
    then?: (id: string) => void,
  ) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      const r = await fetch("/api/community", {
        method: "POST",
        cache: "no-store",
        headers: { ...accountHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ action, topic: opened, ...input }),
        signal: AbortSignal.timeout(15000),
      });
      const result = (await r.json()) as {
        ok?: boolean;
        error?: string;
        topic: string;
      };
      if (!r.ok || !result.ok) {
        warn(result.error || "未能保存，请稍后再试");
        return;
      }
      then?.(result.topic);
      reload();
    } catch {
      warn("网络异常，暂时无法确认结果。请刷新核对后再试。");
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function publish(draft: Editor) {
    void act(
      draft.id ? "edit" : "create",
      { ...draft, topic: draft.id },
      (id) => {
        if (!draft.id)
          filter(
            {
              kind: draft.kind,
              product: draft.kind === "review" ? draft.product : "",
            },
            true,
          );
        open(id);
      },
    );
  }
  function remove(reply?: string) {
    if (
      !window.confirm(
        reply
          ? "确认删除这条回复？"
          : "确认删除整个帖子及其回复、点赞和评分？此操作无法撤销。",
      )
    )
      return;
    void act("delete", { reply }, () => {
      if (!reply) {
        open("");
        filter({});
      } else setPage(0);
    });
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        location.origin + "/#community/" + opened,
      );
      markCopied(true);
    } catch {
      warn("复制失败，可直接复制当前地址栏中的链接");
    }
  }
  function failure(text: string) {
    return (
      <div className="c-empty">
        <CircleAlert />
        <b>{text}</b>
        <button className="c-text" onClick={reload}>
          重新加载
        </button>
      </div>
    );
  }
  const notice = message && (
    <div role="alert" className="c-error">
      <CircleAlert />
      {message}
      <button aria-label="收起提示" onClick={() => warn("")}>
        <X />
      </button>
    </div>
  );
  if (!account.key)
    return (
      <main className="wrap c-board">
        <div className="panel c-empty">
          <ShieldCheck />
          <h1>智迹社区 · 邀请内测</h1>
          <p>请使用有效邀请链接进入社区。</p>
          <button className="c-primary" onClick={() => location.reload()}>
            重新检查内测资格
          </button>
        </div>
      </main>
    );
  return (
    <main className="wrap c-board">
      <div className="c-main">
        <section className="c-hero">
          <Illustration />
          <h1>
            智迹社区 <small>内测</small>
          </h1>
          <p>交流智能体的真实体验，一起改进智迹。</p>
          <div className="c-actions">
            {kinds.map((k) => {
              const Icon = icons[k];
              return (
                <button
                  key={k}
                  className={k === "talk" ? "c-primary" : "c-light"}
                  onClick={() => compose(k)}
                >
                  <Icon />
                  {k === "review" && rating?.own ? "我的评价" : actions[k]}
                </button>
              );
            })}
          </div>
        </section>
        <section className="c-feed panel">
          <div className="c-tabs">
            {(["", ...kinds] as const).map((k) => (
              <button
                key={k}
                aria-pressed={!reports && !mine && k === kind}
                onClick={() => filter({ kind: k }, true)}
              >
                {k ? kindNames[k] : "全部帖子"}
              </button>
            ))}
            <button
              className="c-reload"
              aria-label="刷新社区"
              title="刷新社区"
              onClick={reload}
            >
              <RefreshCw />
            </button>
          </div>
          <div className="c-tools">
            {kind === "idea" ? (
              <select
                aria-label="筛选建议进度"
                value={stage}
                onChange={(e) => filter({ stage: e.target.value })}
              >
                <option value="">全部进度</option>
                {stages.map((s) => (
                  <option key={s} value={s}>
                    {stageNames[s]}
                  </option>
                ))}
              </select>
            ) : (
              <select
                aria-label="筛选社区产品"
                value={filters.product}
                onChange={(e) => filter({ product: e.target.value })}
              >
                <Options label="全部产品" />
              </select>
            )}
            {hasFilter && (
              <button className="c-clear" onClick={() => filter({}, true)}>
                {reports
                  ? "待处理举报"
                  : mine
                    ? "我的参与"
                    : keyword
                      ? "清空搜索"
                      : "清除筛选"}
                <X />
              </button>
            )}
            <div>
              <button
                aria-pressed={!top}
                onClick={() => filter({ top: false })}
              >
                最新
              </button>
              <button aria-pressed={top} onClick={() => filter({ top: true })}>
                热门
              </button>
            </div>
          </div>
          {filters.product && (
            <div className="c-product">
              <b>{subjectNames.get(filters.product)}</b>
              {rating ? (
                <span>
                  <Star fill="currentColor" />
                  {rating.average.toFixed(1)} · {rating.count} 条评价
                </span>
              ) : (
                data && <span>尚无评分</span>
              )}
              <button className="c-text" onClick={() => compose("review")}>
                {rating?.own ? "我的评价" : "写评价"}
              </button>
            </div>
          )}
          {!modal && notice}
          {!list ? (
            <div className="c-empty" role="status">
              正在加载社区…
            </div>
          ) : list.error ? (
            failure(list.error)
          ) : data?.rows.length ? (
            data.rows.map((row) => (
              <article className="c-post" key={row.id}>
                <Badge post={row} />
                <button className="c-title" onClick={() => open(row.id)}>
                  {row.title}
                </button>
                <p>{row.body}</p>
                <div className="c-bottom">
                  <Byline
                    name={row.byline}
                    timestamp={row.created}
                    edited={row.updated > row.created}
                  />
                  <button
                    aria-pressed={!!row.voted}
                    aria-label={(row.voted ? "取消赞同" : "赞同") + row.title}
                    disabled={pending}
                    onClick={() =>
                      act("vote", { topic: row.id, on: !row.voted })
                    }
                  >
                    <ThumbsUp />
                    {row.votes || "赞同"}
                  </button>
                  <button
                    onClick={() => open(row.id)}
                    aria-label={"查看回复 " + row.title}
                  >
                    <MessageCircle />
                    {row.replies || "回复"}
                  </button>
                </div>
              </article>
            ))
          ) : hasFilter ? (
            <div className="c-empty">
              <MessagesSquare />
              <b>
                {reports
                  ? "暂时没有待处理的举报"
                  : mine
                    ? "还没有参与讨论"
                    : filters.product && !keyword
                      ? "还没有相关帖子"
                      : "没有找到匹配的帖子"}
              </b>
              {filters.product && !keyword ? (
                <button
                  className="c-text"
                  onClick={() => compose(kind || "talk")}
                >
                  {actions[kind || "talk"]}
                </button>
              ) : (
                <button className="c-text" onClick={() => filter({}, true)}>
                  浏览全部帖子
                </button>
              )}
            </div>
          ) : (
            <div className="c-start">
              <h2>
                {kind
                  ? "还没有" + kindNames[kind] + "，来写第一条吧"
                  : "从感兴趣的话题开始"}
              </h2>
              <p>选择一个话题，打开编辑器写下你的想法。</p>
              {(kind ? [kind] : kinds).map((k) => {
                const Icon = icons[k];
                const text = {
                  talk: "最近哪个智能体帮你省下了时间？",
                  review: "给你最常用的智能体打个分",
                  idea: "你希望智迹下一版增加什么功能？",
                }[k];
                return (
                  <button key={k} className={k} onClick={() => compose(k)}>
                    <span>
                      <Icon />
                    </span>
                    {text}
                    <PencilLine />
                  </button>
                );
              })}
            </div>
          )}
          {(filters.page > 0 || data?.more) && (
            <div className="c-pages">
              <button
                disabled={!filters.page}
                onClick={() => filter({ page: filters.page - 1 })}
              >
                上一页
              </button>
              第 {filters.page + 1} 页
              <button
                disabled={!data?.more}
                onClick={() => {
                  filter({ page: filters.page + 1 });
                  window.scrollTo(0, 0);
                }}
              >
                下一页
              </button>
            </div>
          )}
        </section>
      </div>
      <div className="c-rail">
        <section className="panel c-profile">
          <div className="c-id">
            <span className="c-avatar">
              {admin ? <img src="/favicon.svg" alt="" /> : <UserRound />}
            </span>
            <div>
              <b>{byline}</b>
              <small>{admin ? "社区管理员" : "内测成员"}</small>
            </div>
          </div>
          {admin ? (
            <Invitation />
          ) : account.expires ? (
            <div className="beta-expiry">
              有效至 {until(account.expires)}（北京时间）
            </div>
          ) : null}
          <button
            aria-pressed={mine}
            onClick={() => filter({ mine: !mine }, true)}
          >
            <MessagesSquare />
            我的参与
          </button>
          {admin && (
            <button
              aria-pressed={reports}
              onClick={() => filter({ reports: !reports }, true)}
            >
              <Flag />
              举报管理 {data?.flags ? "· " + data.flags : ""}
            </button>
          )}
        </section>
        <section className="panel c-stages">
          <h2>
            <Lightbulb />
            建议进度<button onClick={() => compose("idea")}>提建议</button>
          </h2>
          {data && totalIdeas === 0 ? (
            <p>建议提交后，可在这里查看采纳情况和开发进度。</p>
          ) : (
            stages.map((s) => (
              <button
                key={s}
                aria-pressed={stage === s}
                onClick={() => filter({ kind: "idea", stage: s }, true)}
              >
                <i className={s} />
                {stageNames[s]}
                <b>
                  {data?.stages.find((item) => item.stage === s)?.count ??
                    (data ? "0" : "…")}
                </b>
              </button>
            ))
          )}
        </section>
        {!!ratings.length && (
          <section className="panel c-scores">
            <h2>
              <Star />
              社区评分
            </h2>
            {ratings.slice(0, 5).map((row) => (
              <button
                key={row.product}
                onClick={() =>
                  filter({ product: row.product, kind: "review" }, true)
                }
              >
                {subjectNames.get(row.product)}
                <small>{row.count} 条</small>
                <Star fill="currentColor" />
                {row.average.toFixed(1)}
              </button>
            ))}
            <p>来自成员的使用体验，每人每款产品计一次分。</p>
          </section>
        )}
        <section className="panel c-rules">
          <h2>
            <ShieldCheck />
            社区约定
          </h2>
          <p>分享亲身体验，友善交流。内容对内测成员可见，发帖使用系统昵称。</p>
          <p>请勿发布广告、联系方式或密钥。发现不当内容，可在帖子内举报。</p>
        </section>
      </div>
      {modal && (
        <Modal
          key={editor ? "edit" : opened}
          title={
            editor
              ? editor.id
                ? "修改内容"
                : actions[editor.kind]
              : "帖子详情"
          }
          close={close}
        >
          <div className="c-dialog">
            {notice}
            {editor ? (
              <Composer
                initial={editor}
                ratings={ratings}
                busy={pending}
                byline={byline}
                open={open}
                publish={publish}
              />
            ) : detail?.error ? (
              failure(detail.error)
            ) : !post ? (
              <div className="c-empty">正在加载帖子…</div>
            ) : (
              <>
                <Badge post={post} />
                <h2>{post.title}</h2>
                <Byline
                  name={post.byline}
                  timestamp={post.created}
                  edited={post.updated > post.created}
                />
                <p className="c-body">{post.body}</p>
                <div className="c-row">
                  <button
                    aria-pressed={!!post.voted}
                    disabled={pending}
                    onClick={() => act("vote", { on: !post.voted })}
                  >
                    <ThumbsUp />
                    {post.voted ? "已赞同" : "赞同"} {post.votes}
                  </button>
                  <button onClick={copy}>
                    {copied ? <Check /> : <Link2 />}
                    {copied ? "已复制" : "复制链接"}
                  </button>
                  {!!post.mine &&
                    (post.kind !== "idea" || post.stage === "open") && (
                      <button
                        onClick={() => {
                          warn("");
                          edit({
                            id: post.id,
                            product: post.product,
                            kind: post.kind,
                            body: post.body,
                            title: post.title,
                            stars: post.stars,
                          });
                        }}
                      >
                        <PencilLine />
                        修改
                      </button>
                    )}
                  {!admin && (
                    <button
                      disabled={pending}
                      aria-pressed={!!post.reported}
                      title="举报本帖或其中的回复"
                      onClick={() => act("report", { on: !post.reported })}
                    >
                      <Flag />
                      {post.reported ? "撤销举报" : "举报"}
                    </button>
                  )}
                  {(!!post.mine || admin) && (
                    <button
                      className="c-delete"
                      disabled={pending}
                      onClick={() => remove()}
                    >
                      <Trash2 />
                      删除
                    </button>
                  )}
                </div>
                {!!post.reported && (
                  <p className="c-muted">
                    已提交管理员，审核范围包括本帖及全部回复。
                  </p>
                )}
                {admin && (!!post.reports || post.kind === "idea") && (
                  <div className="c-admin">
                    {post.kind === "idea" && (
                      <label>
                        建议进度{" "}
                        <select
                          value={post.stage}
                          disabled={pending}
                          onChange={(e) =>
                            act("stage", { stage: e.target.value })
                          }
                        >
                          {stages.map((s) => (
                            <option key={s} value={s}>
                              {stageNames[s]}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {!!post.reports && (
                      <button
                        className="c-text"
                        disabled={pending}
                        onClick={() => act("resolve")}
                      >
                        <Check />
                        标记举报已处理
                      </button>
                    )}
                  </div>
                )}
                <form
                  className="c-reply"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (reply.trim())
                      void act("reply", { body: reply }, () => {
                        write("");
                        setPage(0);
                      });
                  }}
                >
                  <h3>回复 · {post.replies}</h3>
                  <textarea
                    value={reply}
                    rows={3}
                    placeholder="写下你的看法，请勿透露隐私…"
                    aria-label="回复内容"
                    maxLength={600}
                    onChange={(e) => write(e.target.value)}
                  />
                  <div className="c-footnote">
                    {byline} · {reply.length} / 600
                    <button
                      className="c-primary"
                      disabled={pending || !reply.trim()}
                    >
                      <Send />
                      发布回复
                    </button>
                  </div>
                </form>
                {detail?.result?.replies.map((r) => (
                  <div className="c-comment" key={r.id}>
                    <Byline name={r.byline} timestamp={r.created} />
                    <p className="c-body">{r.body}</p>
                    {(admin || !!r.mine) && (
                      <button
                        className="c-delete"
                        disabled={pending}
                        onClick={() => remove(r.id)}
                      >
                        删除回复
                      </button>
                    )}
                  </div>
                ))}
                {(page > 0 || detail?.result?.more) && (
                  <div className="c-pages">
                    <button disabled={!page} onClick={() => setPage(page - 1)}>
                      较新回复
                    </button>
                    第 {page + 1} 页
                    <button
                      disabled={!detail?.result?.more}
                      onClick={() => setPage(page + 1)}
                    >
                      较早回复
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </Modal>
      )}
    </main>
  );
}
