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
} from "lucide-react";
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
          {report?.list.length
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
  unavailable,
}: {
  day: string;
  change: (day: string) => void;
  entries: Entry[];
  briefs: Brief[];
  open: (e: Entry) => void;
  today: string;
  unavailable: boolean;
}) {
  const date = shiftDay(day, -1);
  const r = reportFor(entries, date, briefs);
  const list = r.list.filter((e) => !e.insight?.reason);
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
          {date} · {r.count} 款产品 · {r.list.length} 条更新
        </b>
        <p>{r.lead}</p>
      </div>
      {unavailable && (
        <p className="muted">部分来源暂时无法连接，先展示已收录的记录。</p>
      )}
      {[r.major, list].map(
        (group, i) =>
          group.length > 0 && (
            <section key={i} className="briefGroup">
              <h3>
                {i === 0 ? <Flame /> : <Sparkles />}
                {i === 0 ? "重要更新" : "其他动态"}
                <span>{group.length}</span>
              </h3>
              {group.map((e) => (
                <button key={e.id} onClick={() => open(e)}>
                  <img src={"/brands/" + models[e.brand].icon} alt="" />
                  <span>
                    <b>{e.title}</b>
                    <span>{e.summary}</span>
                  </span>
                </button>
              ))}
            </section>
          ),
      )}
      <p className="muted">
        按公告日期汇总前一天的更新，点开条目可读中文解读与官方原文。
        {r.saved ? "本期导读已同步。" : "本期为已收录内容的自动汇总。"}
      </p>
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
      {state === "unavailable" && (
        <small>此浏览器暂不可用本机翻译，先展示中文要点。</small>
      )}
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
  return (
    <div className="reading">
      <div className="readingTitle">
        <Languages />
        中文解读{" "}
        <small>
          {info.mode === "brief"
            ? "早报整理"
            : info.mode === "local"
              ? "关键词提要"
              : "使用建议"}
        </small>
      </div>
      {info.reason && (
        <strong>
          <Flame />
          重要 · {info.reason}
        </strong>
      )}
      <p>{info.impact}</p>
      {original && info.mode === "local" && (
        <LocalTranslation text={original} />
      )}
      {original && (
        <details>
          <summary>对照英文原文</summary>
          <p lang="en">{original}</p>
        </details>
      )}
    </div>
  );
}
