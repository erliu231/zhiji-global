"use client";
import { SourceReport } from "./source-report";

import { useState, useEffect, useRef } from "react";
import {
  Search,
  Flame,
  Bell,
  Settings,
  ChevronDown,
  RefreshCw,
  CalendarDays,
  Bookmark,
  Heart,
  LayoutGrid,
  Newspaper,
  X,
  CheckCheck,
  Layers,
  Inbox,
  ExternalLink,
  Monitor,
  Globe2,
  SlidersHorizontal,
  CircleCheck,
  Info,
  Trophy,
  MessagesSquare,
} from "lucide-react";
import { Community } from "./community";
import type { Account } from "./account";
import { Access, until } from "./beta";
import "./beta.css";
import { LinkSeat } from "./link-seat";
import { useRanks } from "./use-ranks";
import { Ranking, RankTeaser } from "./ranking";
import { Directory, totalProducts } from "./directory";
import {
  beijingDay,
  brands,
  categories,
  models,
  kinds,
  failureLabels,
  sourceIds,
  sources,
  type Brand,
  type Entry,
} from "@/lib/catalog";
import {
  Article,
  Calendar,
  Detail,
  Featured,
  Follow,
  Logo,
  Modal,
} from "./widgets";
import { ReleaseGroup } from "./release-group";
import { groupUpdates } from "@/lib/readable";
import { tagLabel, kindLabel } from "@/lib/plain";
import { ranked, priorityReason } from "@/lib/insight";
import { MorningTeaser, Report } from "./brief";
import { useTracker } from "./use-tracker";

const tabs = [
  "动态首页",
  "智能体库",
  "我的关注",
  "我的收藏",
  "全球榜单",
  "社区",
];
const icons = [Newspaper, LayoutGrid, Heart, Bookmark, Trophy, MessagesSquare];
const format = (ts: number) =>
  new Date(ts + 28800000).toISOString().slice(5, 16).replace("T", " ");
const normalize = (s: string) => s.toLowerCase().replace(/[\s.\-_]/g, "");
type Sheet =
  | "brief"
  | "news"
  | "settings"
  | "calendar"
  | "detail"
  | "filter"
  | "install"
  | "search";

export default function Home() {
  return <Access>{(account) => <Dashboard account={account} />}</Access>;
}

