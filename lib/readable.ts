import { isFiller } from "./plain.ts";
import { models, type Entry } from "./catalog.ts";

const releaseNumber =
  /^(?:CLI\s+)?v?(\d+\.\d+\.\d+)(?:[-.](alpha|beta|pre|preview|rc)[.-]?(\d+))?$/i;
const labels: Record<string, string> = {
  alpha: "早期测试版",
  beta: "测试版",
  pre: "预览版",
  preview: "预览版",
  rc: "正式发布前的测试版",
};
export function product(e: Entry) {
  return e.source === "codexcli" || /^Codex CLI\b/i.test(e.version)
    ? "Codex 编程助手"
    : models[e.brand].name;
}

// Only an exact tag or a known empty release placeholder is safe to collapse.
// Extra text, including a one-line fix or a warning, must stay visible.
export function bareRelease(e: Entry, raw: string) {
  if (!releaseNumber.test(e.version)) return false;
  const name = models[e.brand].name;
  const title = e.title.replace(/ (?:预览更新|更新)$/, "");
  if (title !== name + " " + e.version && title !== e.version) return false;
  if (!raw) return !e.note && (!e.summary || isFiller(e.summary));
  const tag = raw.trim().replace(/^(?:release\s+|version\s+)/i, "");
  return (
    (tag.startsWith(name + " ") ? tag.slice(name.length + 1) : tag).replace(
      /^(?:rust-|dsh-)?v?/i,
      "",
    ) === e.version.replace(/^(?:CLI\s+)?v?/i, "")
  );
}

export function releaseCopy(e: Entry, count: number) {
  const stage = releaseNumber.exec(e.version)?.[2]?.toLowerCase();
  const suffix = stage ? labels[stage] : "新版本";
  const title =
    product(e) +
    " 发布了" +
    (count === 1 ? "一个" : " " + count + " 个") +
    suffix;
  const summary =
    count === 1
      ? "目前只看到版本号，还无法判断具体改了什么。"
      : "这些发布记录只列出了版本号，暂时看不出具体改动。";
  const advice = stage
    ? e.source === "codexcli"
      ? "只用网页版 ChatGPT 的人无需安装，日常写代码可以等正式版。"
      : "日常使用可以等正式版。"
    : "如果现在用得顺手，可以等详细说明公布后再决定是否升级。";
  const impact =
    e.source === "codexcli"
      ? "这是在电脑终端里输入命令、让 Codex 帮忙写代码的工具。想尝鲜时，建议先用项目副本试一试。"
      : stage
        ? "测试版可能还不稳定。想尝鲜的话，先拿不重要的文件试用，保留原来的版本。"
        : "先确认新版本适用于你的设备，再查看常用功能是否有变化。";
  return { title, summary: summary + advice, impact };
}

export type Update = {
  entry: Entry;
  items: Entry[];
  title: string;
  summary: string;
};

// Group after applying filters. The individual records stay intact for
// bookmarks, links, read state, exact version search and historical issues.
export function groupUpdates(entries: Entry[]): Update[] {
  const rows: Update[] = [];
  const batches = new Map<string, Update>();
  for (const entry of entries) {
    const tag = releaseNumber.exec(entry.version);
    const key =
      entry.insight?.versionOnly && !entry.insight.reason && tag?.[2]
        ? [
            entry.date,
            entry.brand,
            entry.source,
            tag[1],
            tag[2].toLowerCase(),
          ].join("|")
        : "";
    const batch = key && batches.get(key);
    if (batch) {
      batch.items.push(entry);
      continue;
    }
    const row = {
      entry,
      items: [entry],
      title: entry.title,
      summary: entry.summary,
    };
    rows.push(row);
    if (key) batches.set(key, row);
  }
  for (const row of rows) {
    if (row.items.length < 2) continue;
    row.items.sort((a, b) =>
      a.version.localeCompare(b.version, "en", { numeric: true }),
    );
    const { title, summary } = releaseCopy(row.entry, row.items.length);
    row.title = title;
    row.summary = summary;
  }
  return rows;
}

