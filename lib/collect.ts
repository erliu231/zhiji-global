import { parseAgents } from "./agents.ts";
import { requestURLs } from "./catalog.ts";
import {
  beijingDay,
  newest,
  sources,
  type Source,
  type Entry,
  type Kind,
  type FailureReason,
} from "./catalog.ts";

// The curated edition covers publication dates up to this point, inclusive.
export const through = "2026-12-23";
const day = /\b(20\d\d-\d\d-\d\d)\b/;
const trim = (s: string) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u200b-\u200d]/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
function snippet(s: string) {
  const clean = trim(s)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*>\x60]/g, "")
    .trim();
  const first = clean.split(/(?<=[。！？])/)[0];
  return first.length > 96 ? first.slice(0, 93) + "…" : first;
}
function inferTags(text: string) {
  const tags = [
    ["工具调用", /工具|tool/i],
    ["编程", /代码|编程|coding/i],
    ["多模态", /视觉|视频|图像|音频|多模态/],
    ["长上下文", /上下文/],
    ["推理", /推理|思考/],
    ["智能体", /智能体|agent/i],
    ["API", /API/i],
  ] as const;
  return tags
    .filter(([, rx]) => rx.test(text))
    .slice(0, 3)
    .map(([tag]) => tag);
}
function identify(text: string) {
  let n = 0;
  for (let i = 0; i < text.length; i++)
    n = (Math.imul(n, 31) + text.charCodeAt(i)) >>> 0;
  return n.toString(36);
}

export function parseSource(
  source: Source,
  html: string,
  until = beijingDay(),
): Entry[] {
  if (!["ds", "glm", "mini", "kimi", "qwen", "plan", "seed"].includes(source))
    return parseAgents(source, html, until);
  const { url, brand } = sources[source];
  const items: Entry[] = [];
  function add(
    date: string,
    title: string,
    version: string,
    summary: string,
    kind: Kind,
    link = url as string,
  ) {
    if (
      !day.test(date) ||
      date > until ||
      !title ||
      !version ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      return;
    const id = source + "-" + date + "-" + identify(title);
    if (items.some((x) => x.id === id)) return;
    const text = snippet(summary);
    items.push({
      id,
      date,
      brand,
      source,
      url: link,
      version: version.slice(0, 70),
      kind,
      title: title.slice(0, 115),
      summary: text || "官方已发布版本说明，可查看原文了解本次变化。",
      tags: inferTags(title + text),
    });
  }
  if (source === "kimi") {
    // The blog includes undated navigation entries. Only accept dated article cards.
    const document = html.replace(/\\"/g, '"');
    for (const m of document.matchAll(
      /"title":"(Kimi[^"]{1,90})"[^{}]{0,1500}?"href":"((?:\/en)?\/blog\/[\w-]+)","date":"(20\d\d-\d\d-\d\d)"/gi,
    )) {
      if (!/Kimi[ -]?(?:K\d|Agent|Research|Dev|VL|Code|Thinking)/i.test(m[1]))
        continue;
      add(
        m[3],
        m[1] + " 技术发布",
        m[1],
        "月之暗面发布了 " + m[1] + " 的技术博客，原文包含版本介绍与评测信息。",
        "模型发布",
        "https://www.kimi.com" + m[2],
      );
    }
  } else if (source === "mini") {
    for (const row of html.split(/^##\s+/m).slice(1)) {
      const date = /^(20\d\d)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(row);
      if (!date) continue;
      for (const card of row.split(/\[card\]\s*/).slice(1)) {
        const m =
          /^\[([^\]]+)\]\((https:\/\/(?:www\.)?minimaxi?\.com\/[^)]+|https:\/\/(?:www\.)?minimax\.cn\/[^)]+)\)/.exec(
            card,
          );
        if (!m || !/^MiniMax[ -](?:M\d|Internal|Agent|Code)/i.test(m[1]))
          continue;
        const body = card.slice(m[0].length);
        add(
          date[1] +
            "-" +
            date[2].padStart(2, "0") +
            "-" +
            date[3].padStart(2, "0"),
          m[1] + " 发布",
          m[1],
          body,
          body.includes("开源") ? "开源发布" : "模型发布",
          m[2],
        );
      }
    }
  } else if (source === "glm") {
    for (const row of html.split(/\*\*(?=20\d\d-\d\d-\d\d\*\*)/).slice(1)) {
      const m = /^(20\d\d-\d\d-\d\d)\*\*\s+([^\n]+)/.exec(row);
      const version = m?.[2].match(
        /(?:GLM[- .]?\d[\w.-]*|AutoGLM[\w.-]*|Managed Agents)/i,
      )?.[0];
      if (!m || !version) continue;
      add(
        m[1],
        m[2],
        version,
        row.slice(m[0].length).replace(/^.*\]\(https?:\/\/[^\n]+\)\s*$/m, ""),
        /API/.test(m[2])
          ? "API 更新"
          : /发布|上线/.test(m[2])
            ? "模型发布"
            : "能力升级",
      );
    }
  } else if (source === "seed") {
    for (const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)) {
      const m = /^(20\d\d\/\d\d\/\d\d)(?:（最新）)?\s+(.+)/.exec(trim(row));
      if (m)
        add(
          m[1].replaceAll("/", "-"),
          "豆包 Seed-Evolving 版本更新",
          "Seed-Evolving",
          m[2],
          "能力升级",
        );
    }
  } else if (source === "ds") {
    const article = html.split("</article>")[0];
    for (const section of article.split(/<h2\b/).slice(1)) {
      const date = section.split("</h2>")[0].match(day)?.[1];
      if (!date) continue;
      for (const news of section.split(/<h3\b/).slice(1)) {
        const [head, body] = news.split("</h3>");
        if (!body) continue;
        const title = trim("<h3" + head);
        const anchor = head.match(/id="([^"]+)"/)?.[1];
        add(
          date,
          /deepseek/i.test(title) ? title : "DeepSeek " + title,
          title.match(/DeepSeek[- ]V[\w.-]+/i)?.[0] || "DeepSeek",
          body.split("</p>")[0],
          /API/i.test(title)
            ? "API 更新"
            : /发布/.test(title)
              ? "模型发布"
              : "能力升级",
          url + (anchor ? "#" + anchor : ""),
        );
      }
    }
  } else {
    // Only use the rendered China region list, excluding serialized copies in script tags.
    const regions = html.split('<div class="rkb-update"').slice(1);
    for (const section of regions) {
      const anchor = section.match(/^\s*id="([^"]+)"/)?.[1];
      const date = section.match(/<h3[^>]*>(20\d\d-\d\d-\d\d)<\/h3>/)?.[1];
      if (!date || (source === "qwen" && !anchor?.startsWith("region-0-")))
        continue;
      for (const model of section.split(/<h4\b/).slice(1)) {
        const [head, body] = model.split("</h4>");
        const title = trim("<h4" + head);
        const version = title
          .match(/^(?:新增\s*)?(qwen[ -]?\d[\w.-]*)/i)?.[1]
          ?.replace(/^qwen/i, "Qwen");
        if (
          !body ||
          !version ||
          /translate|audio|tts|asr|rerank|embed|image|video|voice/i.test(
            version,
          )
        )
          continue;
        const text = body.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] || "";
        const platform = source === "plan";
        add(
          date,
          platform ? "百炼 Token Plan · " + title : version + " 上架百炼",
          version,
          text,
          platform
            ? "平台接入"
            : text.includes("开源")
              ? "开源发布"
              : text.includes("快照")
                ? "能力升级"
                : "模型发布",
          url + (anchor ? "#" + anchor : ""),
        );
      }
    }
  }
  return newest(items);
}