function Dashboard({ account }: { account: Account }) {
  const [communityProduct, setCommunityProduct] = useState("");
  const [communityKey, resetCommunity] = useState(0);
  const t = useTracker();
  const { entries, marks, status, refreshing } = t;
  const [important, setImportant] = useState(false);
  const [issue, setIssue] = useState("");
  const [fromBrief, setFromBrief] = useState(false);
  const [tab, setTab] = useState(0);
  const ranks = useRanks(t, tab);
  const [versions, setVersions] = useState(false);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState<Brand | "">("");
  const [area, setArea] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");
  const [date, setDate] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [detail, setDetail] = useState<Entry | null>(null);
  const [limit, setLimit] = useState(10);
  // A page can be rendered before midnight and opened on the next Beijing day.
  const [today, setToday] = useState("");
  const [install, setInstall] = useState<
    (Event & { prompt: () => Promise<void> }) | null
  >(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const syncDay = () => setToday(beijingDay());
    syncDay();
    const check = window.setInterval(syncDay, 60000);
    window.addEventListener("focus", syncDay);
    const installer = (e: Event) => {
      e.preventDefault();
      setInstall(e as Event & { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", installer);
    return () => {
      clearInterval(check);
      window.removeEventListener("focus", syncDay);
      window.removeEventListener("beforeinstallprompt", installer);
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !sheet &&
        e.key === "/" &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          document.querySelector("dialog[open]")
        )
      ) {
        e.preventDefault();
        if (input.current?.offsetWidth) input.current.focus();
        else setSheet("search");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sheet]);

  useEffect(() => {
    const navigateFromLink = () => {
      if (
        location.hash === "#community" ||
        /^#community\/[a-f0-9-]{36}$/.test(location.hash)
      ) {
        go(5);
        return;
      }
      if (location.hash === "#ranks" || location.hash === "#library") {
        go(location.hash === "#ranks" ? 4 : 1);
        history.replaceState(null, "", location.pathname + location.search);
        return;
      }
      if (!["#brief", "#news"].includes(location.hash)) return;
      setIssue("");
      setFromBrief(false);
      setSheet(location.hash === "#brief" ? "brief" : "news");
      history.replaceState(null, "", location.pathname + location.search);
    };
    navigateFromLink();
    window.addEventListener("hashchange", navigateFromLink);
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "zhiji-ranks") go(4);
      if (event.data?.type === "zhiji-brief") {
        setIssue("");
        setFromBrief(false);
        setSheet("brief");
      }
      if (event.data?.type === "zhiji-news") setSheet("news");
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("hashchange", navigateFromLink);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, []);
  const q = normalize(query);
  const base = entries.filter(
    (e) =>
      (tab !== 2 || marks.follow.includes(e.brand)) &&
      (tab !== 3 || marks.save.includes(e.id)),
  );
  const scoped = base.filter(
    (e) =>
      (!important || !!priorityReason(e)) &&
      (!area || models[e.brand].region === area) &&
      (!category || models[e.brand].category === category),
  );
  const filtered = scoped.filter(
    (e) =>
      (!brand || e.brand === brand) &&
      (!type || e.kind === type) &&
      (!date || e.date === date) &&
      (!q ||
        normalize(
          [
            models[e.brand].name,
            models[e.brand].org,
            models[e.brand].aliases,
            models[e.brand].category,
            models[e.brand].region,
            e.title,
            e.summary,
            e.version,
            e.note,
            e.insight?.reason,
            e.insight?.original,
            e.insight?.impact,
            ...e.tags,
            ...e.tags.map(tagLabel),
            kindLabel(e.kind),
            e.kind,
            e.date,
          ].join(" "),
        ).includes(q)),
  );
  const displayed = groupUpdates(filtered);
  const availableBrands = brands.filter((b) =>
    filtered.some((e) => e.brand === b),
  );
  const latest = (b: Brand) => entries.find((e) => e.brand === b)!;
  const sidebar = Array.from(
    new Set([...marks.follow, ...scoped.map((e) => e.brand)]),
  )
    .filter((b) => scoped.some((e) => e.brand === b))
    .slice(0, 6);
  const successes = status.filter((s) => s.ok);
  const checked = Math.max(...successes.map((s) => s.checked), 0);
  const syncLabel = refreshing
    ? "同步中"
    : !successes.length
      ? "历史数据"
      : successes.length < sourceIds.length
        ? "部分已同步"
        : format(checked).slice(-5) + " 已同步";
  const recent = ranked(
    entries.filter(
      (e) =>
        Date.parse(today) - Date.parse(e.date) < 7 * 86400000 &&
        (t.scope !== "following" || marks.follow.includes(e.brand)) &&
        (!t.majorOnly || !!priorityReason(e)),
    ),
  );
  const messages = groupUpdates(recent);
  const unread =
    t.scope === "off"
      ? []
      : messages.filter((row) =>
          row.items.some((e) => !t.readIds.includes(e.id)),
        );
  const inHome =
    tab === 0 &&
    !important &&
    !area &&
    !category &&
    !query &&
    !brand &&
    !type &&
    !date;
  const filtering =
    !!important ||
    !!area ||
    !!category ||
    !!query ||
    !!brand ||
    !!type ||
    !!date;
  function clear() {
    setImportant(false);
    setArea("");
    setCategory("");
    setBrand("");
    setType("");
    setQuery("");
    setDate("");
    setLimit(10);
  }
  function viewReviews(product: string) {
    go(5);
    setCommunityProduct(product);
  }
  function go(index: number) {
    setCommunityProduct("");
    if (index === 5) resetCommunity((x) => x + 1);
    if (location.hash.startsWith("#community") && index !== 5)
      history.replaceState(null, "", location.pathname + location.search);
    setVersions(false);
    setTab(index);
    clear();
    setSheet(null);
    window.scrollTo(0, 0);
  }
  function open(e: Entry) {
    if (sheet !== "detail") setFromBrief(sheet === "brief");
    setDetail(e);
    setSheet("detail");
    t.markRead([e]);
  }
  function pickModel(b: Brand) {
    go(0);
    setBrand(b);
  }
  function pickDate(day: string) {
    setDate(day);
    setLimit(10);
    setSheet(null);
    window.scrollTo(0, 0);
  }
  function search(value: string) {
    setQuery(value);
    setLimit(10);
    window.scrollTo(0, 0);
  }
  function close() {
    setSheet(sheet === "detail" && fromBrief ? "brief" : null);
    setFromBrief(false);
    setDetail(null);
  }
  const calendar = (
    <Calendar
      key={date || today}
      today={today}
      entries={scoped.filter(
        (e) => (!brand || e.brand === brand) && (!type || e.kind === type),
      )}
      selected={date}
      pick={pickDate}
    />
  );
  const filters = (
    <>
      <label className="selectBox">
        <select
          aria-label="筛选产品"
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value as Brand | "");
            setLimit(10);
          }}
        >
          <option value="">全部产品</option>
          {brands
            .filter(
              (b) =>
                (!area || models[b].region === area) &&
                (!category || models[b].category === category),
            )
            .map((b) => (
              <option value={b} key={b}>
                {models[b].name}
              </option>
            ))}
        </select>
        <ChevronDown />
      </label>
      <label className="selectBox">
        <select
          aria-label="筛选更新类型"
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setLimit(10);
          }}
        >
          <option value="">全部类型</option>
          {kinds.map((k) => (
            <option value={k} key={k}>
              {kindLabel(k)}
            </option>
          ))}
        </select>
        <ChevronDown />
      </label>
    </>
  );
  const nav = (
    <nav aria-label="主导航">
      {[0, 1, 4, 5, 2, 3].map((i) => {
        const name = tabs[i];
        const Icon = icons[i];
        return (
          <button
            key={name}
            aria-current={i === tab ? "page" : undefined}
            onClick={() => {
              if (i === 5) history.replaceState(null, "", "#community");
              go(i);
            }}
            className={tab === i ? "current" : ""}
          >
            <Icon />
            {name}
          </button>
        );
      })}
    </nav>
  );
  const title = tab === 0 ? "最新动态" : tabs[tab];
  const archive = tab === 1;
  const sheetTitles = {
    brief: "每日早报",
    detail: "更新详情",
    news: "更新提醒",
    settings: "同步与设置",
    install: "内测与桌面",
    calendar: "按日期查看",
    filter: "筛选动态",
    search: "搜索",
  };
  const searchBar = (mobile: boolean) => (
    <div className={"searchBar" + (mobile ? " searchMobile" : "")}>
      <Search />
      <input
        ref={mobile ? undefined : input}
        value={query}
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") search("");
          if (e.key === "Enter") {
            e.currentTarget.blur();
            if (mobile) close();
          }
        }}
        aria-label={tab === 5 ? "搜索社区" : "搜索智能体和更新"}
        maxLength={tab === 5 ? 80 : undefined}
        placeholder={
          tab === 5 ? "搜索帖子、产品或昵称" : "搜索智能体、模型或版本"
        }
        enterKeyHint="search"
      />
      {query ? (
        <button aria-label="清空搜索" onClick={() => search("")}>
          <X />
        </button>
      ) : (
        !mobile && <kbd>/</kbd>
      )}
    </div>
  );

  return (
    <>
      <header>
        <div className="wrap headerInner">
          <button className="brand" onClick={() => go(0)} aria-label="智迹首页">
            <img src="/favicon.svg" alt="" />
            智迹<span className="globalLabel">全球版 4.1</span>
          </button>
          {nav}
          <div className="tools">
            {searchBar(false)}
            <button
              aria-label="打开搜索"
              className="iconBtn smallOnly"
              onClick={() => setSheet("search")}
            >
              <Search />
            </button>
            <button
              className="iconBtn bell"
              aria-label={"更新提醒，" + unread.length + " 条未读"}
              onClick={() => setSheet("news")}
            >
              <Bell />
              {!!unread.length && <i />}
            </button>
            <span className="divider" />
            <button
              className="iconBtn"
              title="同步与设置"
              aria-label="同步与设置"
              onClick={() => setSheet("settings")}
            >
              <Settings />
            </button>
          </div>
        </div>
      </header>
      {tab === 5 ? (
        <Community
          key={communityKey}
          query={query}
          clearSearch={() => search("")}
          product={communityProduct}
          account={account}
        />
      ) : tab === 4 ? (
        <Ranking r={ranks} query={query} />
      ) : tab === 1 && !versions ? (
        <main>
          <Directory
            r={ranks}
            t={t}
            query={query}
            pick={pickModel}
            review={viewReviews}
            versions={() => {
              clear();
              setVersions(true);
            }}
          />
        </main>
      ) : (
        <main className="wrap layout">
          <section className="stream">
            {tab === 2 && (
              <Directory
                r={ranks}
                t={t}
                query={query}
                pick={pickModel}
                review={viewReviews}
                followOnly
              />
            )}
            {tab === 1 && (
              <button className="v-back" onClick={() => go(1)}>
                ← 返回产品目录
              </button>
            )}
            {inHome && <Featured entries={entries} open={open} />}
            {inHome && <RankTeaser r={ranks} open={() => go(4)} />}
            {inHome && (
              <MorningTeaser
                entries={entries}
                day={today}
                briefs={t.briefs}
                show={() => {
                  setIssue("");
                  setSheet("brief");
                }}
              />
            )}
            <div className="toolbar">
              <h2>{title}</h2>
              <button
                className={
                  "status " +
                  (!refreshing && successes.length !== sourceIds.length
                    ? "warn"
                    : "")
                }
                onClick={() => setSheet("settings")}
                title="查看数据来源与同步状态"
              >
                <i />
                {syncLabel}
              </button>
              <div className="filters">{filters}</div>
              <button
                aria-label="按日期筛选"
                className="smallOnly iconBtn"
                onClick={() => setSheet("calendar")}
              >
                <CalendarDays />
              </button>
              <button
                aria-label="筛选动态"
                className="smallOnly iconBtn"
                onClick={() => setSheet("filter")}
              >
                <SlidersHorizontal />
              </button>
              <button
                className="iconBtn refresh"
                disabled={refreshing}
                onClick={() => void t.refresh(true)}
                title="刷新动态"
                aria-label="刷新动态"
              >
                <RefreshCw className={refreshing ? "spin" : ""} />
              </button>
            </div>
            <div className="scopeBar" aria-label="分类浏览">
              <div className="regions" role="group" aria-label="地区">
                {["", "国内", "海外"].map((k) => (
                  <button
                    key={k}
                    aria-pressed={area === k}
                    onClick={() => {
                      setArea(k);
                      setBrand("");
                      setDate("");
                      setLimit(10);
                    }}
                  >
                    {k || "全部"}
                  </button>
                ))}
              </div>
              <button
                className="importantFilter"
                aria-pressed={important}
                onClick={() => {
                  setImportant(!important);
                  setDate("");
                  setLimit(10);
                }}
              >
                <Flame />
                重要
              </button>
              <div className="categories" role="group" aria-label="用途">
                {categories.map((k) => (
                  <button
                    key={k}
                    aria-pressed={category === k}
                    onClick={() => {
                      setCategory(category === k ? "" : k);
                      setBrand("");
                      setDate("");
                      setLimit(10);
                    }}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
            {archive && !filtering && (
              <p className="archiveIntro">
                共 {brands.length} 个智能体与模型 ·{" "}
                {brands.filter((b) => models[b].region === "国内").length}{" "}
                个国内，
                {brands.filter((b) => models[b].region === "海外").length}{" "}
                个海外
              </p>
            )}
            {filtering && (
              <div className="applied">
                {query && (
                  <button onClick={() => search("")}>
                    “{query}” <X />
                  </button>
                )}
                {brand && (
                  <button onClick={() => setBrand("")}>
                    {models[brand].name}
                    <X />
                  </button>
                )}
                {type && (
                  <button onClick={() => setType("")}>
                    {type}
                    <X />
                  </button>
                )}
                {date && (
                  <button onClick={() => setDate("")}>
                    {date}
                    <X />
                  </button>
                )}
                <span>{displayed.length} 条动态</span>
                <button className="clear" onClick={clear}>
                  清除筛选
                </button>
              </div>
            )}
            {!filtered.length &&
            tab === 2 &&
            ranks.watched.length > 0 ? null : !filtered.length ? (
              <section className="panel empty">
                <Inbox />
                <h3>
                  {filtering
                    ? "没有匹配的更新"
                    : tab === 2
                      ? "还没有关注产品"
                      : "还没有收藏动态"}
                </h3>
                <p>
                  {filtering
                    ? "换个关键词，或清除筛选条件。"
                    : tab === 2
                      ? "在智能体库关注感兴趣的智能体和模型，集中查看它们的最新变化。"
                      : "点击动态右上角的书签，方便以后回看。"}
                </p>
                <button
                  className="primary"
                  onClick={() => (filtering ? clear() : go(tab === 2 ? 1 : 0))}
                >
                  {filtering
                    ? "显示全部"
                    : tab === 2
                      ? "浏览智能体库"
                      : "查看最新动态"}
                </button>
              </section>
            ) : archive ? (
              <div className="library">
                {availableBrands.map((b) => {
                  const history = displayed.filter(
                    (row) => row.entry.brand === b,
                  );
                  return (
                    <section key={b} className="panel libraryItem">
                      <div className="modelRow">
                        <Logo brand={b} />
                        <div>
                          <b>{models[b].name}</b>
                          <small>
                            {models[b].region} · {models[b].org}
                          </small>
                        </div>
                        <Follow brand={b} t={t} />
                      </div>
                      <p>{models[b].about}</p>
                      {history.slice(0, 3).map(({ entry: e, items, title }) => (
                        <button
                          key={e.id}
                          className="related"
                          onClick={() =>
                            items.length > 1 ? pickModel(b) : open(e)
                          }
                        >
                          <time>{e.date.slice(5)}</time>
                          {title}
                        </button>
                      ))}
                      <button
                        className="moreModel"
                        onClick={() => pickModel(b)}
                      >
                        查看全部版本记录
                      </button>
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="cards">
                {displayed
                  .slice(0, limit)
                  .map((row) =>
                    row.items.length > 1 ? (
                      <ReleaseGroup
                        key={row.entry.id}
                        row={row}
                        open={open}
                        view="feed"
                      />
                    ) : (
                      <Article
                        key={row.entry.id}
                        entry={row.entry}
                        open={open}
                        t={t}
                      />
                    ),
                  )}
                {limit < displayed.length && (
                  <button className="load" onClick={() => setLimit(limit + 10)}>
                    加载更多动态
                    <ChevronDown />
                  </button>
                )}
              </div>
            )}
          </section>
          <aside>
            {calendar}
            {tab === 0 && (
              <button className="panel c-invite" onClick={() => go(5)}>
                <MessagesSquare />
                <span>
                  <b>
                    智迹社区 <small>4.1 内测</small>
                  </b>
                  聊体验、写评价、提建议
                </span>
              </button>
            )}
            <section className="panel overview">
              <div className="panelHead">
                <h2>
                  <Layers />
                  智能体与模型
                </h2>
                <button className="quiet" onClick={() => go(1)}>
                  查看全部 {totalProducts}
                </button>
              </div>
              {sidebar.map((b) => (
                <div className="modelRow" key={b}>
                  <button
                    className="modelLink"
                    onClick={() => pickModel(b)}
                    title={"查看" + models[b].name + "的版本记录"}
                  >
                    <Logo brand={b} />
                    <span>
                      <b>{models[b].name}</b>
                      <small>
                        {models[b].category} · {latest(b).date.slice(5)}
                      </small>
                    </span>
                  </button>
                  <Follow brand={b} t={t} />
                </div>
              ))}
            </section>
            <div className="extra">
              <button onClick={() => setSheet("settings")}>
                <Globe2 />
                数据来源
              </button>
              <span />
              <button onClick={() => setSheet("install")}>
                <Monitor />
                桌面使用
              </button>
            </div>
          </aside>
        </main>
      )}
      {sheet && (
        <Modal
          key={sheet === "detail" ? detail?.id : sheet}
          title={sheetTitles[sheet]}
          close={close}
        >
          {sheet === "brief" && (
            <Report
              day={issue || today}
              change={setIssue}
              today={today}
              entries={entries}
              open={open}
              briefs={t.briefs}
            />
          )}
          {sheet === "detail" && detail && (
            <Detail
              t={t}
              e={entries.find((e) => e.id === detail.id) || detail}
              open={open}
            />
          )}
          {sheet === "calendar" && calendar}
          {sheet === "filter" && (
            <div className="mobileFilters">
              {filters}
              <div className="actions">
                <button className="outline" onClick={clear}>
                  重置
                </button>
                <button className="primary" onClick={close}>
                  查看 {displayed.length} 条动态
                </button>
              </div>
            </div>
          )}
          {sheet === "search" && (
            <form
              className="mobileFilters"
              onSubmit={(e) => {
                e.preventDefault();
                close();
              }}
            >
              {searchBar(true)}
              <button className="primary" type="submit">
                查看 {displayed.length} 条动态
              </button>
            </form>
          )}
          {sheet === "news" && (
            <>
              <ReminderPanel t={t} />
              <div className="messageIntro">
                <span>
                  近 7 天 · {t.scope === "following" ? "我的关注" : "全部产品"}
                  {t.majorOnly ? " · 重要" : ""}
                </span>
                <button
                  disabled={!unread.length}
                  onClick={() => t.markRead(recent)}
                >
                  <CheckCheck />
                  全部已读
                </button>
              </div>
              {messages.map((row) => {
                const e = row.entry;
                if (row.items.length > 1)
                  return (
                    <ReleaseGroup
                      key={e.id}
                      row={row}
                      open={open}
                      view="news"
                      readIds={t.readIds}
                      markRead={t.markRead}
                    />
                  );
                return (
                  <button key={e.id} className="news" onClick={() => open(e)}>
                    <Logo brand={e.brand} />
                    <span>
                      {e.insight?.reason && <b className="hotLabel">重要</b>}
                      {e.title}
                      <small>{e.date}</small>
                    </span>
                    {!t.readIds.includes(e.id) && <i />}
                  </button>
                );
              })}
              {!recent.length && <p>近 7 天暂无更新。</p>}
              <p className="muted">
                打开智迹并停留在页面上时，每 15
                分钟检查一次。第一次只记录已有更新，以后发现新内容才提醒。这里的设置只对当前设备生效。
              </p>
            </>
          )}
          {sheet === "settings" && (
            <div className="settings">
              <ReminderPanel t={t} />
              {!account.admin && <LinkSeat account={account} />}
              <button
                className="installLink"
                onClick={() => setSheet("install")}
              >
                <Monitor />
                内测身份与桌面使用
              </button>
              <p>
                <CircleCheck />
                关注、星标与收藏
                {t.sync === "synced"
                  ? "已同步到当前内测身份"
                  : t.sync === "local"
                    ? "保存在此浏览器"
                    : t.sync === "pending"
                      ? "等待同步"
                      : "正在载入"}
              </p>
              <div className="messageIntro">
                <b>
                  自动检查 · {successes.length}/{sourceIds.length} 可用
                </b>
                <button
                  disabled={refreshing}
                  onClick={() => void t.refresh(true)}
                >
                  <RefreshCw className={refreshing ? "spin" : ""} />
                  刷新
                </button>
              </div>
              {account.admin && <SourceReport refreshing={refreshing} />}
              {sourceIds.map((id) => {
                const source = sources[id],
                  s = status.find((x) => x.source === id);
                return (
                  <a
                    className="origin"
                    key={id}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Logo brand={source.brand} />
                    <div>
                      {source.name}
                      <small>
                        {refreshing
                          ? "正在检查"
                          : s?.ok
                            ? "已检查 " + format(s.checked)
                            : (s?.reason
                                ? failureLabels[s.reason]
                                : "读取失败") +
                              " · " +
                              (s?.checked
                                ? "上次成功 " + format(s.checked)
                                : "保留历史数据")}
                      </small>
                    </div>
                    <ExternalLink />
                  </a>
                );
              })}
              <p className="muted">
                <Info />
                打开或回到智迹时会检查更新。停留在这里时，每 15
                分钟再检查一次。短时间内刷新可能看到相同内容。发布日期以官方公告为准，检查时间为北京时间。
              </p>
              <p className="muted">
                历史精选与自动更新并列展示。ChatGPT 日志同时覆盖 dots。千问 Go!
                仅收录明确提及它的千问版本说明和已核实的公告。部分海外新记录保留原文。来源改版或访问受限时可能漏收。
              </p>
            </div>
          )}
          {sheet === "install" && (
            <div className="install">
              <img src="/favicon.svg" alt="" />
              <h3>{account.byline} · 智迹 4.1</h3>
              {account.expires ? (
                <p>
                  内测有效至 {until(account.expires)}
                  （北京时间）。{account.linked ? "在其他电脑上登录已绑定的 ChatGPT 账号，就能继续使用同一身份。" : "免登录身份保存在本浏览器。换电脑或清理网站数据前，可在设置里绑定账号。"}
                </p>
              ) : (
                <p>
                  你是站点管理员。打开「社区」中的「邀请管理」，即可创建或撤销内测邀请。
                </p>
              )}
              {install && (
                <button
                  className="primary"
                  onClick={async () => {
                    await install.prompt();
                    setInstall(null);
                  }}
                >
                  安装智迹
                </button>
              )}
              <p>
                在电脑上可用 Ctrl+D
                收藏此页。也可以在浏览器菜单中选择安装应用，固定在桌面使用。
              </p>
              <p>
                普通网址仅供已领取名额的浏览器使用。邀请其他人时请分享专属邀请链接。
              </p>
              {!account.admin && (
                <p>
                  <a
                    className="c-text"
                    target="_top"
                    href="/signin-with-chatgpt?return_to=%2F%23community"
                  >
                    站点管理员登录
                  </a>
                </p>
              )}
              <button
                className="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.origin);
                    t.notify("已复制应用网址");
                  } catch {
                    t.notify("请从地址栏复制网址");
                  }
                }}
              >
                复制应用网址
              </button>
            </div>
          )}
          {t.toast && (
            <div role="status" className="toast">
              {t.toast}
            </div>
          )}
        </Modal>
      )}
      {!sheet && t.toast && (
        <div role="status" className="toast">
          {t.toast}
        </div>
      )}
    </>
  );
}

function ReminderPanel({ t }: { t: ReturnType<typeof useTracker> }) {
  return (
    <section className="reminderPanel">
      <div className="messageIntro">
        <b>本机更新提醒</b>
        <label className="selectBox">
          <select
            aria-label="提醒范围"
            value={t.scope}
            onChange={(e) => t.changeScope(e.target.value as typeof t.scope)}
          >
            <option value="all">全部产品</option>
            <option value="following">仅我的关注</option>
            <option value="off">关闭提醒</option>
          </select>
          <ChevronDown />
        </label>
      </div>
      <div className="messageIntro">
        <span>只提醒重要更新</span>
        <button
          role="switch"
          aria-label="只提醒重要更新"
          aria-checked={t.majorOnly}
          disabled={t.scope === "off"}
          onClick={() => t.changeMajorOnly(!t.majorOnly)}
        >
          <i />
        </button>
      </div>
      <div className="messageIntro">
        <span>系统通知</span>
        <button
          role="switch"
          aria-label="系统通知"
          aria-checked={t.system && t.scope !== "off"}
          disabled={!t.canNotify || t.scope === "off"}
          onClick={() => void t.changeSystem()}
        >
          <i />
        </button>
      </div>
      <div className="messageIntro">
        <span>早报通知 · 08:00</span>
        <button
          role="switch"
          aria-label="早报通知"
          aria-checked={t.morning && t.system && t.scope !== "off"}
          disabled={!t.system || t.scope === "off"}
          onClick={() => t.changeMorning(!t.morning)}
        >
          <i />
        </button>
      </div>
      <small>
        开启系统通知后可订阅早报。北京时间上午 8 点至 12
        点，在应用前台首次检查到符合范围的昨日更新时提醒一次。
      </small>
      <small>
        新模型、新功能、价格或用量变化、需要换用新服务的通知和重要安全修复都会优先提醒。普通更新仍可在首页查看。
      </small>
      {!t.canNotify && (
        <small>此浏览器暂不支持系统通知，仍可查看站内提醒。</small>
      )}
      {t.scope === "following" && !t.marks.follow.length && (
        <small>先在智能体库中关注一个产品。</small>
      )}
    </section>
  );
}