// Rewrite only statements whose action and object are both explicit.
const everyday: [RegExp, string, string, string][] = [
  [
    /^(?:(?:新增|现已支持|支持|新增对)(?:工具调用|函数调用)(?:能力|功能|的支持)?|(?:added support for|now supports?) (?:tool use|tool calls?))[。.!！]?$/i,
    "可以请其他工具帮忙了",
    "AI 可以把任务中的一步交给已连接的程序，例如查询日历里的安排。",
    "能使用哪些工具取决于所在应用和你的授权。可以先试试查询，确认结果后再让它修改资料。",
  ],
  [
    /^(?:(?:新增|现已支持|支持)多智能体(?:协作|协同|并行)(?:功能)?|(?:added support for|now supports?) multi[- ]agent (?:collaboration|workflows?|coordination))[。.!！]?$/i,
    "可以让多个 AI 助手分工",
    "同一个任务可以分给几个助手合作完成。例如，一个查资料，另一个整理表格。",
    "做报告时，先把每个助手要交付的内容说清楚，最后再核对来源。",
  ],
  [
    /^(?:新增|支持|现已支持)(?:百万级上下文|长上下文)(?:能力)?[。！]?$/,
    "一次可以参考更多资料",
    "处理长报告或很长的聊天记录时，可以把更多内容放在一起分析，少分几次发送。",
    "读长文时，可以请 AI 把每条结论对应的段落一起列出来，方便检查有没有遗漏。",
  ],
  [
    /^(?:新增|支持|现已支持)(?:多模态输入|多模态理解)(?:能力)?[。！]?$/,
    "可以结合不同形式的资料回答",
    "AI 可以把不同类型的内容放在一起分析。具体能用哪些格式，要看应用提供的选项。",
    "如果输入框允许附图，可以把图表和问题一起发过去，请它解释图里的变化。",
  ],
  [
    /^(?:新增|开放|现已支持)(?:模型 )?API(?: 接口|调用|访问)?[。！]?$/i,
    "开放给开发者使用",
    "开发者可以把这项服务加进自己的应用。你平时使用的软件是否提供它，要看开发者的安排。",
    "如果你只使用现成的应用，暂时无需设置。可以留意常用应用的功能菜单。",
  ],
  [
    /^(?:新增|支持|现已支持)(?:MCP|MCP 工具|MCP 协议|MCP 服务器)(?:接入|连接)?[。！]?$|^(?:added support for|now supports?) MCP(?: servers?| tools?)?[.!]?$/i,
    "能连接更多外部服务",
    "通过统一的连接方式，AI 助手可以和兼容的工具或资料服务配合使用。",
    "先看看你要用的服务是否支持 MCP。连接时只允许它访问需要的资料。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:PDFs?|PDF (?:file )?uploads?|PDF files?)[.!]?$/i,
    "可以处理 PDF 文件了",
    "可以直接把 PDF 交给工具处理，少做一步格式转换。",
    "整理报告时，可以先用一份公开资料试试，核对回答和原文是否一致。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:resuming sessions?|session resumption|session restore)[.!]?$/i,
    "可以接着上次的任务继续做",
    "重新打开以前的任务后，可以接着处理，少花时间重复交代背景。",
    "先看看上次进行到哪一步，再补充这次的要求。",
  ],
  [
    /^(?:fix(?:ed|es)? (?:a |an )?(?:crash|issue causing a crash) (?:on (?:startup|launch)|when starting (?:up|the app))|修复(?:了)?(?:启动|打开应用)时(?:的|出现的)?(?:崩溃|闪退)(?:问题)?)[。.!]?$/i,
    "修复了打开时闪退的问题",
    "此前打开应用时可能会突然退出，这次修复了这个问题。",
    "如果你之前一打开就退出，更新后可以重新试一次。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:exporting (?:chats|conversations)|chat export)[.!]?$/i,
    "可以把聊天记录导出来了",
    "你可以把对话另存一份，方便以后查找和整理。",
    "准备分享给同事时，先检查导出的内容里有没有私人信息。",
  ],
  [
    /^新增会话全文搜索.*侧边栏.*标题.*正文/,
    "可以在侧边栏搜到以前聊过的内容",
    "忘了对话标题也没关系，输入聊天里记得的几个字，就能查找那段对话。",
    "想找上次讨论的方案，可以试着搜索方案里的关键词。",
  ],
  [
    /^改善长会话界面.*输入.*加载.*切换侧栏.*流畅/,
    "长对话里打字和切换侧栏更流畅",
    "聊天记录很长时，打开对话、输入文字和切换侧栏都会更顺畅。",
    "如果你经常在同一段对话里接着做事，这次改进更值得关注。",
  ],
  [
    /^Search API 现已支持图片搜索.*以文搜图.*以图搜图.*指定区域/,
    "开发者可以给应用加上搜图功能",
    "接入这个搜索服务的应用，可以用文字或图片找图，还能只搜索图片里选中的部分。",
    "这是给开发者用的接口。你能否直接用上搜图功能，还要看常用的应用有没有接入。",
  ],
  [
    /^修复连接器市场重复请求同一页数据的问题.*减少.*等待/,
    "浏览能连接的外部工具时等待更短",
    "浏览可连接的外部工具时，软件不会再重复加载同一页内容。",
    "如果之前打开工具列表很慢，更新后可以再试一次。",
  ],
  [
    /^优化定时任务列表加载，减少卡顿等待/,
    "打开定时任务列表更顺畅",
    "查看已安排的任务时，列表加载更快，等待更少。",
    "如果你设置了定时提醒或自动任务，可以打开列表看看。新版本可能先向部分用户开放。",
  ],
  [
    /^自动任务可选择连接器事件.*编辑.*保存时无需先暂停/,
    "修改自动任务时不用先暂停",
    "外部工具发生指定变化时，可以让任务自动开始。已启用的这类任务也能直接修改并保存。",
    "如果你用其他应用触发自动任务，这次可以少做一次暂停操作。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:tool|function) calling[.!]?$/i,
    "可以请其他工具帮忙了",
    "在已连接工具的应用里，AI 可以请其他程序帮忙完成某一步，例如查询日历。",
    "具体能做什么取决于应用接入了哪些工具，以及你允许它访问哪些信息。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:web search|searching the web)[.!]?$/i,
    "可以联网搜索了",
    "回答问题时，AI 可以到网上查找资料。",
    "查时效性强的信息时，可以打开引用链接核对日期。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:file uploads?|uploading files)[.!]?$/i,
    "可以上传文件了",
    "现在可以直接把文件交给应用，不用把内容逐段复制进去。",
    "先试一份不含个人信息的小文件，看看支持哪些格式。",
  ],
  [
    /^fix(?:ed|es)? (?:a |an )?crash (?:when|while) uploading files?[.!]?$/i,
    "修复了上传文件时闪退的问题",
    "以前上传文件时应用可能会突然关闭，这次修复了这个问题。",
    "如果你碰到过这个问题，可以更新后再试一次。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:image input|image uploads?)[.!]?$/i,
    "可以接收图片了",
    "在支持这个功能的应用里，你可以把图片和问题一起交给 AI。",
    "可以先用一张不含私人信息的图片，看看它能否读懂你关心的细节。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:voice input|speech input)[.!]?$/i,
    "可以直接说出问题了",
    "你可以用语音输入问题，少打一些字。",
    "使用时可能需要打开麦克风权限。人名和数字容易听错，发送前请核对一下。",
  ],
  [
    /^(?:add(?:ed|s)? support for|now supports?) (?:chat history search|searching chat history)[.!]?$/i,
    "可以搜索聊天记录了",
    "输入关键词就能查找以前的对话。",
    "找不到上次讨论的方案时，可以搜索你记得的几个字。",
  ],
  [
    /^支持自动朗读回复内容\s*-\s*新增更多插件及连接器/,
    "可以自动读出回复了",
    "除了听 AI 读出回答，现在还能连接更多外部工具。",
    "不方便看屏幕时，可以试试自动朗读。",
  ],
];
export function everydayCopy(e: Entry, raw: string) {
  const source = (raw || e.summary).trim().replace(/^[-•]\s*/, "");
  const amount = source.match(
    /^(?:上下文(?:窗口|长度)?(?:已)?(?:扩大|增加|扩展|提升)(?:到|至)|(?:increased|extended|expanded) (?:the )?context (?:length|window) to)\s*(\d[\d,.]*\s*(?:万|[KkMm])?)\s*(?:个\s*)?tokens?[。.!]?$/i,
  );
  if (amount) {
    const count = amount[1]
      .trim()
      .replace(
        /^(\d+(?:\.\d+)?)\s*k$/i,
        (_, n: string) => "约 " + Number(n) / 10 + " 万",
      )
      .replace(
        /^(\d+(?:\.\d+)?)\s*m$/i,
        (_, n: string) => "约 " + Number(n) * 100 + " 万",
      );
    return {
      title:
        product(e) +
        (e.kind === "预览版" ? "（测试版）" : " ") +
        "一次能参考更多资料",
      summary:
        "一次可参考的内容上限提高到 " +
        count +
        " 个文字片段。处理长文档时，可以少拆成几段发送。",
      impact:
        "这个数量包括之前的对话和资料，每个片段的字数不固定。核对长报告时，请它标出原文出处。",
    };
  }
  const match = everyday.find(([pattern]) => pattern.test(source));
  if (!match) return;
  return {
    title: product(e) + (e.kind === "预览版" ? "（测试版）" : " ") + match[1],
    summary: match[2],
    impact: match[3],
  };
}
