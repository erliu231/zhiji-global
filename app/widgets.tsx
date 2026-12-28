"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
  CalendarDays,
  Bookmark,
  ExternalLink,
  Check,
  Plus,
  Clock3,
  BookOpen,
  Link2,
} from "lucide-react";
import {
  models,
  sources,
  kinds,
  type Entry,
  type Brand,
  type Kind,
} from "@/lib/catalog";
import { ReadingPanel } from "./brief";
import { groupUpdates } from "@/lib/readable";
import { tagLabel, kindLabel } from "@/lib/plain";
import type { useTracker } from "./use-tracker";
type Tracker = ReturnType<typeof useTracker>;

export function Logo({ brand }: { brand: Brand }) {
  return (
    <span className={"logo " + brand}>
      <img alt="" src={"/brands/" + models[brand].icon} />
    </span>
  );
}
export function KindLabel({ kind }: { kind: Kind }) {
  return (
    <span className={"kind k" + kinds.indexOf(kind)}>{kindLabel(kind)}</span>
  );
}
export function Follow({ brand, t }: { brand: Brand; t: Tracker }) {
  const following = t.marks.follow.includes(brand);
  return (
    <button
      className={"follow" + (following ? " followed" : "")}
      aria-label={(following ? "取消关注" : "关注") + models[brand].name}
      aria-pressed={following}
      onClick={() => t.toggle("follow", brand)}
    >
      {following ? <Check /> : <Plus />}
      {following ? "已关注" : "关注"}
    </button>
  );
}
export function Save({
  entry,
  t,
  wide = false,
}: {
  entry: Entry;
  t: Tracker;
  wide?: boolean;
}) {
  const saved = t.marks.save.includes(entry.id);
  const name = saved ? "取消收藏" : "收藏";
  return (
    <button
      className={
        (wide ? "outline" : "iconBtn") + " save" + (saved ? " filled" : "")
      }
      aria-pressed={saved}
      title={name}
      aria-label={name + " " + entry.title}
      onClick={() => t.toggle("save", entry.id)}
    >
      <Bookmark fill={saved ? "currentColor" : "none"} />
      {wide && name}
    </button>
  );
}