function upstreamFailure(code: number): FailureReason {
  if (code === 408 || code === 504) return "timeout";
  if (code === 429) return "limited";
  if (code === 401 || code === 403) return "blocked";
  return "upstream";
}

class FeedError extends Error {
  readonly reason: FailureReason;
  readonly retry: boolean;
  constructor(reason: FailureReason, retry = false) {
    super(reason);
    this.reason = reason;
    this.retry = retry;
  }
}

export function failureReason(error: unknown): FailureReason {
  return error instanceof FeedError ? error.reason : "network";
}

async function readSource(id: Source, limit: number) {
  const url =
    requestURLs[id] ??
    sources[id].url + (id === "glm" || id === "mini" ? ".md" : "");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), limit);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Zhiji/2.0 (agent release tracker)",
        "Accept-Language": "zh-CN,zh;q=0.9",
      },
    });
    if (!response.ok || !response.body) {
      void response.body?.cancel().catch(() => {});
      throw new FeedError(
        upstreamFailure(response.status),
        (response.status === 408 || response.status >= 500) &&
          !response.headers.has("Retry-After"),
      );
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let html = "",
      bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 5_000_000) {
        await reader.cancel();
        throw new FeedError("size");
      }
      html += decoder.decode(value, { stream: true });
      // The combined RSS includes years of release notes. Stop after complete recent items.
      if (id === "codex" && (html.match(/<\/item>/g)?.length || 0) >= 60) {
        html = html.slice(0, html.lastIndexOf("</item>") + 7);
        void reader.cancel().catch(() => {});
        break;
      }
    }
    const items = parseSource(id, html + decoder.decode());
    if (!items.length && id === "qwengo") {
      try {
        if (JSON.parse(html).results?.[0]?.trackId === 6466733523) return [];
      } catch {
        throw new FeedError("format");
      }
    }
    if (!items.length) throw new FeedError("format");
    return items;
  } catch (error) {
    if (error instanceof FeedError) throw error;
    if (controller.signal.aborted) throw new FeedError("timeout", true);
    throw new FeedError("network", true);
  } finally {
    clearTimeout(timeout);
  }
}

// Keep both attempts within the client's 20.5 s group request budget.
export async function collect(id: Source) {
  const deadline = Date.now() + 17_000;
  try {
    return await readSource(id, 12_000);
  } catch (error) {
    if (!(error instanceof FeedError) || !error.retry) throw error;
    await new Promise((resolve) => setTimeout(resolve, 350));
    const remaining = deadline - Date.now();
    if (remaining < 1000) throw error;
    return readSource(id, Math.min(12_000, remaining));
  }
}
