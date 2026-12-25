import {
  finite,
  region,
  provenance,
  type Row,
  type Packet,
  type SourceKey,
} from "./rank.ts";
import { products, type Product } from "./products.ts";
type Read = (url: string) => Promise<string>;
const clean = (v: unknown, n = 100) =>
  typeof v === "string"
    ? v
        .replace(/[\x00-\x1f<>]/g, " ")
        .trim()
        .slice(0, n)
    : "";
const code = (v: string) => v.split("/").map(encodeURIComponent).join("/");
const asTime = (s: string, now: number) =>
  Date.parse(s) > 0 && Date.parse(s) <= now + 60000 ? Date.parse(s) : 0;
function scored(rows: Row[], at: number, checked: number): Packet {
  if (!at || !rows.length) throw Error("No dataset");
  return {
    at,
    checked,
    rows: [...new Map(rows.map((r) => [r.id, r])).values()],
  };
}
export async function modelsTable(read: Read, now: number) {
  const rows: Row[] = [];
  let at = now,
    done = false;
  for (let offset = 0; offset < 1200; offset += 200) {
    const page = JSON.parse(
      await read(
        "https://modelgrep.com/api/v1/models?limit=200&offset=" + offset,
      ),
    );
    if (
      !page?.data?.length ||
      page.meta?.offset !== offset ||
      page.meta.count !== page.data.length
    )
      throw Error("Page mismatch");
    at = Math.min(at, asTime(page.meta.generated_at, now));
    for (const v of page.data) {
      if (
        !v?.modality?.output?.includes("text") ||
        !v.id?.match(/^[\w.-]+\/[\w.-]+$/) ||
        !v.name
      )
        continue;
      const maker = clean(v.maker),
        name = clean(v.name).replace(/^[^:]+:\s+/, "");
      const r: Row = {
        name,
        org: clean(v.name.split(":")[0], 42),
        maker,
        area: region(maker),
        id: "m:" + v.id,
        url: "https://modelgrep.com/models/" + code(v.id),
        score: {},
        date: clean(v.release_date, 10),
        tags: [
          v.capabilities?.tools && "工具调用",
          v.capabilities?.vision && "视觉",
          v.capabilities?.reasoning && "推理",
        ]
          .filter(Boolean)
          .join(" · "),
      };
      if (finite(v.context_length)) r.context = v.context_length;
      if (
        v.pricing?.unit === "usd_per_million_tokens" &&
        finite(v.pricing.input) &&
        finite(v.pricing.output)
      ) {
        r.input = v.pricing.input;
        r.output = v.pricing.output;
      }
      const b = v.benchmarks,
        g = b?.artificial_analysis?.intelligence;
      if (finite(g)) {
        r.score.general = g;
        if (
          g >= 30 &&
          r.input !== undefined &&
          r.output !== undefined &&
          r.input > 0 &&
          r.output > 0
        )
          r.score.value = Number((g / (3 * r.input + r.output)).toFixed(2));
      }
      if (
        finite(b?.math?.score) &&
        [...b.math.components].sort().join(",") === "frontiermath,otis-aime"
      )
        r.score.math = b.math.score;
      if (finite(b?.coding?.score) && b.coding.components?.length) {
        r.score.code = b.coding.score;
        r.suite = [...b.coding.components].sort().join(" + ");
      }
      rows.push(r);
    }
    if (page.meta.has_more === false) {
      done = true;
      break;
    }
    if (page.meta.next_offset !== offset + 200) throw Error("Incomplete");
  }
  if (
    !done ||
    rows.length < 40 ||
    ["general", "math", "code"].some(
      (k) => !rows.some((r) => finite(r.score[k as "general"])),
    )
  )
    throw Error("No scores");
  return scored(rows, at, now);
}
export function speedTable(raw: string, now: number) {
  const rows: Row[] = [];
  for (const v of JSON.parse(raw).rows) {
    const time = asTime(v.lastTestedAt, now);
    if (
      !time ||
      time < now - 86400000 ||
      !finite(v.avgTps24h) ||
      !finite(v.sampleCount24h) ||
      v.sampleCount24h < 5 ||
      !finite(v.successRate24h) ||
      v.successRate24h < 0.8 ||
      !v.provider ||
      !v.slug ||
      !v.displayName
    )
      continue;
    const key =
      encodeURIComponent(v.provider) + "/" + encodeURIComponent(v.slug);
    rows.push({
      id: "s:" + key,
      area: region(v.displayName),
      org: clean(v.provider),
      name: clean(v.displayName),
      time,
      info:
        "24 小时内测量 " +
        v.sampleCount24h +
        " 次 · 成功率 " +
        (v.successRate24h * 100).toFixed(1) +
        "%" +
        (finite(v.latestTtftMs)
          ? " · 最近首字 " + (v.latestTtftMs / 1000).toFixed(2) + " 秒"
          : ""),
      score: { speed: Number(v.avgTps24h.toFixed(1)) },
      url: "https://tokendyno.com/models/" + key + "/",
      series: Array.isArray(v.sparkline)
        ? v.sparkline
            .slice(-24)
            .map((n: unknown) => (finite(n) ? Math.round(n) : -1))
        : [],
    });
  }
  return scored(rows, Math.max(...rows.map((x) => x.time!)), now);
}
export function agentTable(html: string, now: number) {
  const s = html.replace(/\\"/g, '"');
  if (!s.includes('"title":"Terminal-Bench 4.1"'))
    throw Error("Changed benchmark");
  const start =
    s.indexOf('"rows":[{"id":', s.indexOf('"title":"Terminal-Bench 4.1"')) + 7;
  if (start < 7) throw Error("Missing agent results");
  const rows: Row[] = [];
  for (const v of JSON.parse(s.slice(start, s.indexOf("}]}", start) + 2))) {
    const m = v.metadata,
      a = v.metrics;
    if (
      !v.id ||
      v.status !== "display" ||
      !finite(a?.accuracy) ||
      a.accuracy > 100 ||
      !m?.agent_display?.label ||
      !m?.model_display?.label
    )
      continue;
    const org = clean(m.model_org?.label),
      model = clean(m.model_display.label);
    rows.push({
      id: "a:" + clean(v.id),
      name: clean(m.agent_display.label) + " · " + model,
      org: org + (m.reasoning_effort ? " · " + clean(m.reasoning_effort) : ""),
      area: region(org + " " + model),
      url: provenance.agent[1],
      date: clean(m.date, 10),
      score: { agent: a.accuracy },
      info:
        "共 " +
        a.n_trials +
        " 次试验" +
        (finite(a.accuracy_ci95_half_width)
          ? " · 95% 置信区间 ±" + a.accuracy_ci95_half_width + " 个百分点"
          : ""),
    });
  }
  return scored(rows, now, now);
}
function csv(raw: string) {
  const lines: string[][] = [];
  let line: string[] = [],
    v = "",
    quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === '"') {
      if (quoted && raw[i + 1] === '"') {
        v += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      line.push(v.trim());
      v = "";
      if (c === "\n") {
        lines.push(line);
        line = [];
      }
    } else if (c !== "\r") v += c;
  }
  if (quoted) throw Error("Incomplete CSV");
  if (v || line.length) lines.push([...line, v.trim()]);
  return lines;
}
export function computeTable(raw: string, now: number) {
  const [fields, ...data] = csv(raw),
    rows: Row[] = [];
  for (const row of data) {
    const field = (key: string) => row[fields.indexOf(key)] || "";
    const n = Number(field("Training compute (FLOP)")),
      date = field("Publication date");
    if (
      !finite(n) ||
      !n ||
      !field("Domain").includes("Language") ||
      !/^20[2-9]\d/.test(date) ||
      !field("Model")
    )
      continue;
    const name = clean(field("Model")),
      org = clean(field("Organization")),
      where = field("Country (of organization)");
    const area =
      where === "China"
        ? "国内"
        : !where || where.includes("China")
          ? "未分类"
          : "海外";
    const confidence: Record<string, string> = {
      Likely: "较可信",
      Speculative: "推测",
      Confident: "高",
      Certain: "高",
      Unknown: "未知",
    };
    const quantity = Number(field("Hardware quantity"));
    const hw = clean(field("Training hardware"));
    rows.push({
      id: "t:" + name + "|" + date,
      name,
      org,
      area,
      url: provenance.compute[1],
      score: { compute: Number(n.toPrecision(3)) },
      date,
      hardware: hw
        ? hw + (quantity > 0 ? " × " + quantity.toLocaleString("en-US") : "")
        : "",
      info:
        "训练量含估算 · 可信度" +
        (confidence[field("Confidence")] || field("Confidence") || "未标注"),
    });
  }
  return scored(rows, now, now);
}
export async function collectRank(
  source: SourceKey,
  read: Read,
  now = Date.now(),
) {
  switch (source) {
    case "model":
      return modelsTable(read, now);
    case "agent":
      return agentTable(await read("https://www.tbench.ai/?version=4.1"), now);
    case "speed":
      return speedTable(
        await read("https://api.ollamatps.com/api/sites/tokendyno/overview"),
        now,
      );
    case "compute":
      return computeTable(
        await read("https://epoch.ai/data/notable_ai_models.csv"),
        now,
      );
  }
}
export const repositories = products.filter((p) => p.repo);
export function releases(p: Product, s: string) {
  if (!p.repo) throw Error("Not a repository");
  const items = s
    .split("<entry>")
    .slice(1, 6)
    .flatMap((block) => {
      const href = block.match(/<link[^>]+href="([^"]+)"/)?.[1] || "";
      const date = block.match(/<updated>(\d{4}-\d\d-\d\d)/)?.[1];
      if (
        !date ||
        !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/tag\/[^"<> ]+$/.test(
          href,
        )
      )
        return [];
      const tag = clean(href.split("/releases/tag/")[1], 64);
      return [{ id: p.id, tag, date, url: href }];
    });
  if (!items.length) throw Error("Empty release feed");
  return items;
}
