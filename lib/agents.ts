import {
  models,
  sources,
  newest,
  type Brand,
  type Entry,
  type Kind,
  type Source,
} from "./catalog.ts";

// These are public listings. No credentials or visitor-provided URLs are used.
const month =
  "January|February|March|April|May|June|July|August|September|October|November|December";
const englishDate = new RegExp("(?:" + month + ") \\d{1,2}, 20\\d\\d");
const wordDate = (s: string) => {
  const stamp = Date.parse(
    /^[A-Za-z]+ \d{1,2}, 20\d\d$/.test(s) ? s + " 00:00:00 UTC" : s,
  );
  return Number.isFinite(stamp)
    ? new Date(stamp).toISOString().slice(0, 10)
    : "";
};
const iso = (y: string, m: string, d: string) =>
  [y, m.padStart(2, "0"), d.padStart(2, "0")].join("-");
const plain = (s: string) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;[^&\n]{0,120}&gt;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#(?:x27|39);/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;|\u200b/g, " ")
    .replace(/\[([^\]\n]+)\]\([^)]+\)/g, "$1")
    .replace(/[*\x60]/g, "")
    .replace(/\s+/g, " ")
    .trim();
function short(body: string) {
  const txt = plain(body)
    .replace(/^(?:What's changed|Highlights|Latest|更新说明)\s*/i, "")
    .trim();
  if (!/[\u3400-\u9fff]/.test(txt))
    return txt.length > 340 ? txt.slice(0, 336) + "…" : txt;
  const cut = txt.split(/(?<=[。！？])|\.\s/)[0];
  return cut.length > 112 ? cut.slice(0, 110) + "…" : cut;
}
function slug(input: string) {
  let n = 0;
  for (let i = 0; i < input.length; i++)
    n = (Math.imul(n, 31) + input.charCodeAt(i)) >>> 0;
  return n.toString(36);
}
const topics: [string, RegExp][] = [
  ["工具调用", /tool calls?|tools? use|工具调用/i],
  ["语音", /voice|audio|speech|语音|朗读/i],
  ["文件处理", /file|文档|文件/i],
  ["画面理解", /image input|vision|视觉理解/i],
  ["多智能体", /multi.agent|subagent|子智能体|多智能体/i],
  ["自动化", /automat|schedule|workflow|自动化|定时任务/i],
  ["模型接入", /model|模型/i],
  ["跨端协作", /remote|跨端|远程/i],
  ["移动端", /ios\b|android|移动端/i],
  ["记忆", /memor(y|ies)|记忆/i],
  ["问题修复", /fix|修复|reliability|bug/i],
];
type Event = {
  date: string;
  key: string;
  version: string;
  body: string;
  title?: string;
  kind?: Kind;
  url?: string;
  brand?: Brand;
  tags?: string[];
  stableVersion?: boolean;
};

export function parseAgents(id: Source, raw: string, until: string): Entry[] {
  const source = sources[id];
  const items = new Map<string, Entry>();
  function add(ev: Event) {
    const { date, key, version } = ev;
    const brand = ev.brand || source.brand;
    if (
      !/^20\d\d-\d\d-\d\d$/.test(date) ||
      date > until ||
      wordDate(date) !== date ||
      !key ||
      !version
    )
      return;
    const model = models[brand];
    const preview =
      /(?:[-.](?:alpha|beta|rc|pre)(?:[.-]|\d|$))|灰度|预览/i.test(version);
    const kind = ev.kind || (preview ? "预览版" : "版本更新");
    const body = short(ev.body);
    const tags = Array.from(
      new Set([
        ...(ev.tags || []),
        ...topics.filter(([, r]) => r.test(body)).map(([t]) => t),
        model.category,
      ]),
    ).slice(0, 3);
    const versionTitle = version
      .toLowerCase()
      .startsWith(model.name.toLowerCase())
      ? version
      : model.name + " " + version;
    const title = ev.title || versionTitle + (preview ? " 预览更新" : " 更新");
    const chinese = /[\u3400-\u9fff]/.test(body);
    const generic =
      /^(?:bug fixes and improvements|bug fixes and reliability improvements|bug fixes|minor fixes)$/i.test(
        body,
      );
    const summary = generic
      ? "本次更新包含问题修复与稳定性改进，官方没有列出具体改动。"
      : chinese
        ? body
        : "发布记录没有说明具体变化。";
    const cli =
      id === "codex" &&
      version.match(
        /^Codex CLI(?: Release:)? v?(\d+\.\d+\.\d+(?:-[\w.-]+)?)$/i,
      );
    const entry: Entry = {
      id: id + "-" + date + "-" + slug(key),
      date,
      brand,
      source: id,
      kind,
      title: title.slice(0, 138),
      version: version.slice(0, 68),
      summary,
      tags,
      note: !chinese && !generic && body ? "原文摘要 · " + body : undefined,
      url: ev.url || source.url,
      releaseKey: cli
        ? "codexcli:rust-v" + cli[1]
        : ev.stableVersion
          ? id + ":" + key
          : undefined,
    };
    items.set(entry.id, entry);
  }

  if (["dsh", "zed", "cc", "openclaw", "codexcli"].includes(id)) {
    for (const entry of raw.split("<entry>").slice(1)) {
      const url = entry.match(/<link\b[^>]*href="([^"]+)"/)?.[1];
      const prefix = source.url + "/tag/";
      if (!url?.startsWith(prefix)) continue;
      const tag = url.slice(prefix.length);
      if (!/^(?:rust-|dsh-)?v\d[\w.-]*$/.test(tag)) continue;
      const version = tag.replace(/^(?:rust-|dsh-)/, "");
      const date =
        entry.match(/<(?:published|updated)>(20\d\d-\d\d-\d\d)/)?.[1] || "";
      const body =
        entry.split("<content")[1]?.split("</content>")[0]?.slice(0, 4800) ||
        "";
      const lines = body
        .split("&lt;li&gt;")
        .slice(1)
        .map((line) => plain(line.split("&lt;/li&gt;")[0]))
        .filter(Boolean);
      // A version heading may be followed by actual changes in the next bullet.
      const first =
        lines.find((line) =>
          /critical security|security (?:patch|fix|vulnerability)|紧急安全|高危漏洞|安全补丁/i.test(
            line,
          ),
        ) ||
        lines.find(
          (line) =>
            !/^Release notes/i.test(line) &&
            line.replace(
              /^(?:release\s+|version\s+)?(?:rust-|dsh-)?v?/i,
              "",
            ) !== version.slice(1),
        ) ||
        body.replace(/^[^>]*>/, "");
      add({
        date,
        key: tag,
        version: id === "codexcli" ? "CLI " + version : version,
        url,
        stableVersion: true,
        body: first
          .replace(/&lt;.*?&gt;/g, " ")
          .replace(/@[\w-]+/g, "")
          .trim(),
        tags: id === "codexcli" ? ["命令行"] : [],
      });
    }
  } else if (id === "wb") {
    for (const row of raw.split(/<h2\b/i).slice(1)) {
      const [head, section] = row.split("</h2>");
      const version = head?.match(/>(\d+\.\d+\.\d+)\s*版本/);
      const date = head?.match(/20\d\d-\d\d-\d\d/)?.[0];
      if (!version || !date || !section) continue;
      const ref = head.match(/id="([^"]+)"/)?.[1];
      add({
        date,
        key: version[1],
        version: version[1] + (head.includes("灰度中") ? " 灰度版" : ""),
        body: section.split("</li>")[0],
        stableVersion: true,
        url: source.url + (ref ? "#" + ref : ""),
      });
    }
  } else if (["qoderzh", "qwdesk", "qwweb"].includes(id)) {
    for (const row of raw.split("<Update ").slice(1)) {
      const [header, ...content] = row.split(">");
      const d = header.match(/(20\d\d)年(\d{1,2})月(\d{1,2})日/);
      if (!d) continue;
      const date = iso(d[1], d[2], d[3]);
      const v = header.match(/description="([^"]+)"/)?.[1];
      const vnum = v?.match(/\d+[\d.]+/)?.[0];
      const body = content.join(">").split("</Update")[0];
      const bullets = body.match(/^\s*-\s+(.+)/m)?.[1];
      add({
        date,
        key: vnum || date,
        version: v || (id === "qwweb" ? "网页端" : "客户端"),
        body: bullets || body,
        stableVersion: !!vnum,
        url: source.url + (vnum && id === "qoderzh" ? "#" + vnum : ""),
        tags: [id === "qwweb" ? "网页端" : "桌面端"],
      });
    }
  } else if (["muse", "botapp", "xiaodou", "qwengo"].includes(id)) {
    let app;
    try {
      app = JSON.parse(raw).results?.[0];
    } catch {
      return [];
    }
    if (!app?.version || !source.url.endsWith("id" + app.trackId)) return [];
    const body = String(app.releaseNotes || "");
    if (id === "qwengo" && !/(?:Qwen|千问)\s*Go\b/i.test(body)) return [];
    add({
      date: String(app.currentVersionReleaseDate).slice(0, 10),
      key: app.version,
      version: "iOS " + app.version,
      body,
      tags: ["iOS"],
      stableVersion: true,
    });
  } else if (id === "codex") {
    for (const row of raw.split("<item>").slice(1)) {
      const url = row.match(/<link>([^<]+)<\/link>/)?.[1];
      const date = wordDate(row.match(/<pubDate>([^<]+)/)?.[1] || "");
      const topic = plain(row.match(/<title>([^<]+)<\/title>/)?.[1] || "");
      if (
        !url ||
        !/^https:\/\/(?:developers\.openai\.com|learn\.chatgpt\.com)\//.test(
          url,
        )
      )
        continue;
      const body =
        row.split("<content:encoded>")[1]?.split("</content:encoded>")[0] || "";
      if (!/codex/i.test(topic + " " + body.slice(0, 400))) continue;
      add({
        date,
        key: url,
        version: topic,
        title: /^Codex app$/i.test(topic)
          ? "Codex 桌面端功能更新"
          : "Codex · " + topic,
        url,
        body:
          body
            .split("\n")
            .find((s) => plain(s).length > 20 && !s.startsWith("#")) || topic,
      });
    }
  } else if (id === "chatgpt") {
    for (const chunk of raw.split(/<h1\b[^>]*>/i).slice(1)) {
      const h = plain(chunk.split("</h1>")[0]);
      if (!englishDate.test(h)) continue;
      const date = wordDate(h);
      for (const piece of chunk.split(/<h2\b[^>]*>/i).slice(1)) {
        const [heading, p] = piece.split("</h2>");
        if (!p) continue;
        const title = plain(heading);
        const body = plain(p.split("</p>")[0]);
        const brand = /\bdots?\b/i.test(title + " " + body.slice(0, 100))
          ? "dots"
          : "chatgpt";
        add({
          date,
          brand,
          key: title,
          version: models[brand].name,
          title: models[brand].name + " · " + title,
          body,
          kind: "能力升级",
        });
      }
    }
  } else if (id === "claudeweb") {
    // The public changelog includes a structured list of products and supported surfaces.
    const document = raw
      .replace(/"\]\)<\/script><script[^>]*>self\.__next_f\.push\(\[1,"/g, "")
      .replace(/\\"/g, '"');
    for (const row of document.split('"_id":"changelog-').slice(1)) {
      const part = row.slice(0, 6000);
      if (!/"slug":"desktop"|Claude Desktop/i.test(part)) continue;
      const slug = part.match(/"slug":"([\w-]+)","publishedDate"/)?.[1];
      const date = part.match(/"publishedDate":"(20\d\d-\d\d-\d\d)"/)?.[1];
      const title = part.match(/"title":"(.*?)","slug"/)?.[1];
      if (!slug || !date || !title) continue;
      add({
        date,
        key: slug,
        version: "Claude Desktop",
        title: "Claude Desktop · " + title,
        body: part.match(/"text":"([^"]+)/)?.[1] || title,
        url: source.url + "/" + slug,
        kind: "能力升级",
      });
    }
  } else if (id === "antimd") {
    for (const section of raw.split(/^## /m).slice(1)) {
      const sectionName = section.split("\n")[0].trim();
      if (!sectionName.startsWith("Antigravity")) continue;
      for (const p of section.split(/^### \[/m).slice(1)) {
        const v = p.match(/^(v[\d.]+)\]/)?.[1];
        const when = p.slice(0, 220).match(englishDate)?.[0];
        if (!v || !when) continue;
        const version = sectionName + " " + v;
        add({
          date: wordDate(when),
          version,
          key: version,
          stableVersion: true,
          body: p.split(/^### /m)[1]?.split("\n")[0] || "",
          tags: [sectionName.split(" ")[1]],
        });
      }
    }
  } else if (id === "gpt") {
    for (const section of raw.split(/^### (?=\w+, 20\d\d)/m).slice(1)) {
      const year = section.match(/, (20\d\d)/)?.[1];
      for (const p of section.split(/^#### /m).slice(1)) {
        const [when, context, body] = p.split(/\n\s*\n/);
        if (!year || !context || !body) continue;
        const version = context.match(/Model: ([\w.-]+)/)?.[1] || "OpenAI API";
        if (!/gpt/i.test(context + " " + body)) continue;
        add({
          date: wordDate(when.trim() + ", " + year),
          key: context + body.slice(0, 60),
          version,
          title: version + " · 接口更新",
          body,
          kind: "API 更新",
        });
      }
    }
  } else if (id === "gemini") {
    for (const section of raw.split(/^## /m).slice(1)) {
      const when = section.split("\n")[0].match(englishDate)?.[0];
      if (!when) continue;
      for (const row of section.split(/^\*\s+/m).slice(1)) {
        const title = plain(row.split("**:")[0].split("\n")[0]);
        if (!title) continue;
        add({
          date: wordDate(when),
          key: title,
          title: "Gemini · " + title.slice(0, 84),
          version: row.match(/gemini-[\w.-]+/i)?.[0] || "Gemini API",
          body: row,
          kind: "API 更新",
        });
      }
    }
  } else if (id === "grokapp" || id === "grokbot") {
    for (const row of raw.split(/<time dateTime="/).slice(1)) {
      const date = row.slice(0, 10);
      const title = plain(row.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)?.[1] || "");
      if (!title) continue;
      const name = models[source.brand].name;
      add({
        date,
        key: date + "-" + title,
        title: name + " · " + title,
        version: name,
        body:
          row
            .split("</h3>")[1]
            ?.split(/<\/(?:p|li)>/)
            .find((s) => plain(s).length > 16) || title,
        url: source.url + "#" + date,
      });
    }
  }
  return newest(Array.from(items.values()));
}
