"use client";
import { useState } from "react";
import {
  ArrowUpRight,
  ArrowDown,
  ArrowUp,
  Check,
  Star,
  ChartNoAxesColumn,
  Trophy,
  CodeXml,
  BrainCircuit,
  Bot,
  Zap,
  Wallet,
  Layers3,
  GitCompareArrows,
  RefreshCw,
  BellRing,
  X,
} from "lucide-react";
import {
  type Board,
  type Row,
  type Packet,
  boards,
  guide,
  keys,
  fmt,
  finite,
  rankedRows,
  scoreOf,
  sourceFor,
  provenance,
  defaultSuite,
  suites,
  calendarDay,
  boardId,
} from "@/lib/rank";
import { Modal } from "./widgets";
import { tagText } from "@/lib/plain";
import type { Ranks } from "./use-ranks";
const icons = [Trophy, BrainCircuit, CodeXml, Bot, Zap, Wallet, Layers3];
const time = (n: number) =>
  new Date(n + 28800000).toISOString().slice(0, 16).replace("T", " ");
export const matches = (s: string, q: string) => {
  const str = (v: string) => v.toLowerCase().replace(/[\s\-._/]/g, "");
  return str(s).includes(str(q));
};
export function Insignia({ name }: { name: string }) {
  const marks: [RegExp, string][] = [
    [/claude code/i, "claudecode"],
    [/claude|opus|sonnet|anthropic/i, "claude"],
    [/codex/i, "codex"],
    [/gpt|openai/i, "openai"],
    [/minimax/i, "minimax"],
    [/gemini|google|gemma/i, "gemini"],
    [/deepseek/i, "deepseek"],
    [/qwen|alibaba|通义/i, "qwen"],
    [/grok|x-ai/i, "grok"],
    [/kimi|moonshot/i, "kimi"],
    [/glm|智谱/i, "zhipu"],
    [/豆包/, "doubao"],
  ];
  const icon = marks.find(([re]) => re.test(name))?.[1];
  const hue =
    Array.from(name).reduce((a, k) => a + k.charCodeAt(0) * 37, 0) % 360;
  return icon ? (
    <span className="v-mark">
      <img alt="" src={"/brands/" + icon + ".svg"} />
    </span>
  ) : (
    <span
      className="v-mark v-initial"
      style={{
        color: "hsl(" + hue + " 56% 38%)",
        background: "hsl(" + hue + " 54% 95%)",
      }}
    >
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}
export function Starred({
  r,
  id,
  name,
}: {
  r: Ranks;
  id: string;
  name: string;
}) {
  const on = r.watched.includes(id);
  return (
    <button
      type="button"
      aria-label={(on ? "取消星标关注" : "星标关注") + name}
      className="v-star"
      aria-pressed={on}
      title={on ? "取消星标关注" : "添加星标"}
      onClick={() => r.toggle(id, name)}
    >
      <Star fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function Area({
  value,
  select,
}: {
  value: string;
  select: (area: string) => void;
}) {
  return (
    <div className="v-seg" role="group" aria-label="地区范围">
      {["", "国内", "海外"].map((k) => (
        <button key={k} onClick={() => select(k)} aria-pressed={value === k}>
          {k || "全球"}
        </button>
      ))}
    </div>
  );
}
export function Reload({
  active,
  action,
}: {
  active: boolean;
  action: () => void;
}) {
  return (
    <button
      className="v-reload"
      disabled={active}
      onClick={action}
      aria-label="检查数据更新"
      title="检查数据更新"
    >
      <RefreshCw className={active ? "spin" : ""} />
      <span>{active ? "检查中" : "刷新"}</span>
    </button>
  );
}
const levels: Record<string, string> = {
  none: "关闭",
  low: "低",
  medium: "中",
  high: "高",
  xhigh: "很高",
  max: "最高",
};
function organization(x: Row) {
  if (x.score.agent == null) return x.org;
  return x.org.replace(
    / · (none|low|medium|high|xhigh|max)$/,
    (_, level: string) => " · 思考深度" + levels[level],
  );
}
function Specs({ x }: { x: Row }) {
  const max = Math.max(...(x.series || []), 1);
  return (
    <div className="v-specs">
      {x.tags && <p>可以做什么 · {tagText(x.tags)}</p>}
      {x.info && (
        <p>
          {x.info
            .replace("最近首字", "最近一次等到开始回答用了")
            .replace("95% 置信区间 ±", "估计误差范围（95% 置信水平）±")
            .replace("训练量含估算 · 可信度", "训练计算量含估算 · 数据可信度")}
        </p>
      )}
      {x.hardware && <p>训练时使用的设备 · {x.hardware}</p>}
      {x.suite && <p>编程测试题组 · {x.suite}</p>}
      {x.context && (
        <p>
          一次能参考的内容上限约为 {x.context.toLocaleString("zh-CN")}{" "}
          个片段，包含对话和资料。
        </p>
      )}
      {x.input != null && (
        <p>
          每百万个片段，发给 AI 的内容收费 {x.input} 美元
          {x.output != null && "，AI 生成的内容收费 " + x.output + " 美元"}。
        </p>
      )}
      {(x.context || x.input != null) && (
        <small>
          片段也叫 Token。每个片段的字数不固定，不能按字数直接换算。
        </small>
      )}
      {x.date && <p>来源所列日期 · {x.date}</p>}
      {x.time && <p>最近测速 · {time(x.time)}</p>}
      {!!x.series?.length && (
        <>
          <div className="v-spark" aria-label="24 小时速度趋势">
            {x.series.map((s, i) => (
              <i
                key={i}
                title={s < 0 ? "缺少数据" : "每秒生成 " + s + " 个文字片段"}
                style={{ height: Math.max(0, (s / max) * 100) + "%" }}
              />
            ))}
          </div>
          <small>过去 24 小时写出回答的速度变化</small>
        </>
      )}
      <a href={x.url} target="_blank" rel="noopener noreferrer">
        查看数据源
        <ArrowUpRight />
      </a>
    </div>
  );
}
function Value({ x, b }: { x: Row; b: Board }) {
  const value = x.score[b];
  if (!finite(value)) return <>—</>;
  if (b === "compute") {
    const [m, e] = value.toExponential(2).split("e+");
    return (
      <>
        {m} × 10<sup>{e}</sup>
      </>
    );
  }
  return (
    <>
      {fmt(value, b)}
      {b === "agent" ? "%" : ""}
    </>
  );
}
export function Details({
  list,
  r,
  close,
}: {
  list: Row[];
  r: Ranks;
  close: () => void;
}) {
  const table = keys.filter((b) => list.some((x) => finite(x.score[b])));
  return (
    <Modal title={list.length === 2 ? "同榜对比" : "数据详情"} close={close}>
      <div
        className="v-detail"
        style={{
          gridTemplateColumns: "repeat(" + list.length + ",minmax(0,1fr))",
        }}
      >
        {list.map((x) => (
          <div key={x.id}>
            <div className="v-run">
              <Insignia name={x.name} />
              <Starred r={r} id={x.id} name={x.name} />
            </div>
            <h3>{x.name}</h3>
            <p>
              {organization(x)} · {x.area}
            </p>
          </div>
        ))}
        {table.map((b) => (
          <div key={b} style={{ gridColumn: "1/-1" }}>
            <small>
              {boards[b][0]} · {boards[b][1]}
            </small>
            <div
              className="v-compared"
              style={{
                gridTemplateColumns:
                  "repeat(" + list.length + ",minmax(0,1fr))",
              }}
            >
              {list.map((x) => (
                <b key={x.id}>
                  {b === "code" &&
                  new Set(list.map((y) => y.suite)).size > 1 ? (
                    "题组不同，无法比较"
                  ) : (
                    <Value x={x} b={b} />
                  )}
                </b>
              ))}
            </div>
          </div>
        ))}
        {list.map((x) => (
          <Specs key={x.id} x={x} />
        ))}
      </div>
      {table.includes("compute") && (
        <p className="v-note">
          训练计算量包含估算值。想了解哪一个回答更快，请查看回答速度榜。
        </p>
      )}
    </Modal>
  );
}
function Source({ b, p }: { b: Board; p: Packet | undefined }) {
  const [label, url, period] = provenance[sourceFor(b)];
  return (
    <div className="v-method panel">
      <h3>
        <ChartNoAxesColumn /> 排名依据
      </h3>
      <p>{boards[b][2]}</p>
      <a href={url} target="_blank" rel="noopener noreferrer">
        {label}
        <ArrowUpRight />
      </a>
      {(b === "speed" || b === "compute") && (
        <p>
          原始数据经筛选和排序，遵循{" "}
          <a
            target="_blank"
            rel="noreferrer"
            href="https://creativecommons.org/licenses/by/4.0/"
          >
            CC BY 4.0
          </a>
          。
        </p>
      )}
      <div className="v-rule" />
      <p>
        本页在前台时每 {period < 60 ? period + " 分钟" : period / 60 + " 小时"}
        检查一次。数据发布频率由来源决定。
      </p>
      {p && (
        <p>
          {b === "speed"
            ? "最近测速"
            : sourceFor(b) === "model"
              ? "源数据生成"
              : "采集时间"}{" "}
          · {time(p.at)}
          <br />
          北京时间{p.fallback ? " · 当前显示保存的数据" : ""}
        </p>
      )}
    </div>
  );
}
export function RankTeaser({ r, open }: { r: Ranks; open: () => void }) {
  const best = rankedRows(r.data.model?.rows || [], "general").slice(0, 3);
  return (
    <button className="panel v-preview" onClick={open}>
      <b>
        <Trophy />
        全球实力榜
      </b>
      <span>
        {best.length
          ? best.map((x) => x.name).join("　·　")
          : "看看谁更擅长解题、写程序，谁回答得更快"}
      </span>
      <ArrowUpRight />
    </button>
  );
}
export function Ranking({ r, query }: { r: Ranks; query: string }) {
  const [area, setArea] = useState(""),
    [days, setDays] = useState(1),
    [filter, setFilter] = useState(""),
    [pick, setPick] = useState<string[]>([]),
    [detail, show] = useState<Row[]>([]),
    [limit, expand] = useState(20);
  const b = r.board,
    src = sourceFor(b),
    packet = r.data[src],
    rows = packet?.rows || [],
    sets = suites(rows);
  const suite = sets.includes(filter)
    ? filter
    : sets.includes(defaultSuite)
      ? defaultSuite
      : sets[0] || "";
  const list = rankedRows(rows, b, area, suite);
  const visible = list.filter((x) =>
    matches(
      [x.name, x.org, organization(x), x.id, x.tags, tagText(x.tags)].join(" "),
      query,
    ),
  );
  const selected = pick.flatMap((id) => list.find((x) => x.id === id) || []);
  const past = packet
    ? r.hist[calendarDay(packet.at - 86400000 * days)]?.[
        boardId(b, area, suite)
      ]
    : undefined;
  const max = list[0] ? scoreOf(list[0], b) : 1;
  function reset() {
    setPick([]);
    expand(20);
  }
  function compare(id: string) {
    setPick((old) =>
      old.includes(id) ? old.filter((k) => k !== id) : [...old.slice(-1), id],
    );
  }
  const stamp = packet
    ? (packet.fallback ? "上次记录" : "最近核对") +
      " · " +
      time(packet.fallback ? packet.at : packet.checked)
    : r.failure
      ? "数据不可用"
      : "正在读取榜单";
  return (
    <main className="wrap v-atlas">
      <div className="v-top">
        <div>
          <h1>全球实力榜</h1>
          <small>
            <i className={packet && !packet.fallback ? "v-dot" : "v-dot old"} />
            {stamp}
          </small>
        </div>
        <div className="v-run">
          <Area
            value={area}
            select={(v) => {
              reset();
              setArea(v);
            }}
          />
          <Reload active={r.busy.includes(src)} action={r.refreshBoard} />
        </div>
      </div>
      <div className="v-tabs" role="group" aria-label="选择榜单">
        {keys.map((k, i) => {
          const Icon = icons[i];
          return (
            <button
              key={k}
              onClick={() => {
                r.setBoard(k);
                reset();
              }}
              aria-pressed={k === b}
            >
              <Icon />
              {boards[k][0]}
            </button>
          );
        })}
      </div>
      <div className="v-guide" aria-live="polite">
        <strong>{guide[b][0]}</strong>
        <span>{guide[b][1]}</span>
      </div>
      {r.notice && (
        <div className="v-msg">
          {r.notice}
          <button aria-label="知道了" onClick={r.dismiss}>
            <X />
          </button>
        </div>
      )}
      <div className="v-grid">
        <div className="panel v-rows">
          <div className="v-tabletop">
            <b>
              {boards[b][0]}{" "}
              <em>
                {query ? visible.length + " / " : ""}
                {list.length} 项
              </em>
            </b>
            <select
              aria-label="排名对照时间"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              {[1, 7, 30].map((d) => (
                <option value={d} key={d}>
                  较{d === 1 ? "昨日" : d + " 天前"}
                </option>
              ))}
            </select>
          </div>
          {b === "code" && (
            <div className="v-sets">
              <select
                value={suite}
                aria-label="编程测试组合"
                onChange={(e) => {
                  setFilter(e.target.value);
                  reset();
                }}
              >
                {sets.map((s) => (
                  <option key={s} value={s}>
                    {s} · {rows.filter((x) => x.suite === s).length} 项
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="v-tr v-th">
            <span>排名</span>
            <span>
              {b === "agent"
                ? "助手和所用模型"
                : b === "speed"
                  ? "模型 / 服务商"
                  : "模型 / 机构"}
            </span>
            <span>{boards[b][1]} ↓</span>
            <span>变化</span>
            <span>对比</span>
            <span>关注</span>
          </div>
          {visible.slice(0, limit).map((x) => {
            const delta = (past?.[x.id] ?? NaN) - x.pos;
            const pct =
              b === "compute"
                ? Math.max(2, 100 + 12 * Math.log10(scoreOf(x, b) / max))
                : (100 * scoreOf(x, b)) / Math.max(max, 0.01);
            return (
              <div
                key={x.id}
                className={"v-tr" + (pick.includes(x.id) ? " picked" : "")}
              >
                <span>
                  <strong className={"v-order o" + x.pos}>{x.pos}</strong>
                </span>
                <button className="v-label" onClick={() => show([x])}>
                  <Insignia name={x.name} />
                  <span>
                    <b>{x.name}</b>
                    <small>
                      {organization(x)} · {x.area}
                      {x.info && b === "compute"
                        ? " · 可信度" + x.info.split("可信度").pop()
                        : ""}
                    </small>
                  </span>
                </button>
                <span className="v-value">
                  <b>
                    <Value x={x} b={b} />
                  </b>
                  <i>
                    <i style={{ width: pct + "%" }} />
                  </i>
                </span>
                <span
                  className={delta > 0 ? "up" : delta < 0 ? "down" : "same"}
                >
                  {!Number.isFinite(delta) ? (
                    "—"
                  ) : delta > 0 ? (
                    <>
                      <ArrowUp />
                      {delta}
                    </>
                  ) : delta < 0 ? (
                    <>
                      <ArrowDown />
                      {-delta}
                    </>
                  ) : (
                    "持平"
                  )}
                </span>
                <button
                  className="v-tick"
                  aria-label={"对比" + x.name}
                  aria-pressed={pick.includes(x.id)}
                  onClick={() => compare(x.id)}
                >
                  {pick.includes(x.id) ? <Check /> : <GitCompareArrows />}
                </button>
                <Starred r={r} id={x.id} name={x.name} />
              </div>
            );
          })}
          {!visible.length && (
            <p className="v-empty">
              {!packet && !r.ready
                ? "正在获取数据"
                : "当前条件下没有可比结果，请切换地区或清除搜索"}
            </p>
          )}
          {limit < visible.length && (
            <button className="v-load" onClick={() => expand(limit + 30)}>
              继续查看 · 还有 {visible.length - limit} 项
            </button>
          )}
          <p className="v-foot">
            {past
              ? "同榜单、同地区、同题组的历史排名可比较。横线表示没有可比记录。"
              : "暂无对照 · 还没有" +
                (days === 1 ? "昨日" : days + " 天前") +
                "的同榜记录。"}{" "}
            点击名称查看详情。
          </p>
        </div>
        <div className="v-rail">
          <div className="v-vs panel">
            <h3>
              <GitCompareArrows />
              双项对比
            </h3>
            {[0, 1].map((i) => (
              <select
                key={i}
                aria-label={"参照项" + (i + 1)}
                value={selected[i]?.id || ""}
                onChange={(e) => {
                  const v = [...pick];
                  v[i] = e.target.value;
                  setPick(v.filter(Boolean));
                }}
              >
                <option value="">选择第 {i + 1} 项</option>
                {list.map((x) => (
                  <option
                    key={x.id}
                    disabled={pick.includes(x.id) && selected[i]?.id !== x.id}
                    value={x.id}
                  >
                    {x.name} · {x.org}
                  </option>
                ))}
              </select>
            ))}
            <button
              className="v-primary"
              disabled={selected.length !== 2}
              onClick={() => show(selected)}
            >
              查看对比
            </button>
          </div>
          <div className="panel v-watch">
            <button aria-pressed={r.alerts} onClick={r.changeAlerts}>
              <BellRing />
              全球前三提醒
              <i />
            </button>
            <p>
              点星关注后，若排名从第 4
              名或更低升入全球前三，应用在前台时会提醒你。首次记录不提醒。
            </p>
          </div>
          <Source b={b} p={packet} />
        </div>
      </div>
      {!!selected.length && (
        <div className="v-float">
          <button aria-label="清空对比" onClick={reset}>
            <X />
          </button>
          <span>已选 {selected.length} / 2</span>
          <button
            disabled={selected.length !== 2}
            onClick={() => show(selected)}
          >
            查看对比
          </button>
        </div>
      )}
      {!!detail.length && (
        <Details list={detail} r={r} close={() => show([])} />
      )}
    </main>
  );
}
