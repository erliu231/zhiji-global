import { archiveCopy } from "./archive-copy.ts";
import { plainText, isFiller, sparseCopy, isTechnicalTitle } from "./plain.ts";
import { beijingDay, newest, type Entry } from "./catalog.ts";

import {
  bareRelease,
  everydayCopy,
  groupUpdates,
  product,
  releaseCopy,
  type Update,
} from "./readable.ts";

export type Reading = {
  id: string;
  title: string;
  summary: string;
  impact: string;
  format?: "version";
};
export type Brief = {
  date: string;
  lead: string;
  items: Reading[];
  records?: Entry[];
};
export type Interpretation = {
  impact: string;
  reason: string;
  original?: string;
  versionOnly?: boolean;
  mode: "editor" | "brief" | "local";
};

// Publication days are dates, independent of the viewer's timezone.
export function shiftDay(day: string, offset: number) {
  return new Date(Date.parse(day + "T00:00:00Z") + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
type Rule = [RegExp, string, string];
const topics: Rule[] = [
  [
    /context window|context length|上下文|长文本/i,
    "长文档阅读",
    "处理长文档时，可以问问开头和结尾各写了什么，看看 AI 有没有漏掉重点。",
  ],
  [
    /tool call|function calling|工具调用|插件|连接器|\bMCP\b|connector/i,
    "外部工具的使用",
    "如果你会让 AI 查日历或读表格，先试一次简单查询，看看它能否拿到正确的内容。",
  ],
  [
    /voice|speech|audio|语音|音频|朗读/i,
    "语音与音频",
    "如果常用语音输入，建议用一段包含人名和专业术语的录音验证效果。",
  ],
  [
    /vision|video|image|视觉|图片|视频|多模态/i,
    "图像与视频",
    "如果你常用 AI 看图或分析视频，可以拿熟悉的素材试试，看看它能否读懂关键细节。",
  ],
  [
    /security|permission|权限|安全/i,
    "安全与权限",
    "更新前看一下应用能访问哪些文件和账号，只开启用得上的权限。",
  ],
  [
    /files?\b|upload|文件|上传/i,
    "文件处理",
    "需要处理附件时，可用一份非敏感文件检查格式支持、上传与读取结果。",
  ],
  [
    /memory|history|session|记忆|历史|会话/i,
    "聊天记录和记忆",
    "经常接着上次的话题聊天？打开一段旧对话，看看 AI 能不能接着做完之前的事。",
  ],
  [
    /agent|subagent|automation|workflow|智能体|任务|自动化/i,
    "自动完成任务",
    "如果你经常让 AI 连续做几件事，可以试一次熟悉的任务，看看每一步有没有遗漏。",
  ],
  [
    /web search|research|搜索|调研/i,
    "搜索与调研",
    "用于调研时，建议打开回答中的原始链接，核对日期和引用内容。",
  ],
  [
    /reasoning|推理|思考/i,
    "推理能力",
    "如果你常让 AI 解难题，可以用同一道题比较答案和等待时间。",
  ],
  [
    /coding|terminal|editor|code review|编程|代码|命令行|编码工具/i,
    "写代码的功能",
    "如果你用 AI 写代码，先在项目副本上试一次，检查它改了哪些文件，程序还能不能正常运行。",
  ],
  [
    /model|模型/i,
    "模型能力",
    "拿你平常会问的问题试一次。比较答案是否准确、等待时间和费用，再决定要不要换模型。",
  ],
];
export function priorityReason(e: Entry): string {
  if (e.insight) return e.insight.reason;
  const text = [e.title, e.summary, e.note].join(" ");
  if (
    /(?:critical security|security (?:patch|fix|vulnerability)|紧急安全|严重漏洞|高危漏洞|安全补丁)/i.test(
      text,
    )
  )
    return "涉及重要安全修复";
  if (
    !/no breaking changes|not deprecated|无破坏性变更|不会停用/i.test(text) &&
    /breaking changes?|deprecat(?:ed|ion|ing)|sunset(?:ting)?\b|discontinu(?:ing|ed)|retir(?:ement|ing)|停止服务|停止支持|不再支持|停用|下线|弃用|不兼容|强制迁移/i.test(
      text,
    )
  )
    return "原来的用法可能需要更换";
  if (
    !/unchanged|no change|不变/i.test(text) &&
    /(?:pric(?:e|ing)|billing|rate limits?).{0,18}(?:chang|increas|lower|reduc|decreas|doubl)|(?:reduc|increas|lower)\w* (?:the )?(?:price|rate limit)|降价|涨价|调价|(?:价格|费用|费率|配额|限流|计费).{0,10}(?:调整|降低|提高|下调|上调|变更|翻倍)/i.test(
      text,
    )
  )
    return "费用或可用额度发生变化";
  if (isPreview(e)) return "";
  if (archiveCopy[e.id]?.[3]) return archiveCopy[e.id][3]!;
  if (
    e.kind === "开源发布" ||
    /open[- ](?:sourced|weights)|开放权重/.test(text)
  )
    return "开发者可以获取模型文件";
  if (
    e.kind === "模型发布" ||
    /generally available|general availability|正式开放|正式上线|正式发布|正式推出|(?:introducing|launching)\s+(?:GPT|Gemini|Claude|Qwen|Grok|DeepSeek)/i.test(
      text,
    )
  )
    return "新模型或新功能正式开放";
  if (
    /(?:now supports?|introducing|新增|首次支持|开放).{0,30}(?:multi.agent|computer use|tool calling|video input|实时视频|多智能体|电脑操作|工具调用|音频输入|百万级上下文)/i.test(
      text,
    )
  )
    return "新增实用功能";
  return "";
}
function isPreview(e: Entry) {
  return (
    e.kind === "预览版" ||
    /内测|测试版|预览|灰度|\b(?:alpha|beta|preview|rc)\b/i.test(
      e.title + " " + e.version,
    )
  );
}
export function interpret(e: Entry, reading?: Reading): Entry {
  if (e.insight && !reading) return e;
  const reason = priorityReason(e);
  const edited = archiveCopy[e.id];
  if (edited && !reading) {
    const [title, summary, impact] = edited;
    return {
      ...e,
      title,
      summary,
      insight: {
        mode: "editor",
        reason,
        impact,
        original: [e.title, e.summary, e.note].filter(Boolean).join(" · "),
      },
    };
  }
  const raw = e.note?.startsWith("原文摘要 · ")
    ? e.note.slice(7)
    : !/[\u3400-\u9fff]/.test(e.summary) && /[a-z]{4}/i.test(e.summary)
      ? e.summary
      : "";
  const original = raw ? [e.title, raw].join(" · ") : undefined;
  if (
    reading &&
    !isFiller(reading.summary) &&
    !isTechnicalTitle(reading.title)
  ) {
    // Some GitHub tags only show a version. Prefer the full official notes
    // for these releases without accepting external URLs from the writer.
    const notes =
      e.releaseKey === "openclaw:v2026.11.35"
        ? "https://github.com/openclaw/openclaw/blob/v2026.11.35/CHANGELOG/2026.11.35.md"
        : e.releaseKey === "openclaw:v2026.12.21"
          ? "https://docs.openclaw.ai/releases/2026.12.21"
          : undefined;
    return {
      ...e,
      ...(notes ? { url: notes, sourceName: "OpenClaw 官方更新说明" } : {}),
      title: plainText(reading.title),
      summary: plainText(reading.summary),
      insight: {
        reason,
        impact: plainText(reading.impact),
        mode: "brief",
        original: notes
          ? undefined
          : original ||
            [e.title, e.summary, e.note].filter(Boolean).join(" · "),
      },
    };
  }
  const text = raw || [e.title, e.summary, e.note].join(" ");
  const rule = topics.find(([pattern]) => pattern.test(text));
  if (!reason && bareRelease(e, raw)) {
    const { title, summary, impact } = releaseCopy(e, 1);
    return {
      ...e,
      title,
      summary,
      insight: { impact, reason, mode: "local", original, versionOnly: true },
    };
  }
  if (!raw && !reason && isFiller(e.summary)) {
    const { title, summary, impact } = sparseCopy(e, product(e), isPreview(e));
    const specific =
      !isTechnicalTitle(e.title) &&
      /新增|更新了|修复|支持|改进|开放/.test(e.title);
    return {
      ...e,
      title: specific ? plainText(e.title) : title,
      summary: specific ? "具体适用设备和开放范围请查看官方说明。" : summary,
      insight: {
        reason,
        impact: specific ? rule?.[2] || impact : impact,
        mode: "local",
        original: specific ? e.title : e.version,
      },
    };
  }
  const isWarning = /安全修复|更换|额度/.test(reason);
  const copy = !isWarning && everydayCopy(e, raw);
  if (copy) {
    return {
      ...e,
      title: copy.title,
      summary: copy.summary,
      insight: {
        reason,
        impact: copy.impact,
        mode: "local",
        original: original || [e.title, e.summary].join(" · "),
      },
    };
  }
  const advice = reason.includes("更换")
    ? "先确认你用的功能是否受影响，查看停用时间和替代办法，给自己留出切换时间。"
    : reason.includes("额度")
      ? "看看自己的套餐是否在调整范围内，再按平常的用量估算每月费用。"
      : reason.includes("安全修复")
        ? "先核对你正在用的版本。如果在受影响的范围内，按官方说明尽快更新。"
        : /问题修复与稳定性|没有列出|未列出|未说明|bug fixes and improvements|^Release notes\b/i.test(
              text,
            )
          ? "如果现在用得顺手，可以等详细说明公布后再决定是否升级。"
          : rule?.[2] ||
            (isPreview(e)
              ? "这个版本还在测试，日常使用可以等正式版。"
              : "先看这次更新是否适用于你的设备和账号，再决定要不要升级。");
  const result: Entry = {
    ...e,
    insight: {
      impact: advice,
      reason,
      mode: raw ? "local" : "editor",
      original,
    },
  };
  if (raw) {
    const name = product(e);
    const fix = /^(?:[-*]\s*)?(?:fix(?:es|ed)?|resolv(?:e|es|ed))\b/i.test(raw);
    const subject = rule?.[1];
    const action = fix
      ? "修复了问题"
      : isPreview(e)
        ? "发布了测试版"
        : "有新变化";
    result.title =
      name +
      (isPreview(e) && (reason || subject || fix) ? "（测试版）" : " ") +
      (reason ||
        (subject ? subject + (fix ? "问题得到修复" : "有更新") : action));
    result.summary = reason.includes("安全修复")
      ? "这次修复关系到使用安全，建议尽快确认自己是否需要更新。"
      : reason.includes("更换")
        ? "部分旧用法可能受影响。如果你正在使用相关功能，建议提前看看官方的调整安排。"
        : reason.includes("额度")
          ? "如果你按用量付费，或经常用完可用次数，这次调整值得留意。"
          : subject
            ? advice
            : fix
              ? "发布说明提到了问题修复。遇到故障时，可以对照原文看看是否和自己的情况相同。"
              : isPreview(e)
                ? "新版本还在测试中，想尝鲜可以先看看官方说明。"
                : "目前还没有足够的信息说明这次更新对日常使用有什么影响。";
  } else if (
    !isWarning &&
    e.summary.includes("本次更新包含问题修复与稳定性改进")
  ) {
    result.title =
      product(e) + (isPreview(e) ? " 测试版" : " ") + "修复了一些问题";
    result.summary = "官方没有列出具体修复了哪些问题。";
  }
  if (!raw) {
    const cleanedTitle = isTechnicalTitle(result.title)
      ? product(e) + " 有新的发布记录"
      : plainText(result.title);
    const cleanedSummary = plainText(result.summary);
    const empty = isFiller(result.summary);
    result.title = cleanedTitle;
    result.summary = empty ? advice : cleanedSummary;
    if (
      result.insight &&
      (e.note || result.title !== e.title || result.summary !== e.summary)
    )
      result.insight.original = [e.title, empty ? "" : e.summary, e.note]
        .filter(Boolean)
        .join(" · ");
  }
  return result;
}
export function ranked(items: Entry[]) {
  return newest([...items]).sort(
    (a, b) => Number(!!priorityReason(b)) - Number(!!priorityReason(a)),
  );
}

// Keep collection diagnostics in Settings. Also covers issues cached by
// earlier clients before the editorial check was added to the writer.
export function containsBriefStatus(text: string) {
  return text.split(/[。！？\n]/).some((part) => {
    const sentence = part.trim();
    const aboutCollection =
      /^(?:本次|今日|昨日|本期)?(?:刷新|同步|抓取|采集|写入|重试|未能刷新|无法刷新)|来源|数据源|信息源|生成早报|早报生成|站点同步|早报写入/.test(
        sentence,
      );
    return (
      aboutCollection &&
      /失败|没有成功|未成功|未能|未刷新|未同步|无法|不齐|超时|受限|不可用|不完整|异常/.test(
        sentence,
      )
    );
  });
}

function digestLead(rows: Update[]) {
  const first = rows.find((row) => !row.entry.insight?.versionOnly);
  if (first) {
    const more = rows.find(
      (row) => row !== first && !row.entry.insight?.versionOnly,
    );
    if (more) return first.title + "。" + more.title + "。";
    return first.title + "。" + first.summary;
  }
  if (!rows.length) return "本期暂无精选动态，可以查看往期早报。";
  if (rows.length === 1) {
    const row = rows[0];
    if (row.items.length > 1)
      return (
        "昨天收录的 " +
        row.items.length +
        " 个测试版都来自 " +
        product(row.entry) +
        "。发布记录里没有列出具体改动，日常使用可以等正式版。"
      );
    return row.title + "。" + row.summary;
  }
  return "昨天收录的发布记录只提供了版本号，还看不出具体变化。可以等详细说明公布后再决定是否升级。";
}

export function reportFor(entries: Entry[], date: string, briefs: Brief[]) {
  const saved = briefs.find((b) => b.date === date);
  const day = new Map(
    entries.filter((e) => e.date === date).map((e) => [e.id, e]),
  );
  const readings = new Map(saved?.items.map((item) => [item.id, item]));
  // The digest can load even when an entire feed group is unavailable.
  for (const entry of saved?.records ?? []) {
    const reading = readings.get(entry.id);
    if (reading && entry.date === date && !day.has(entry.id))
      day.set(entry.id, interpret(entry, reading));
  }
  // A published issue (even an empty one) owns its selection. Subsequent
  // discoveries remain in the feed until the issue itself is revised.
  const list = saved
    ? [...readings.keys()].flatMap((id) => {
        const entry = day.get(id);
        return entry ? [entry] : [];
      })
    : ranked([...day.values()]);
  const major = list.filter((e) => priorityReason(e));
  const secondary = (e: Entry) =>
    readings.get(e.id)?.format === "version" ||
    (!saved && e.insight?.versionOnly);
  const versions = list.filter(secondary);
  const highlights = list.filter((e) => !secondary(e));
  const mainRows = groupUpdates(highlights);
  const versionRows = groupUpdates(versions);
  const extra = day.size - list.length;
  const missing = saved ? readings.size - list.length : 0;
  const lead =
    saved?.lead &&
    !missing &&
    !containsBriefStatus(saved.lead) &&
    !isFiller(saved.lead) &&
    !isTechnicalTitle(saved.lead)
      ? plainText(saved.lead)
      : digestLead([...mainRows, ...versionRows]);
  return {
    list,
    mainRows,
    versionRows,
    major,
    highlights,
    versions,
    lead,
    extra,
    missing,
    saved: !!saved,
    count: new Set(list.map((e) => e.brand)).size,
  };
}

export function morningNotice(
  now: number,
  lastDay: string,
  items: Entry[],
  briefs: Brief[],
  include?: (entry: Entry) => boolean,
) {
  const day = beijingDay(now);
  const hour = new Date(now + 8 * 3600000).getUTCHours();
  if (hour < 8 || hour >= 12 || day === lastDay) return null;
  const report = reportFor(items, shiftDay(day, -1), briefs);
  const list = include ? report.list.filter(include) : report.list;
  if (report.missing || !list.length) return null;
  const rows = groupUpdates(list);
  const lead = include ? digestLead(rows) : report.lead;
  const important = list.filter((e) => priorityReason(e)).length;
  const teaser =
    lead.length > 85
      ? lead.slice(0, 85).replace(/[。！？，、]$/, "") + "…"
      : lead;
  return {
    day,
    body: `昨日 ${rows.length} 条更新${important ? "，" + important + " 条重要" : ""}。${teaser}`,
  };
}