export function Calendar({
  today,
  entries,
  selected,
  pick,
}: {
  today: string;
  entries: Entry[];
  selected: string;
  pick: (day: string) => void;
}) {
  const [current, setCurrent] = useState((selected || today).slice(0, 7));
  const [y, m] = current.split("-").map(Number);
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const length = new Date(y, m, 0).getDate();
  const count = Math.ceil((offset + length) / 7) * 7;
  const dates = new Set(entries.map((item) => item.date));
  const shift = (delta: number) =>
    setCurrent(
      new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7),
    );
  return (
    <section className="panel calendar">
      <div className="panelHead">
        <h2>
          <CalendarDays />
          更新日历
        </h2>
        <div className="month">
          <button
            aria-label="上个月"
            onClick={() => shift(-1)}
            disabled={current <= entries[entries.length - 1]?.date.slice(0, 7)}
          >
            <ChevronLeft />
          </button>
          {y}年{m}月
          <button
            aria-label="下个月"
            onClick={() => shift(1)}
            disabled={current >= today.slice(0, 7)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="week">
        {"一二三四五六日".split("").map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div
        className="days"
        style={{ gridTemplateRows: "repeat(" + count / 7 + ", 1fr)" }}
      >
        {Array.from({ length: count }, (_, i) => {
          const d = i - offset + 1;
          const inside = d > 0 && d <= length;
          const date = current + "-" + String(d).padStart(2, "0");
          const has = inside && dates.has(date);
          const isToday = inside && date === today;
          const active = selected === date;
          const day = inside ? d : new Date(y, m - 1, d).getDate();
          return (
            <button
              key={i}
              className={[
                has ? "hit" : "",
                inside ? "" : "other",
                isToday ? "today" : "",
                active ? "chosen" : "",
              ].join(" ")}
              disabled={!has}
              aria-pressed={active}
              aria-label={
                inside ? date + (has ? " 有更新" : " 无更新") : undefined
              }
              onClick={() => pick(active ? "" : date)}
            >
              <span>{day}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Featured({
  entries,
  open,
}: {
  entries: Entry[];
  open: (e: Entry) => void;
}) {
  const [slide, setSlide] = useState(0);
  const start = useRef(0);
  const highlights = (["harness", "codex", "qwenwork"] as const).map(
    (brand) =>
      entries.find(
        (e) => e.brand === brand && (brand !== "codex" || e.kind !== "预览版"),
      )!,
  );
  const entry = highlights[slide];
  const headline = models[entry.brand].name;
  const firstSentence = entry.summary.match(/^[^。！？]+[。！？]/)?.[0];
  const summary =
    firstSentence && firstSentence.length >= 15 ? firstSentence : entry.summary;
  return (
    <section
      className={"hero hero-" + ["deepseek", "kimi", "qwen"][slide]}
      aria-label="精选动态"
      onTouchStart={(e) => {
        start.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current;
        if (Math.abs(dx) > 50) setSlide((slide + (dx > 0 ? 2 : 1)) % 3);
      }}
    >
      {slide !== 0 && (
        <div className="planet" aria-hidden>
          <div>
            <Logo brand={entry.brand} />
          </div>
        </div>
      )}
      <div className="featureCopy">
        <div className="eyebrow">
          <span>
            <Sparkles />
            精选动态
          </span>
          <time>{entry.date.replaceAll("-", ".")}</time>
        </div>
        <h1>{headline}</h1>
        <p>{summary}</p>
        <button className="heroButton" onClick={() => open(entry)}>
          查看详情
        </button>
      </div>
      <div className="dots">
        {highlights.map((item, i) => (
          <button
            key={item.id}
            aria-label={"切换到 " + models[item.brand].name}
            aria-pressed={slide === i}
            onClick={() => setSlide(i)}
          >
            <i />
          </button>
        ))}
      </div>
    </section>
  );
}

export function Article({
  entry: e,
  t,
  open,
}: {
  entry: Entry;
  t: Tracker;
  open: (e: Entry) => void;
}) {
  return (
    <article className="panel entry">
      <Logo brand={e.brand} />
      <div className="entryBody">
        <div className="meta">
          <b>{models[e.brand].name}</b>
          <span className="sep">·</span>
          <time>{e.date}</time>
          <KindLabel kind={e.kind} />
          {e.insight?.reason && <span className="hotLabel">重要</span>}
        </div>
        <h3>
          <button className="stretch" onClick={() => open(e)}>
            {e.title}
          </button>
        </h3>
        <p>{e.summary}</p>
        <div className="entryFoot">
          <div className="tags">
            {e.insight?.versionOnly && <span>{e.version}</span>}
            {[...new Set(e.tags.map(tagLabel))].map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
          <a href={e.url} target="_blank" rel="noreferrer">
            官方原文 <ExternalLink />
          </a>
        </div>
      </div>
      <Save entry={e} t={t} />
    </article>
  );
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modalInner">
        <div className="modalTop">
          <h2>{title}</h2>
          <button className="iconBtn" onClick={close} aria-label="关闭">
            <X />
          </button>
        </div>
        <div className="modalBody">{children}</div>
      </div>
    </dialog>
  );
}

export function Detail({
  e,
  t,
  open,
}: {
  e: Entry;
  t: Tracker;
  open: (e: Entry) => void;
}) {
  const related = t.entries.filter((x) => x.brand === e.brand && x.id !== e.id);
  const earlier = related.filter((x) => x.date < e.date).slice(0, 3);
  const list = groupUpdates(earlier.length ? earlier : related).slice(0, 3);
  return (
    <div className="detail">
      <div className="modelRow">
        <Logo brand={e.brand} />
        <div>
          <b>{models[e.brand].name}</b>
          <small>
            {models[e.brand].org} · {e.date}
          </small>
        </div>
        <Follow brand={e.brand} t={t} />
      </div>
      <h2>{e.title}</h2>
      <div className="tags">
        <KindLabel kind={e.kind} />
        {!e.title.includes(e.version) && /\d/.test(e.version) && (
          <span>{e.version}</span>
        )}
        {[...new Set(e.tags.map(tagLabel))].map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>
      <p>{e.summary}</p>
      {e.note && !e.insight?.original && <p>{e.note}</p>}
      <ReadingPanel entry={e} />
      <a className="sourceLink" href={e.url} target="_blank" rel="noreferrer">
        <BookOpen />
        {e.sourceName || sources[e.source].name}
        <ExternalLink />
      </a>
      <div className="actions">
        <Save entry={e} t={t} wide />
        <button
          className="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(e.url);
              t.notify("已复制官方原文链接");
            } catch {
              t.notify("无法复制，请长按原文链接复制");
            }
          }}
        >
          <Link2 />
          复制链接
        </button>
        <a className="primary" href={e.url} target="_blank" rel="noreferrer">
          官方原文
          <ExternalLink />
        </a>
      </div>
      {!!list.length && (
        <>
          <h3 className="subheading">
            <Clock3 />
            {earlier.length ? "此前更新" : "相关更新"}
          </h3>
          {list.map(({ items: [x] }) => (
            <button className="related" key={x.id} onClick={() => open(x)}>
              <time>{x.date}</time>
              {x.insight?.versionOnly ? x.version : x.title}
            </button>
          ))}
        </>
      )}
    </div>
  );
}
