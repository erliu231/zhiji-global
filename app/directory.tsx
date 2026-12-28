"use client";
import { accountHeaders } from "./account";
import type { Rating } from "@/lib/community";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  Search,
  Box,
  Radio,
  Star,
} from "lucide-react";
import { tagText } from "@/lib/plain";
import { products } from "@/lib/products";
import { models, brands, type Brand } from "@/lib/catalog";
import { type Row, keys, boards, finite } from "@/lib/rank";
import { type Ranks } from "./use-ranks";
import { Area, Reload, Insignia, Starred, Details, matches } from "./ranking";
import { Logo, Follow } from "./widgets";
import type { useTracker } from "./use-tracker";
type T = ReturnType<typeof useTracker>;
const all = [
  ...brands.map((brand) => ({
    id: brand,
    brand,
    ...models[brand],
    url: "",
    repo: "",
    maker: "",
  })),
  ...products.map((p) => ({ ...p, brand: "" as const, aliases: "" })),
];
export const totalProducts = all.length;
const categories = [...new Set(all.map((x) => x.category))];
const label = (item: (typeof all)[number]) =>
  item.brand
    ? "更新动态"
    : item.repo
      ? "版本追踪"
      : item.maker
        ? "模型列表"
        : item.name === "Sora"
          ? "已停用"
          : "官网入口";
const byRelease = (x: Row, y: Row) =>
  (y.date || "").localeCompare(x.date || "");
