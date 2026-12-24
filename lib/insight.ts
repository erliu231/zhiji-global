import { beijingDay, models, newest, type Entry } from "./catalog.ts";

export type Reading = {
  id: string;
  title: string;
  summary: string;
  impact: string;
};
export type Brief = { date: string; lead: string; items: Reading[] };
export type Interpretation = {
  impact: string;
  reason: string;
  original?: string;
  mode: "editor" | "brief" | "local";
};

// Publication days are dates, independent of the viewer's timezone.
export function shiftDay(day: string, offset: number) {
  return new Date(Date.parse(day + "T00:00:00Z") + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
const curated: Record<string, [string, string?]> = {
  "cc-2026-12-24-358": [
    "在 Windows 上用 Git Bash 跑自动任务时，可以先重试之前会中断的命令，核对工作目录是否正确。",
  ],
  "antimd-2026-12-24-app-2431": [
    "如果上次登录后找不到语言菜单，更新后可直接去外观设置切回中文。",
  ],
  "openclaw-2026-12-24-stable-twenty": [
    "如果你正在选升级版本，先看发布说明是否已补全。单凭标签还无法判断这次升级有什么收益。",
  ],
  "openclaw-2026-12-24-beta-three": [
    "需要在重启后恢复长任务的团队，可以在测试环境先验证只读权限和任务续跑。",
  ],
  "codexcli-2026-12-24-alpha-fifteen": [
    "依赖稳定命令行脚本的用户可以等正式版，预览构建尚未说明具体变化。",
  ],
  "codex-2026-12-23-cli-stable": [
    "日常小改动和复杂审查可以分别设置推理强度，不必反复修改整个项目的配置。",
  ],
  "wb-2026-12-23-5140": [
    "常从手机派发工作的人，可用一个低风险任务测试插件权限，再决定要不要把流程搬到云端。",
  ],
  "qoderzh-2026-12-23-0612": [
    "用语音给远程任务下指令时，先校对文件名和代码标识符，避免识别错误传给机器人。",
  ],
  "dsh-2026-12-23-alpha": [
    "可让辅助模型先处理检索或整理，再由主模型决策。用同一任务对比耗时和调用费用。",
  ],
  "dsh-2026-12-23-rc": [
    "运行较慢的 PowerShell 命令时，先检查任务状态，再决定是否重新执行。",
  ],
  "qwdesk-2026-12-23-a291": [
    "提交长文档前可先检查开头和结尾，上传失败时只重试失败的文件。",
  ],
  "qwdesk-2026-12-23-b290": [
    "核对资料时，可以把网页和对话并排放在屏幕上，减少来回切换。",
  ],
  "chatgpt-2026-12-23-sound": [
    "做演示或视频原型时，可以把音频需求和项目说明放在同一处，导出前核对格式。",
    "项目新增音频生成能力",
  ],
  "zed-2026-12-23-1340": [
    "团队统一编辑器版本前，可以先在一个项目里验证插件和快捷键。",
  ],
  "openclaw-2026-12-23-beta-two": [
    "准备回退版本时，仍建议先备份重要会话，并在副本中验证恢复。",
  ],
  "chatgpt-2026-12-22-meetings": [
    "会议后可先让助理整理行动项，再核对每项的负责人和截止日期。",
    "新增会议纪要和任务整理能力",
  ],
  "antimd-2026-12-22-app-2430": [
    "常在电脑和手机间切换的开发者，可先查看账号有没有远程入口，再测试一次短任务。",
    "远程智能体扩大开放范围",
  ],
  "cc-2026-12-21-354": [
    "需要处理大型代码库时，可用同一组改动对比两个模型的审查质量和耗时。",
    "编程助手新增模型选择",
  ],
  "grokbot-2026-12-20-slack": [
    "团队可在一个测试频道中验证分派和结果回传，再决定是否推广。",
    "团队协作新增任务分派入口",
  ],
  "qoderzh-2026-12-18-0611": [
    "可把项目规范写进工作区指令，让不同成员发起的任务遵循相同要求。",
    "新增云端建站与工作区指令",
  ],
  "gpt-2026-12-18-live12": [
    "做远程演示或现场指导时，先测试视频延迟和接入权限，再决定是否开启画面共享。",
    "实时语音接口新增视频输入",
  ],
  "claudeweb-2026-12-16-managed": [
    "管理员可先在测试账号验证哪些文件允许传输，再向团队开放。",
  ],
  "qwengo-2026-11-19-launch": [
    "需要跨平台完成多步工作的用户，可先检查千问里是否已有 Go! 入口。",
    "云端个人智能体上线",
  ],
  "ds-2026-11-13-deepseek-api": [
    "做资料检索的应用可以在同一个任务里验证联网结果和文件引用，尤其要检查引用是否对应。",
    "开放联网搜索与文件处理",
  ],
  "glm-2026-12-02-glm-5-4": [
    "已有智谱接口的开发者可先在测试环境更换模型标识，对比延迟和返回格式。",
    "新模型接口开放",
  ],
};
type Rule = [RegExp, string, string];
const topics: Rule[] = [
  [
    /context window|context length|上下文|长文本/i,
    "上下文长度",
    "长文档用户可用实际材料对比首尾信息的召回情况，并检查输入费用。",
  ],
  [
    /tool call|function calling|工具调用|插件|connector/i,
    "工具调用",
    "依赖外部工具的工作流，建议先用一组只读任务检查参数和结果能否正确传递。",
  ],
  [
    /voice|speech|audio|语音|音频|朗读/i,
    "语音与音频",
    "如果常用语音输入，建议用一段包含人名和专业术语的录音验证效果。",
  ],
  [
    /vision|video|image|视觉|图片|视频|多模态/i,
    "图像与视频",
    "多模态任务可沿用同一份样本，比较识别细节和响应速度。",
  ],
  [
    /security|permission|权限|安全/i,
    "安全与权限",
    "团队管理员应核对适用版本和授权范围，确认现有任务仍按预期运行。",
  ],
  [
    /files?\b|upload|文件|上传/i,
    "文件处理",
    "需要处理附件时，可用一份非敏感文件检查格式支持、上传与读取结果。",
  ],
  [
    /memory|history|session|记忆|历史|会话/i,
    "会话与记忆",
    "依赖历史上下文的用户可重开一段已有对话，检查能否继续之前的任务。",
  ],
  [
    /agent|subagent|automation|workflow|智能体|任务|自动化/i,
    "智能体任务",
    "经常运行多步任务的用户可重跑一条熟悉的流程，检查中间步骤和最终结果。",
  ],
  [
    /web search|research|搜索|调研/i,
    "搜索与调研",
    "用于调研时，建议打开回答中的原始链接，核对日期和引用内容。",
  ],
  [
    /reasoning|推理|思考/i,
    "推理能力",
    "可在同一道复杂任务上比较结果、耗时和用量，选择合适的推理设置。",
  ],
  [
    /coding|terminal|editor|code review|编程|代码|命令行/i,
    "编程工具",
    "在独立分支试跑一次常用任务，检查改动范围并执行已有测试。",
  ],
  [
    /model|模型/i,
    "模型能力",
    "可用自己的典型任务对比新旧模型的准确性、响应时间和费用，再决定是否切换。",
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
    return "现有功能可能需要迁移";
  if (
    !/unchanged|no change|不变/i.test(text) &&
    /(?:pric(?:e|ing)|billing|rate limits?).{0,18}(?:chang|increas|lower|reduc|decreas|doubl)|(?:reduc|increas|lower)\w* (?:the )?(?:price|rate limit)|降价|涨价|调价|(?:价格|费用|费率|配额|限流|计费).{0,10}(?:调整|降低|提高|下调|上调|变更|翻倍)/i.test(
      text,
    )
  )
    return "费用或调用额度发生变化";
  if (isPreview(e)) return "";
  if (curated[e.id]?.[1]) return curated[e.id][1]!;
  if (
    e.kind === "开源发布" ||
    /open[- ](?:sourced|weights)|开放权重/.test(text)
  )
    return "新增开放模型或权重";
  if (
    e.kind === "模型发布" ||
    /generally available|general availability|正式开放|正式上线|正式发布|正式推出|(?:introducing|launching)\s+(?:GPT|Gemini|Claude|Qwen|Grok|DeepSeek)/i.test(
      text,
    )
  )
    return "模型或核心能力正式发布";
  if (
    /(?:now supports?|introducing|新增|首次支持|开放).{0,30}(?:multi.agent|computer use|tool calling|video input|实时视频|多智能体|电脑操作|工具调用|音频输入|百万级上下文)/i.test(
      text,
    )
  )
    return "新增关键任务能力";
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
  const reason = priorityReason(e);
  const raw = e.note?.startsWith("原文摘要 · ")
    ? e.note.slice(7)
    : !/[\u3400-\u9fff]/.test(e.summary) && /[a-z]{4}/i.test(e.summary)
      ? e.summary
      : "";
  const original = raw ? [e.title, raw].join(" · ") : undefined;
  if (reading)
    return {
      ...e,
      title: reading.title,
      summary: reading.summary,
      insight: { reason, impact: reading.impact, mode: "brief", original },
    };
  const text = [e.title, e.summary, e.note].join(" ");
  const rule = topics.find(([pattern]) => pattern.test(text));
  const advice =
    curated[e.id]?.[0] ||
    (reason.includes("迁移")
      ? "请核对停用日期、受影响的版本和替代接口，在截止前完成兼容测试。"
      : reason.includes("额度")
        ? "请按近一个月的实际调用量重新估算费用，并检查限流与重试设置。"
        : /(?:问题修复与稳定性|没有列出|未列出|未说明|bug fixes and improvements)/i.test(
              text,
            )
          ? "公告尚未列明具体改动。若当前版本运行稳定，可先观察反馈再升级。"
          : rule?.[2] ||
            (isPreview(e)
              ? "这是试用阶段的版本。先在测试环境验证兼容性，再考虑用于日常工作。"
              : "留意官方说明中的适用平台和开放范围，更新后先验证最常用的操作。"));
  const local = !!raw;
  const result: Entry = {
    ...e,
    insight: {
      impact: advice,
      reason,
      mode: local ? "local" : "editor",
      original,
    },
  };
  if (local) {
    const verb = /\b(fix(?:es|ed)?|resolv(?:e|es|ed))\b/i.test(text)
      ? "问题修复"
      : /\b(add(?:s|ed)?|introduc(?:e|ing|es)|now supports?)\b/i.test(text)
        ? "功能新增"
        : "版本调整";
    const short = rule?.[1] || "";
    const label = reason || [short, verb].filter(Boolean).join(" · ");
    const name = models[e.brand].name;
    result.title =
      name +
      (/\d/.test(e.version) &&
      e.version.length <= 36 &&
      !name.includes(e.version)
        ? " " + e.version
        : "") +
      " · " +
      label;
    result.summary = reason
      ? reason + "。具体适用版本和范围请核对官方公告。"
      : short
        ? "公告涉及" + short + "，归类为" + verb + "。详情可对照下方原文。"
        : "已收到英文版本说明，尚未确认具体影响。可在详情中对照英文原文。";
  }
  return result;
}
export function ranked(items: Entry[]) {
  return newest([...items]).sort(
    (a, b) => Number(!!priorityReason(b)) - Number(!!priorityReason(a)),
  );
}
export function reportFor(entries: Entry[], date: string, briefs: Brief[]) {
  const list = ranked(entries.filter((e) => e.date === date));
  const major = list.filter((e) => priorityReason(e));
  const saved = briefs.find((b) => b.date === date);
  const lead =
    saved?.lead ||
    (list.length
      ? list[0].title + "。" + list[0].summary
      : "这个日期暂未收录更新，可切换日期查看往期早报。");
  return {
    list,
    major,
    lead,
    saved: !!saved,
    count: new Set(list.map((e) => e.brand)).size,
  };
}

export function morningNotice(
  now: number,
  lastDay: string,
  items: Entry[],
  briefs: Brief[],
) {
  const day = beijingDay(now);
  const hour = new Date(now + 8 * 3600000).getUTCHours();
  if (hour < 8 || hour >= 12 || day === lastDay) return null;
  const report = reportFor(items, shiftDay(day, -1), briefs);
  if (!report.list.length) return null;
  return {
    day,
    body:
      "昨日 " +
      report.list.length +
      " 条更新，" +
      report.major.length +
      " 条重要。" +
      report.lead.slice(0, 85),
  };
}
