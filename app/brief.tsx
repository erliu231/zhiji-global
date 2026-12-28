"use client";
import { useState, useEffect, useRef } from "react";
import {
  AlarmClock,
  ChevronDown,
  Languages,
  Sparkles,
  Sunrise,
  Flame,
  BookOpenText,
  ScrollText,
} from "lucide-react";
import { ReleaseGroup } from "./release-group";
import { explainTerms } from "@/lib/plain";
import { models, type Entry } from "@/lib/catalog";
import { shiftDay, reportFor, type Brief } from "@/lib/insight";

export function MorningTeaser({
  day,
  entries,
  briefs,
  show,
}: {
  day: string;
  entries: Entry[];
  briefs: Brief[];
  show: () => void;
}) {
  const report = day ? reportFor(entries, shiftDay(day, -1), briefs) : null;
  return (
    <button
      type="button"
      className="morningBar panel"
      onClick={show}
      aria-label="打开每日早报"
    >
      <span className="sunrise">
        <Sunrise />
      </span>
      <span className="morningCopy">
        <b>
          每日早报 <time>{day.slice(5).replace("-", " / ")}</time>
        </b>
        <span>
          {report?.list.length || report?.saved
            ? report.lead
            : report
              ? "昨日暂无已收录更新，查看往期早报"
              : "正在整理昨日动态…"}
        </span>
      </span>
      <span className="readBrief">
        读早报
        <BookOpenText />
      </span>
    </button>
  );
}

export function Report({
  day,
  change,
  entries,
  briefs,
  open,
  today,
}: {
  day: string;
  change: (day: string) => void;
  entries: Entry[];
  briefs: Brief[];
  open: (e: Entry) => void;
  today: string;
}) {
  const date = shiftDay(day, -1);
  const r = reportFor(entries, date, briefs);
  const total = r.mainRows.length + r.versionRows.length;
  return (
    <section className="brief">
      <div className="briefHeader">
        <label className="selectBox">
          <select
            aria-label="选择早报日期"
            value={day}
            onChange={(e) => change(e.target.value)}
          >
            {Array.from({ length: 7 }, (_, i) => shiftDay(today, -i)).map(
              (d, i) => (
                <option value={d} key={d}>
                  {i === 0 ? "今天 · " : ""}
                  {d.slice(5).replace("-", " 月 ")} 日
                </option>
              ),
            )}
          </select>
          <ChevronDown />
        </label>
        <small>
          <AlarmClock />
          北京时间 08:00
        </small>
      </div>
      <div className="briefLead">
        <b>
          {date} · {r.count} 款产品 · {total} 条动态
          {total < r.list.length && " · 共 " + r.list.length + " 条发布记录"}
        </b>
        <p>{r.lead}</p>
      </div>
      <p className="briefGuide">
        <BookOpenText /> 点开看看怎么用、谁能用，还能查术语和官方原文
      </p>
      {[r.mainRows, r.versionRows].map(
        (group, i) =>
          group.length > 0 && (
            <section
              key={i}
              className={"briefGroup" + (i ? " briefVersions" : "")}
            >
              <h3>
                {i === 0 ? <Sparkles /> : <ScrollText />}
                {i === 0 ? (r.saved ? "功能亮点" : "动态速读") : "版本记录"}
                <span>{group.length}</span>
              </h3>
              {group.map((row) => {
                const e = row.entry;
                if (row.items.length > 1)
                  return (
                    <ReleaseGroup
                      key={e.id}
                      row={row}
                      open={open}
                      view="brief"
                    />
                  );
                return (
                  <button key={e.id} onClick={() => open(e)}>
                    <img src={"/brands/" + models[e.brand].icon} alt="" />
                    <span>
                      <b>{e.title}</b>
                      {(i === 0 || e.insight?.versionOnly) && (
                        <span>{e.summary}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </section>
          ),
      )}
    </section>
  );
}
type TranslatorInstance = {
  translate: (value: string) => Promise<string>;
  destroy: () => void;
};
type Config = { sourceLanguage: string; targetLanguage: string };
type TranslationAPI = {
  availability: (config: Config) => Promise<string>;
  create: (config: Config) => Promise<TranslatorInstance>;
};
function translator() {
  return (globalThis as typeof globalThis & { Translator?: TranslationAPI })
    .Translator;
}
const pair = { sourceLanguage: "en", targetLanguage: "zh" };
function LocalTranslation({ text }: { text: string }) {
  const [result, setResult] = useState("");
  const [state, change] = useState("checking");
  const alive = useRef(false);
  async function translate() {
    const api = translator();
    if (!api) return;
    change("working");
    let tr: TranslatorInstance | undefined;
    try {
      tr = await api.create(pair);
      const cn = await tr.translate(text);
      if (alive.current && cn) {
        setResult(cn);
        change("done");
      }
    } catch {
      if (alive.current) change("failed");
    } finally {
      tr?.destroy();
    }
  }
  useEffect(() => {
    alive.current = true;
    const api = translator();
    if (!api) {
      change("unavailable");
      return;
    }
    let cancel = false;
    api
      .availability(pair)
      .then((status) => {
        if (cancel) return;
        if (status === "available") void translate();
        else change(status);
      })
      .catch(() => change("unavailable"));
    return () => {
      alive.current = false;
      cancel = true;
    };
  }, [text]);
  return (
    <>
      {result && (
        <p className="machineText">
          <b>本机翻译</b> {result}
        </p>
      )}
      {state === "working" && <small>正在准备本机中文翻译…</small>}
      {["failed", "downloadable", "downloading"].includes(state) && (
        <button className="outline translateButton" onClick={translate}>
          <Languages />
          {state === "failed"
            ? "重试本机翻译"
            : "启用本机翻译（可能下载语言包）"}
        </button>
      )}
    </>
  );
}
export function ReadingPanel({ entry }: { entry: Entry }) {
  const info = entry.insight;
  if (!info) return null;
  const original = info.original;
  const terms = explainTerms(
    [entry.title, entry.summary, original, entry.version, ...entry.tags].join(
      " ",
    ),
  );
  return (
    <div className="reading">
      <div className="readingTitle">
        <Languages />
        {entry.summary === info.impact ? "了解这次更新" : "对你有什么帮助"}{" "}
        <small>
          {info.mode === "brief"
            ? "早报整理"
            : info.mode === "local"
              ? "自动整理"
              : "智迹整理"}
        </small>
      </div>
      {info.reason && (
        <strong>
          <Flame />
          重要 · {info.reason}
        </strong>
      )}
      {entry.summary !== info.impact && <p>{info.impact}</p>}
      {terms.length > 0 && (
        <details className="plainTerms">
          <summary>这些词是什么意思？</summary>
          <dl>
            {terms.map(({ term, meaning }) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {original && (
        <details>
          <summary>查看版本和原始说明</summary>
          <p>{original}</p>
          {info.mode === "local" &&
            !info.versionOnly &&
            !/[\u3400-\u9fff]/.test(original.split(" · ").at(-1) || "") && (
              <LocalTranslation text={original} />
            )}
        </details>
      )}
    </div>
  );
}