function ModelGrid({
  rows,
  r,
  show,
}: {
  rows: Row[];
  r: Ranks;
  show: (x: Row) => void;
}) {
  return (
    <div className="v-catalog">
      {rows.map((x) => (
        <div className="panel v-card" key={x.id}>
          <div className="v-run">
            <Insignia name={x.name} />
            <button className="v-name" onClick={() => show(x)}>
              <b>{x.name}</b>
              <small>
                {x.org} · {x.area}
              </small>
            </button>
            <Starred id={x.id} name={x.name} r={r} />
          </div>
          <p>{x.info || tagText(x.tags) || x.date || "模型版本"}</p>
          <button className="v-open" onClick={() => show(x)}>
            {keys
              .filter((k) => finite(x.score[k]))
              .map((k) => boards[k][0])
              .join(" · ") || "查看能做什么及资料来源"}
            <ChevronRight />
          </button>
        </div>
      ))}
    </div>
  );
}
export function Directory({
  query,
  r,
  t,
  pick,
  review,
  followOnly = false,
  versions,
}: {
  query: string;
  r: Ranks;
  t: T;
  pick: (b: Brand) => void;
  review: (id: string) => void;
  followOnly?: boolean;
  versions?: () => void;
}) {
  const [ratings, setRatings] = useState<Rating[]>([]);
  useEffect(() => {
    const c = new AbortController();
    void fetch("/api/community?ratings=1", {
      headers: accountHeaders(),
      signal: c.signal,
      cache: "no-store",
    })
      .then(async (r) => {
        if (r.ok) setRatings(await r.json());
      })
      .catch(() => {});
    return () => c.abort();
  }, []);
  const [area, setArea] = useState(""),
    [kind, setKind] = useState(""),
    [status, setStatus] = useState(""),
    [limit, setLimit] = useState(18);
  const [modelView, modelsOnly] = useState(false),
    [maker, setMaker] = useState(""),
    [detail, show] = useState<Row | null>(null);
  const rows = r.data.model?.rows || [];
  const releases = Object.values(r.repo).flatMap((p) => p.rows);
  const saved = Object.values(r.data)
    .flatMap((v) => v?.rows || [])
    .filter(
      (x) => r.watched.includes(x.id) && matches(x.name + " " + x.org, query),
    );
  const filtered = all.filter(
    (x) =>
      (!followOnly || r.watched.includes(x.id)) &&
      (!area || x.region === area) &&
      (!kind || x.category === kind) &&
      (!status || status === label(x)) &&
      matches(
        [
          x.name,
          x.about,
          x.terms,
          x.aliases,
          x.maker,
          x.category,
          x.brand ? models[x.brand].org : "",
        ].join(" "),
        query,
      ),
  );
  const versionsList = rows
    .filter(
      (x) =>
        (!area || x.area === area) &&
        (!maker || x.maker === maker) &&
        matches(
          [x.name, x.org, x.id, x.tags, tagText(x.tags)].join(" "),
          query,
        ),
    )
    .sort(byRelease);
  const count = modelView ? versionsList.length : filtered.length;
  function clear(value = false) {
    modelsOnly(value);
    setKind("");
    setStatus("");
    setMaker("");
    setArea("");
    setLimit(18);
  }
  const vendors = new Map(rows.map((x) => [x.maker, x.org]));
  const checking = r.busy.some((x) => x.startsWith("feed") || x === "model");
  const stale = new Set(
    Object.values(r.repo).flatMap((p) =>
      p.fallback ? p.rows.map((item) => item.id) : p.missing || [],
    ),
  );
  if (followOnly && !filtered.length && !saved.length) return null;
  return (
    <div className={followOnly ? "v-atlas v-follow" : "wrap v-atlas"}>
      {followOnly ? (
        <>
          <h2>我的星标</h2>
          <p className="v-note">
            星标会和关注、收藏一起保存。可以在设置里查看同步状态。
          </p>
          <ModelGrid rows={saved} r={r} show={show} />
        </>
      ) : (
        <>
          <div className="v-top">
            <div>
              <h1>智能体库</h1>
              <small>
                {all.length} 个产品与系列 · {rows.length} 个模型版本
              </small>
            </div>
            <div className="v-run">
              <Area
                value={area}
                select={(a) => {
                  setArea(a);
                  setLimit(18);
                }}
              />
              <Reload active={checking} action={r.refreshLibrary} />
            </div>
          </div>
          <div className="v-tabs">
            <button onClick={() => clear()} aria-pressed={!modelView}>
              <Box />
              产品目录
            </button>
            <button onClick={() => clear(true)} aria-pressed={modelView}>
              <Search />
              模型列表
            </button>
            <button onClick={versions}>
              <Radio />
              动态档案
            </button>
          </div>
          <div className="v-controls">
            {!modelView ? (
              <>
                <select
                  aria-label="产品分类"
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value);
                    setLimit(18);
                  }}
                >
                  <option value="">全部分类</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select
                  aria-label="收录方式"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setLimit(18);
                  }}
                >
                  <option value="">全部来源</option>
                  {[
                    "更新动态",
                    "版本追踪",
                    "模型列表",
                    "官网入口",
                    "已停用",
                  ].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </>
            ) : (
              <select
                aria-label="模型机构"
                value={maker}
                onChange={(e) => {
                  setMaker(e.target.value);
                  setLimit(18);
                }}
              >
                <option value="">全部机构</option>
                {[...vendors].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name} · {id}
                  </option>
                ))}
              </select>
            )}
            <small>共 {count} 项</small>
          </div>
          <p className="v-note">
            {modelView
              ? "按 modelgrep 记录的发布日期排列。点模型名称可以看它能做什么、能读多少资料和使用费用。"
              : "点「更新动态」看变化和用法。「版本追踪」列出最近五次发布，「官网入口」可直接访问产品网站。点星标后可在「我的关注」里找到它。"}{" "}
            {checking
              ? "正在检查更新…"
              : (modelView ? r.data.model?.fallback : stale.size > 0)
                ? "部分内容显示上次保存的记录。"
                : ""}
          </p>
        </>
      )}
      {modelView ? (
        <ModelGrid rows={versionsList.slice(0, limit)} r={r} show={show} />
      ) : (
        <div className="v-catalog">
          {filtered.slice(0, limit).map((x) => {
            const log = releases.filter((v) => v.id === x.id);
            const latest = x.brand
              ? t.entries.find((e) => e.brand === x.brand)
              : null;
            const match = x.maker
              ? rows.filter((v) => v.maker === x.maker).sort(byRelease)
              : [];
            const brand = x.brand;
            const rating = ratings.find((item) => item.product === x.id);
            return (
              <div className="v-card panel" key={x.id}>
                <div className="v-run">
                  {brand ? <Logo brand={brand} /> : <Insignia name={x.name} />}
                  <div className="v-name">
                    <b>{x.name}</b>
                    <small>
                      {x.region} · {x.category}
                    </small>
                  </div>
                  {brand ? (
                    <Follow brand={brand} t={t} />
                  ) : (
                    <Starred r={r} id={x.id} name={x.name} />
                  )}
                </div>
                <p>{x.about}</p>
                <button
                  className="c-review-link"
                  aria-label={"查看" + x.name + "的社区评价"}
                  onClick={() => review(x.id)}
                >
                  <Star fill={rating ? "currentColor" : "none"} />
                  {rating
                    ? rating.average.toFixed(1) +
                      " · " +
                      rating.count +
                      " 条评价"
                    : "查看与撰写评价"}
                </button>
                {brand ? (
                  <button className="v-open" onClick={() => pick(brand)}>
                    <span>更新动态 · {latest?.title || "查看记录"}</span>
                    <ChevronRight />
                  </button>
                ) : log.length ? (
                  <details>
                    <summary>
                      {stale.has(x.id) ? "上次记录" : "版本追踪"} · {log[0].tag}
                    </summary>
                    {log.map((l) => (
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        key={l.url}
                      >
                        <time>{l.date}</time> {l.tag}
                        <ArrowUpRight />
                      </a>
                    ))}
                    <a href={x.url} target="_blank" rel="noreferrer">
                      全部发布记录
                      <ArrowUpRight />
                    </a>
                  </details>
                ) : (
                  <div className="v-links">
                    {match.length > 0 && (
                      <button
                        onClick={() => {
                          clear(true);
                          setMaker(x.maker!);
                          window.scrollTo(0, 0);
                        }}
                      >
                        查看 {match.length} 个版本
                      </button>
                    )}
                    <a href={x.url} target="_blank" rel="noreferrer">
                      {x.name === "Sora"
                        ? "停用公告"
                        : x.repo
                          ? "版本来源"
                          : "访问官网"}
                      <ArrowUpRight />
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {!count && !followOnly && (
        <p className="v-empty">暂无匹配项目，请切换分类或清除顶部搜索。</p>
      )}
      {count > limit && (
        <button className="v-load" onClick={() => setLimit(limit + 30)}>
          查看更多 · 剩余 {count - limit} 项
        </button>
      )}
      {!!detail && <Details list={[detail]} r={r} close={() => show(null)} />}
    </div>
  );
}
