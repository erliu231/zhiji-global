export const boards = {
  general: [
    "综合实力",
    "分",
    "Artificial Analysis 智力指数，采用 modelgrep 收录的原始指数。数值越高，综合能力越强。",
  ],
  math: [
    "数学推理",
    "分",
    "仅比较同时包含 OTIS-AIME 和 FrontierMath 的 modelgrep 数学综合分。",
  ],
  code: [
    "编程",
    "分",
    "按 modelgrep 编程分排序。测试组合不一致时分别排名，可切换组合。",
  ],
  agent: [
    "智能体执行",
    "%",
    "Terminal-Bench 4.1 的终端任务完成率。比较指定智能体、底层模型及推理档位的组合，地区按底层模型划分。",
  ],
  speed: [
    "推理速度",
    "tok/s",
    "TokenDyno 最近 24 小时平均输出速度。每个模型与服务商组合独立测量，至少 5 个样本且成功率不低于 80% 才参排。受负载、分词和推理设置影响。",
  ],
  value: [
    "性价比",
    "分/$",
    "智迹计算。综合指数至少 30 分，按指数除以 300 万输入与 100 万输出 Token 的美元标价排序。未计缓存、折扣、额外工具费用。",
  ],
  compute: [
    "训练计算量",
    "FLOP",
    "Epoch AI 收录的 2020 年以来有训练量记录的代表性语言模型。按训练浮点运算总次数排序，包含估算值。与实时 GPU 性能和使用速度没有等价关系。",
  ],
} as const;
export type Board = keyof typeof boards;
export const keys = Object.keys(boards) as Board[];
export type SourceKey = "model" | "agent" | "speed" | "compute";
export const provenance = {
  model: ["modelgrep", "https://modelgrep.com/api", 60],
  agent: ["Terminal-Bench 4.1", "https://www.tbench.ai/?version=4.1", 360],
  speed: ["TokenDyno", "https://tokendyno.com/data/", 15],
  compute: [
    "Epoch AI · Notable AI Models",
    "https://epoch.ai/data/ai-models-documentation/downloads",
    1440,
  ],
} as const;
export const sources = Object.keys(provenance) as SourceKey[];
export const sourceFor = (b: Board): SourceKey =>
  b === "agent" || b === "speed" || b === "compute" ? b : "model";
export type Row = {
  id: string;
  name: string;
  org: string;
  area: string;
  url: string;
  score: Partial<Record<Board, number>>;
  date?: string;
  info?: string;
  suite?: string;
  input?: number;
  output?: number;
  context?: number;
  maker?: string;
  series?: number[];
  time?: number;
  tags?: string;
  hardware?: string;
};
export type Packet = {
  at: number;
  rows: Row[];
  checked: number;
  fallback?: boolean;
  stale?: boolean;
};
export type Data = Partial<Record<SourceKey, Packet>>;
export type Release = { id: string; tag: string; date: string; url: string };
export const finite = (n: unknown): n is number =>
  Number.isFinite(n) && Number(n) >= 0;
export const region = (s: string) => {
  const n = s.toLowerCase();
  if (
    /deepseek|qwen|alibaba|moonshot|kimi|z-ai|z\.ai|zhipu|glm[ -]?\d|minimax|xiaomi|mimo|stepfun|step \d|bytedance|doubao|tencent|^hy[ -]?\d|hunyuan|longcat|baidu|inclusionai|meituan|ernie|智谱|通义|千问/.test(
      n,
    )
  )
    return "国内";
  if (
    /openai|open ai|openrouter\/openai|anthropic|google|claude|gemma|gemini|gpt[- ]|mistral|ministral|codestral|voxtral|grok|x-ai|xai|meta|muse |llama|nvidia|nemotron|amazon|microsoft|github|cohere|ibm|thinking.?machines|perplexity|upstage|subq|inkling|rekaai|sakana|fireworks|reflection/.test(
      n,
    )
  )
    return "海外";
  return "未分类";
};
export const scoreOf = (r: Row, b: Board) => r.score[b] ?? -Infinity;
export const suites = (rows: Row[]) =>
  Array.from(
    new Set(rows.map((r) => r.suite).filter((s): s is string => !!s)),
  ).sort((a, b) => a.localeCompare(b));
export const defaultSuite = "deepswe + lmarena-webdev";
export function rankedRows(
  rows: Row[],
  b: Board,
  area = "",
  suite = defaultSuite,
) {
  const seen = new Set<string>();
  const order = rows
    .filter((r) => {
      if (
        !finite(r.score[b]) ||
        (area && r.area !== area) ||
        (b === "code" && r.suite !== suite) ||
        seen.has(r.id)
      )
        return false;
      seen.add(r.id);
      return true;
    })
    .sort((x, y) => scoreOf(y, b) - scoreOf(x, b) || x.id.localeCompare(y.id));
  let pos = 0;
  return order.map((r, i) => {
    if (!i || scoreOf(order[i - 1], b) !== scoreOf(r, b)) pos = i + 1;
    return { ...r, pos };
  });
}
export const fmt = (value: number, b: Board) =>
  b === "compute"
    ? value.toExponential(2).replace("e+", " × 10^")
    : value.toFixed(b === "value" ? 2 : 1);
export const calendarDay = (t: number) =>
  new Date(t + 28800000).toISOString().slice(0, 10);
export type Positions = Record<string, number>;
export type History = Record<string, Record<string, Positions>>;
export const boardId = (b: Board, area: string, suite: string) =>
  [b, area, b === "code" ? suite : ""].join("|");
export function takeHistory(hist: History, source: SourceKey, packet: Packet) {
  const next: History = { ...hist };
  const day = calendarDay(packet.at);
  const records = { ...hist[day] };
  for (const b of keys.filter((k) => sourceFor(k) === source)) {
    for (const suite of b === "code" ? suites(packet.rows) : [""]) {
      for (const area of ["", "国内", "海外"]) {
        const list = rankedRows(packet.rows, b, area, suite);
        if (list.length)
          records[boardId(b, area, suite)] = Object.fromEntries(
            list.map((e) => [e.id, e.pos]),
          );
      }
    }
  }
  next[day] = records;
  for (const date of Object.keys(next))
    if (date < calendarDay(packet.at - 32 * 86400000)) delete next[date];
  return next;
}
export function arrived(
  before: Positions,
  after: Positions,
  watched: string[],
) {
  return watched.filter((id) => after[id] <= 3 && before[id] > 3);
}
