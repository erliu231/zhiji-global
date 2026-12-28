"use client";
import { storageKey, accountHeaders } from "./account";
import { combineHistory } from "@/lib/guard-data";
import { useEffect, useRef, useState } from "react";
import {
  sourceFor,
  sources,
  provenance,
  takeHistory,
  calendarDay,
  arrived,
  type Release,
  type Packet,
  type SourceKey,
  type History,
  type Data,
  type Board,
} from "@/lib/rank";
import type { useTracker } from "./use-tracker";
import { repositories } from "@/lib/scores";
const get = <T>(key: string, other: T): T => {
  try {
    return (
      JSON.parse(localStorage.getItem(storageKey("zj3:", key)) || "null") ??
      other
    );
  } catch {
    return other;
  }
};
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem(storageKey("zj3:", k), JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};
type Feed = {
  missing?: string[];
  rows: Release[];
  checked: number;
  at: number;
  fallback?: boolean;
};
const feeds = Array.from(
  { length: Math.ceil(repositories.length / 5) },
  (_, i) => "feed" + i,
);
const jobs = [...sources, ...feeds];
const isBoard = (s: string): s is SourceKey => sources.includes(s as SourceKey);
const isGlobal = (k: string) => k.split("|")[1] === "";
type Tracker = ReturnType<typeof useTracker>;
export function useRanks(t: Tracker, tab: number) {
  const [data, setData] = useState<Data>({});
  const [hist, setHist] = useState<History>({});
  const [repo, setRepo] = useState<Record<string, Feed>>({});
  const watched = t.marks.watch;
  const [alerts, setAlerts] = useState(false);
  const [notice, setNotice] = useState("");
  const [board, setBoard] = useState<Board>("general");
  const [ready, setReady] = useState(false),
    [failure, setFailure] = useState(false);
  const [busy, setBusy] = useState<string[]>([]);
  const pending = useRef(new Set<string>());
  const current = useRef<Record<string, Feed | Packet>>({});
  const history = useRef<History>({});
  const settings = useRef({ t, watched, alerts });
  settings.current = { t, watched, alerts };
  function toggle(id: string, name: string) {
    t.toggle("watch", id, name);
  }
  function changeAlerts() {
    if (!alerts) {
      const baseline: Record<string, Record<string, number>> = {};
      for (const day of Object.keys(history.current).sort())
        Object.assign(baseline, history.current[day]);
      for (const [k, positions] of Object.entries(baseline))
        if (isGlobal(k)) save("pos:" + k, positions);
    }
    setAlerts(!alerts);
    save("alerts", !alerts);
    if (!alerts)
      t.notify(
        t.scope === "off"
          ? "请在铃铛中开启提醒后接收排名变化"
          : "前台发现已关注的项目升入全球前三时提醒",
      );
  }
  function track(source: SourceKey, packet: Packet, live: boolean) {
    const past = history.current;
    history.current = takeHistory(past, source, packet);
    const updated = history.current[calendarDay(packet.at)];
    const { t, watched, alerts } = settings.current;
    if (!live || !alerts) return;
    const changes = new Set<string>();
    for (const [k, positions] of Object.entries(updated)) {
      if (!isGlobal(k) || sourceFor(k.split("|")[0] as Board) !== source)
        continue;
      const prev = get<Record<string, number>>("pos:" + k, {});
      for (const id of arrived(prev, positions, watched)) {
        const name = packet.rows.find((r) => r.id === id)?.name;
        if (name && t.scope !== "off") changes.add(name);
      }
      save("pos:" + k, positions);
    }
    if (!changes.size) return;
    const message = Array.from(changes).join("、") + " 新进入全球榜单前三";
    setNotice(message);
    save("notice", message);
    t.notify(message);
    if (
      t.system &&
      "Notification" in window &&
      Notification.permission === "granted" &&
      navigator.serviceWorker
    )
      navigator.serviceWorker
        .getRegistration()
        .then((reg) =>
          reg?.showNotification("智迹全球版 · 榜单变化", {
            body: message,
            tag: "zhiji-ranks-" + source,
            icon: "/app-192.png",
            data: { open: "ranks" },
          }),
        )
        .catch(() => {});
  }
  function publish() {
    const s: Data = {},
      p: Record<string, Feed> = {};
    for (const [k, item] of Object.entries(current.current))
      if (isBoard(k)) s[k] = item as Packet;
      else p[k] = item as Feed;
    setRepo(p);
    setData(s);
    setHist(history.current);
    save("history", history.current);
  }
  async function loadSeed() {
    setFailure(false);
    let seed: Record<string, Feed | Packet> = {};
    try {
      const res = await fetch("/api/ranks?source=snapshot", {
        headers: accountHeaders(),
      });
      if (res.ok) seed = await res.json();
    } catch {}
    history.current = get("history", {});
    void fetch("/api/ranks?source=history", {
      headers: accountHeaders(), signal: AbortSignal.timeout(12000),
    }).then(async res => {
      if (!res.ok) return;
      const past = await res.json() as History;
      history.current = combineHistory(history.current, past, Date.now());
      publish();
    }).catch(() => {});
    for (const k of jobs) {
      const cached = get<Packet | Feed | undefined>("data:" + k, undefined);
      const choice =
        cached && cached.at >= (seed[k]?.at || 0)
          ? cached
          : seed[k]
            ? { ...seed[k], fallback: true }
            : undefined;
      if (choice?.rows?.length) {
        current.current[k] = choice;
        if (isBoard(k)) track(k, choice as Packet, false);
      }
    }
    publish();
    setReady(true);
    setFailure(!current.current.model);
  }
  async function refresh(names: string[], force = false) {
    const requests = names.filter((k) => {
      if (pending.current.has(k)) return false;
      const freq = isBoard(k) ? provenance[k][2] : 180;
      return (
        force ||
        Date.now() - get("last:" + k, 0) >= freq * 60000 ||
        !current.current[k]
      );
    });
    const pull = async () => {
      for (let k; (k = requests.shift()); ) {
        if (pending.current.has(k)) continue;
        pending.current.add(k);
        setBusy([...pending.current]);
        const old = current.current[k];
        try {
          const res = await fetch("/api/ranks?source=" + k, {
            headers: accountHeaders(),
            signal: AbortSignal.timeout(35000),
          });
          const item = (await res.json()) as Packet | Feed;
          if (
            !res.ok ||
            !item?.at ||
            !item.rows?.length ||
            item.fallback ||
            (old && old.at > item.at)
          )
            throw Error("Stale");
          current.current[k] = item;
          save(
            "last:" + k,
            Date.now() -
              ("missing" in item && item.missing?.length
                ? (180 - 5) * 60000
                : 0),
          );
          save("data:" + k, item);
          if (isBoard(k)) track(k, item as Packet, true);
          if (k === "model") setFailure(false);
        } catch {
          if (old) current.current[k] = { ...old, fallback: true };
          save(
            "last:" + k,
            Date.now() - ((isBoard(k) ? provenance[k][2] : 180) - 5) * 60000,
          );
        } finally {
          pending.current.delete(k);
          setBusy([...pending.current]);
          publish();
        }
      }
    };
    await Promise.all([pull(), pull()]);
  }
  useEffect(() => {
    setAlerts(get("alerts", false));
    setNotice(get("notice", ""));
    void loadSeed();
  }, []);
  useEffect(() => {
    if (!ready) return;
    const poll = () => {
      if (document.hidden) return;
      const demand = new Set<string>();
      if (tab === 4) demand.add(sourceFor(board));
      if (tab === 1 || tab === 2) {
        demand.add("model");
        feeds.forEach((f) => demand.add(f));
      }
      if (tab === 0) demand.add("model");
      if (alerts || tab === 2) sources.forEach((s) => demand.add(s));
      void refresh([...demand]);
    };
    poll();
    const handle = setInterval(poll, 60000);
    window.addEventListener("focus", poll);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(handle);
      window.removeEventListener("focus", poll);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [board, tab, ready, alerts]);
  return {
    data,
    board,
    setBoard,
    toggle,
    watched,
    alerts,
    changeAlerts,
    busy,
    hist,
    notice,
    dismiss: () => {
      save("notice", "");
      setNotice("");
    },
    refreshBoard: () => refresh([sourceFor(board)], true),
    refreshLibrary: () => refresh(["model", ...feeds], true),
    failure,
    ready,
    repo,
  };
}
export type Ranks = ReturnType<typeof useRanks>;
