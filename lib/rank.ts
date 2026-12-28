export const boards = {
  general: [
    "综合表现",
    "分",
    "采用 modelgrep 收录的 Artificial Analysis 智力指数。分数越高，在这组综合测试中的表现越好。",
  ],
  math: [
    "数学解题",
    "分",
    "只比较同时参加 OTIS-AIME 和 FrontierMath 两套数学测试的模型。综合分来自 modelgrep。",
  ],
  code: [
    "写代码",
    "分",
    "采用 modelgrep 的编程分数。做的题不同，结果分开排名。可以切换题组。",
  ],
  agent: [
    "任务完成率",
    "%",
    "采用 Terminal-Bench 4.1 的电脑命令任务。每一种助手、模型和思考深度的搭配都单独排名。地区按所用模型划分。",
  ],
  speed: [
    "回答速度",
    "片段/秒",
    "采用 TokenDyno 最近 24 小时的平均值。同一模型由不同服务商提供时分开测速。至少测 5 次，成功率达到 80% 才入榜。访问人数和模型设置都会影响速度。",
  ],
  value: [
    "性价比",
    "分/美元",
    "智迹按同一用量估算费用。发送 300 万个文字片段、生成 100 万个片段，再用综合分除以美元费用。只收录综合分达到 30 的模型，未计重复内容优惠、折扣和工具费用。",
  ],
  compute: [
    "训练计算量",
    "运算次数",
    "采用 Epoch AI 从 2020 年起收录的代表性语言模型，按训练时的浮点运算总次数（FLOP）排列。部分数字来自估算。",
  ],
} as const;
export type Board = keyof typeof boards;
export const guide: Record<Board, [string, string]> = {
  general: [
    "平时做不同的事，哪个模型表现更全面？",
    "先看综合分。常用来写程序或做数学题的话，再看相应的单项榜。",
  ],
  math: [
    "哪个模型更擅长解数学题？",
    "分数越高，在这两套数学题上的表现越好。用来学习时，别忘了检查解题步骤。",
  ],
  code: [
    "哪个模型更擅长写程序？",
    "先选同一组编程题再比分数。换一组题，排名也可能改变。",
  ],
  agent: [
    "哪个助手更能把电脑任务做完？",
    "例如完成率为 80%，相当于每 100 次测试约完成 80 次。换了模型和设置，结果也会变化。",
  ],
  speed: [
    "哪个模型把回答写出来更快？",
    "看每秒生成多少个文字片段（Token）。一个片段可能包含多个字，也可能只是一个字的一部分。开始回答前要等多久，可以点开名称查看。",
  ],
  value: [
    "花同样的钱，哪个模型得分更高？",
    "按应用使用模型的标价计算，每美元对应的分数越高越划算。聊天软件的会员月费另算。",
  ],
  compute: [
    "训练这个模型用了多少计算？",
    "数字越大，训练时做的运算越多。它无法告诉你回答有多快或是否更准确。想比较等待时间，可以看回答速度榜。",
  ],
};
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
