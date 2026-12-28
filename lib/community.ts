import { brands, models } from "./catalog.ts";
import { products } from "./products.ts";

export const subjects = [
  ...brands.map((id) => ({ id, name: models[id].name })),
  ...products.map(({ id, name }) => ({ id, name })),
].sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
export const subjectNames = new Map([
  ["zhiji", "智迹全球版"],
  ...subjects.map(({ id, name }): [string, string] => [id, name]),
]);
export function matchingProducts(query: string) {
  const normalize = (s: string) => s.toLowerCase().replace(/[\s.\-_]/g, "");
  const term = normalize(query);
  if (!term) return [];
  return [...subjectNames]
    .filter(([key, name]) => {
      const model = brands.find((id) => id === key);
      const names = [name, key.replace(/^extra-/, "")];
      if (model) names.push(models[model].org, models[model].aliases);
      return names.some((s) => normalize(s).includes(term));
    })
    .map(([key]) => key);
}
export const kindNames = {
  talk: "使用交流",
  review: "产品评价",
  idea: "智迹建议",
};
export type TopicKind = keyof typeof kindNames;
export const stageNames = {
  open: "待评估",
  planned: "已采纳",
  doing: "开发中",
  done: "已上线",
  closed: "暂缓",
};
export type Stage = keyof typeof stageNames;
export type Draft = {
  kind: TopicKind;
  title: string;
  body: string;
  product: string;
  stars: number | null;
};
export type Topic = Draft & {
  id: string;
  byline: string;
  stage: Stage;
  created: number;
  updated: number;
  mine: number;
  voted: number;
  reported: number;
  reports: number;
  votes: number;
  replies: number;
};
export type Reply = {
  id: string;
  byline: string;
  body: string;
  created: number;
  mine: number;
};
export type Rating = {
  product: string;
  average: number;
  count: number;
  own: string | null;
};
export type BoardData = {
  rows: Topic[];
  more: boolean;
  ratings: Rating[];
  stages: { stage: Stage; count: number }[];
  flags: number;
};
export type DetailData = { post: Topic; replies: Reply[]; more: boolean };
export const pageSize = 16;
export const replySize = 30;

export function safeText(raw: unknown, limit: number) {
  if (typeof raw !== "string") throw Error("请填写内容");
  const text = raw.trim().normalize("NFKC").replace(/\r\n?/g, "\n");
  if (
    !text ||
    text.length > limit ||
    /[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/.test(text)
  )
    throw Error("请填写 1 到 " + limit + " 字的有效内容");
  if (
    /\S+@\S+\.\S+|(?:^|\D)1[3-9]\d{9}(?!\d)|\b(?:sk-|gh[pousr]_|github_pat_|Bearer\s+)[\w-]{10,}|-----BEGIN [\w ]*PRIVATE KEY-----/i.test(
      text,
    )
  )
    throw Error("请移除邮箱、手机号或密钥等敏感信息再发布");
  return raw.trim().replace(/\r\n?/g, "\n");
}
export function validateTopic(data: Record<string, unknown>): Draft {
  const { kind, product, stars } = data;
  if (kind !== "idea" && kind !== "talk" && kind !== "review")
    throw Error("请选择发帖类型");
  if (
    typeof product !== "string" ||
    (kind === "idea"
      ? product !== "zhiji"
      : (product || kind === "review") && !subjectNames.has(product))
  )
    throw Error("请选择有效产品");
  if (
    kind === "review" &&
    (typeof stars !== "number" ||
      !Number.isInteger(stars) ||
      stars < 1 ||
      stars > 5)
  )
    throw Error("请为产品选择 1 到 5 星");
  const title = safeText(data.title, 60).replace(/\s+/g, " ");
  return {
    title,
    body: safeText(data.body, 2000),
    kind,
    product,
    stars: kind === "review" ? Number(stars) : null,
  };
}
