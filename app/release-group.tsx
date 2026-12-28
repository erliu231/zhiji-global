"use client";
import { ChevronDown, ChevronRight } from "lucide-react";
import { models, type Entry } from "@/lib/catalog";
import type { Update } from "@/lib/readable";

export function ReleaseGroup({
  row,
  open,
  view,
  readIds,
  markRead,
}: {
  row: Update;
  open: (entry: Entry) => void;
  view: "feed" | "brief" | "news";
  readIds?: string[];
  markRead?: (entries: Entry[]) => void;
}) {
  const { entry, items } = row;
  const unread = readIds && items.some((item) => !readIds.includes(item.id));
  return (
    <article
      className={
        "releaseGroup " + (view === "feed" ? "panel entry" : "release-" + view)
      }
    >
      <span className={"logo " + entry.brand}>
        <img alt="" src={"/brands/" + models[entry.brand].icon} />
      </span>
      <div className="entryBody">
        {view !== "brief" && (
          <div className="meta">
            <b>{models[entry.brand].name}</b>
            <span className="sep">·</span>
            <time>{entry.date}</time>
            {unread && <span className="unreadGroup">未读</span>}
          </div>
        )}
        <h4>{row.title}</h4>
        <p>{row.summary}</p>
        <details
          onToggle={(event) => {
            if (event.currentTarget.open && unread) markRead?.(items);
          }}
        >
          <summary>
            <ChevronDown />
            <span>查看 {items.length} 个版本</span>
            <span>收起版本列表</span>
          </summary>
          <div className="releaseLinks">
            {items.map((item) => (
              <button key={item.id} onClick={() => open(item)}>
                {item.version} <ChevronRight />
              </button>
            ))}
          </div>
        </details>
      </div>
    </article>
  );
}
