"use client";
import { oldStars } from "@/lib/watch";
import { accountHeaders, storageKey } from "./account";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  groups,
  sourceIds,
  newest,
  type Feed,
  type Entry,
  type Brand,
} from "@/lib/catalog";
import {
  newReleases,
  mergeEntries,
  type Scope,
  type History,
} from "@/lib/reminders";
import {
  interpret,
  morningNotice,
  ranked,
  priorityReason,
  type Brief,
} from "@/lib/insight";
import { editions } from "@/lib/editions";
import { groupUpdates } from "@/lib/readable";
import { kindLabel } from "@/lib/plain";

function read<T>(name: string, initial: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem(storageKey("zj:", name)) || "null") ??
      initial
    );
  } catch {
    return initial;
  }
}
function store(name: string, value: unknown) {
  try {
    localStorage.setItem(storageKey("zj:", name), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
const blank: Feed = { items: [], status: [] };
type Marks = { follow: Brand[]; save: string[]; watch: string[] };
type Operation = { kind: keyof Marks; key: string; on: boolean };
const emptyMarks: Marks = { follow: [], save: [], watch: [] };
function applyOp(m: Marks, op: Operation): Marks {
  const list = m[op.kind].filter((k) => k !== op.key);
  return { ...m, [op.kind]: op.on ? [op.key, ...list] : list };
}

export function useTracker() {
  const [feed, setFeed] = useState(blank);
  const [refreshing, setRefreshing] = useState(true);
  const [toast, setToast] = useState("");
  const [marks, setMarks] = useState(emptyMarks);
  const [sync, setSync] = useState<"loading" | "local" | "synced" | "pending">(
    "loading",
  );
  const [readIds, setReadIds] = useState<string[]>([]);
  const [scope, setScope] = useState<Scope>("all");
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [morning, setMorning] = useState(false);
  function changeMorning(on: boolean) {
    store("morning", on);
    setMorning(on);
  }
  const [majorOnly, setMajorOnly] = useState(false);
  function changeMajorOnly(value: boolean) {
    setMajorOnly(value);
    store("majorOnly", value);
  }
  const [system, setSystem] = useState(false);
  const [canNotify, setCanNotify] = useState(false);
  const running = useRef(false);
  function changeScope(value: Scope) {
    store("scope", value);
    setScope(value);
  }
  async function changeSystem() {
    if (system) {
      setSystem(false);
      store("system", false);
      return;
    }
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      notify("此浏览器暂不支持系统通知");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        notify("未获授权，可在浏览器的站点设置中允许通知");
        return;
      }
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg?.active) {
        notify("通知服务还在准备中，请稍后再试");
        return;
      }
      await reg.showNotification("智迹全球版 · 通知已开启", {
        body: "在前台检测到新版本时，会在这里提醒你。",
        icon: "/app-192.png",
        tag: "zhiji-ready",
      });
      setSystem(true);
      store("system", true);
    } catch {
      notify("未能启用系统通知，请检查浏览器的通知权限");
    }
  }
  const pending = useRef<Operation[]>([]);
  const syncing = useRef(false);
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((message: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(message);
    timer.current = setTimeout(() => setToast(""), 3000);
  }, []);

  // Replay only changed keys. A second device can add other favorites independently.
  const syncMarks = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;
    try {
      do {
        const r = await fetch("/api/marks", {
          headers: accountHeaders(),
          cache: "no-store",
          signal: AbortSignal.timeout(9000),
        });
        if (!r.ok) throw Error();
        const m = (await r.json()) as Marks & { local?: boolean };
        if (m.local) {
          setSync("local");
          return;
        }
        if (!Array.isArray(m.follow) || !Array.isArray(m.save) || !Array.isArray(m.watch)) throw Error();
        let updated: Marks = m;
        while (pending.current.length) {
          const op = pending.current[0];
          const write = await fetch("/api/marks", {
            method: "POST",
            headers: {
              ...accountHeaders(),
              "Content-Type": "application/json",
            },
            body: JSON.stringify(op),
            signal: AbortSignal.timeout(9000),
          });
          if (!write.ok || !((await write.json()) as { ok?: boolean }).ok)
            throw Error();
          updated = applyOp(updated, op);
          pending.current.shift();
          store("queue", pending.current);
        }
        store("marks", updated);
        setMarks(updated);
        setSync("synced");
      } while (pending.current.length);
    } catch {
      setSync("pending");
    } finally {
      syncing.current = false;
    }
  }, []);

  const refresh = useCallback(
    async (manual = false) => {
      if (running.current) return;
      running.current = true;
      last.current = Date.now();
      setRefreshing(true);
      void syncMarks();
      try {
        const saved = read<Brief[]>("briefs", []);
        const latestBriefs = fetch("/api/digest", {
          headers: accountHeaders(),
          cache: "no-store",
          signal: AbortSignal.timeout(6500),
        })
          .then(async (r) => {
            if (!r.ok) return saved;
            const response = (await r.json()) as { editions?: Brief[] };
            if (!Array.isArray(response.editions)) return saved;
            const list = response.editions as Brief[];
            store("briefs", list);
            setBriefs(list);
            return list;
          })
          .catch(() => saved);
        const cached = read<Feed>("cache", blank);
        const batches = await Promise.all(
          groups.map(async (ids, index): Promise<Feed> => {
            try {
              const r = await fetch(
                "/api/feed?group=" + index + (manual ? "&refresh=1" : ""),
                {
                  headers: accountHeaders(),
                  cache: "no-store",
                  signal: AbortSignal.timeout(20500),
                },
              );
              if (!r.ok) throw Error();
              const data = (await r.json()) as Feed;
              if (!Array.isArray(data.items) || !data.status?.length)
                throw Error();
              return data;
            } catch {
              return {
                items: [],
                status: ids.map((source) => ({
                  source,
                  ok: false,
                  reason: "group" as const,
                  checked:
                    cached.status.find((s) => s.source === source)?.checked ||
                    0,
                })),
              };
            }
          }),
        );
        const data = {
          items: newest(batches.flatMap((x) => x.items)),
          status: batches.flatMap((x) => x.status),
        };
        const merged = {
          ...data,
          items: newest(mergeEntries(cached.items, data.items)),
        };
        setFeed(merged);
        store("cache", merged);
        const successes = data.status.filter((s) => s.ok).length;
        const { updated, alerts: discovered } = newReleases(
          read<History>("baseline", {}),
          data.items,
          data.status.filter((s) => s.ok).map((s) => s.source),
          read<Scope>("scope", "all"),
          read<Marks>("marks", emptyMarks).follow,
        );
        store("baseline", updated);
        const explanations = new Map(
          (await latestBriefs).flatMap((b) => b.items).map((x) => [x.id, x]),
        );
        const alerts = ranked(
          discovered.filter(
            (e) => !read("majorOnly", false) || !!priorityReason(e),
          ),
        ).map((e) => interpret(e, explanations.get(e.id)));
        if (alerts.length) {
          const major = alerts.filter((e) => priorityReason(e)).length;
          const rows = groupUpdates(alerts);
          const lead =
            rows.find((row) => !row.entry.insight?.versionOnly) ?? rows[0];
          const first = lead.entry;
          const message =
            (major ? "重要更新 · " : "") +
            lead.title +
            (rows.length > 1 ? " 等 " + rows.length + " 条" : "");
          notify(message);
          if (
            read("system", false) &&
            "Notification" in window &&
            Notification.permission === "granted" &&
            "serviceWorker" in navigator
          ) {
            void navigator.serviceWorker
              .getRegistration()
              .then((reg) =>
                reg?.showNotification(
                  major
                    ? "智迹全球版 · " + major + " 条重要更新"
                    : "智迹全球版 · 发现更新",
                  {
                    body: major
                      ? first.title +
                        (first.title.includes(priorityReason(first))
                          ? ""
                          : " · " + priorityReason(first)) +
                        (rows.length > 1 ? "，共 " + rows.length + " 条" : "")
                      : message,
                    icon: "/app-192.png",
                    tag: "zhiji-" + first.id,
                    data: { open: "news" },
                  },
                ),
              )
              .catch(() => notify("请在铃铛里查看新动态"));
          }
        } else if (manual)
          notify(
            successes === sourceIds.length
              ? "已检查全部官方来源"
              : successes +
                  " / " +
                  sourceIds.length +
                  " 个来源可用，其余显示历史记录",
          );
      } catch {
        setFeed((old) => ({
          ...old,
          status: sourceIds.map((source) => ({
            source,
            ok: false,
            reason: "group" as const,
            checked: old.status.find((s) => s.source === source)?.checked || 0,
          })),
        }));
        if (manual) notify("暂时无法联网，已保留上次的记录");
      } finally {
        setRefreshing(false);
        running.current = false;
      }
    },
    [notify, syncMarks],
  );

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    setScope(read("scope", "all"));
    setMajorOnly(read("majorOnly", false));
    setMorning(read("morning", false));
    setBriefs(read<Brief[]>("briefs", []));
    setCanNotify("Notification" in window && "serviceWorker" in navigator);
    setSystem(
      "Notification" in window &&
        Notification.permission === "granted" &&
        read("system", false),
    );
    const local = { ...emptyMarks, ...read<Marks>("marks", emptyMarks) };
    const queue = read<Operation[]>("queue", []);
    try {
      const legacyKey = storageKey("zj3:", "watched");
      const stars = oldStars(JSON.parse(localStorage.getItem(legacyKey) || "null"), queue);
      if (stars.length) {
        local.watch = [...new Set([...local.watch, ...stars])];
        queue.push(...stars.map(key => ({ kind: "watch" as const, key, on: true })));
      }
      if (store("queue", queue) && store("marks", local)) localStorage.removeItem(legacyKey);
    } catch { /* Keep in-memory preferences when local storage is disabled. */ }
    pending.current = queue;
    setMarks(local);
    setFeed(read("cache", blank));
    setReadIds(read("read", []));
    void refresh();
    function visible() {
      if (
        document.visibilityState === "visible" &&
        Date.now() - last.current > 60_000
      )
        void refresh();
    }
    const online = () => void refresh();
    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 15 * 60_000);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", online);
    return () => {
      clearInterval(heartbeat);
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", online);
    };
  }, [refresh]);

  function toggle(kind: keyof Marks, key: string, label?: string) {
    const on = !marks[kind].some((k) => k === key);
    const op = { kind, key, on };
    const updated = applyOp(marks, op);
    const stored = store("marks", updated);
    setMarks(updated);
    if (sync !== "local") {
      pending.current.push(op);
      store("queue", pending.current);
      setSync("pending");
      void syncMarks();
    }
    notify(
      !stored && sync === "local"
        ? "本次会话生效，浏览器未允许本地存储"
        : kind === "watch"
          ? (on ? "已关注 " : "已取消关注 ") + (label || "该项目")
        : kind === "follow"
          ? on
            ? "已关注，可在「我的关注」查看更新"
            : "已取消关注"
          : on
            ? "已加入我的收藏"
            : "已取消收藏",
    );
  }
  function markRead(entries: Entry[]) {
    const next = [...new Set([...entries.map((e) => e.id), ...readIds])].slice(
      0,
      600,
    );
    setReadIds(next);
    store("read", next);
  }
  const entries = useMemo(() => {
    const notes = new Map(briefs.flatMap((b) => b.items).map((x) => [x.id, x]));
    return newest([...feed.items, ...editions]).map((e) =>
      interpret(e, notes.get(e.id)),
    );
  }, [feed.items, briefs]);
  useEffect(() => {
    const records = groupUpdates(entries).slice(0, 100);
    store(
      "offline",
      records.map(({ entry: { date, kind, insight }, title, summary }) => ({
        date,
        title,
        kind: kindLabel(kind),
        summary,
        note: insight?.impact,
      })),
    );
  }, [entries]);
  useEffect(() => {
    if (
      !morning ||
      !system ||
      scope === "off" ||
      refreshing ||
      !feed.status.some((s) => s.ok)
    )
      return;
    async function checkReport() {
      if (
        document.visibilityState !== "visible" ||
        Notification.permission !== "granted" ||
        !read("morning", false) ||
        !read("system", false) ||
        read("scope", "all" as Scope) === "off"
      )
        return;
      const note = morningNotice(
        Date.now(),
        read("lastBrief", ""),
        entries,
        briefs,
        scope === "all" && !majorOnly
          ? undefined
          : (e) =>
              (scope !== "following" || marks.follow.includes(e.brand)) &&
              (!majorOnly || !!priorityReason(e)),
      );
      if (!note) return;
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg?.active || read<string>("lastBrief", "") === note.day) return;
      store("lastBrief", note.day);
      try {
        await reg.showNotification("智迹全球版 · 每日早报", {
          body: note.body,
          tag: "zhiji-brief-" + note.day,
          icon: "/app-192.png",
          data: { open: "brief" },
        });
      } catch {
        store("lastBrief", "");
      }
    }
    const check = () => {
      void checkReport().catch(() => {});
    };
    check();
    const timer = window.setInterval(check, 30000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [
    morning,
    system,
    scope,
    majorOnly,
    marks.follow,
    refreshing,
    entries,
    briefs,
    feed.status,
  ]);
  return {
    refresh,
    morning,
    changeMorning,
    briefs,
    majorOnly,
    changeMajorOnly,
    scope,
    changeScope,
    system,
    changeSystem,
    canNotify,
    refreshing,
    notify,
    toast,
    entries,
    marks,
    toggle,
    sync,
    status: feed.status,
    readIds,
    markRead,
  };
}
