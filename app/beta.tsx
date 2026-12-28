"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  ChartNoAxesColumn,
  LoaderCircle,
  MessagesSquare,
  Newspaper,
  RefreshCw,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import {
  accountHeaders,
  browserPass,
  fetchAccount,
  guest,
  passKey,
  setAccountStorage,
  type Account,
} from "./account";
import { newCode, validCode } from "@/lib/invites";

export const until = (n: number) =>
  new Date(n + 28800000).toISOString().slice(0, 16).replace("T", " ");
function parseInvite(input: string) {
  const value = input.trim();
  if (validCode(value)) return value;
  try {
    const url = new URL(value, location.origin);
    const code = url.hash.slice(6);
    return url.origin === location.origin &&
      url.hash.startsWith("#join=") &&
      validCode(code)
      ? code
      : "";
  } catch {
    return "";
  }
}
function Globe() {
  return (
    <svg
      className="beta-globe"
      aria-hidden="true"
      viewBox="0 0 480 410"
      fill="none"
    >
      <defs>
        <radialGradient id="glass" cx=".32" cy=".22" r=".78">
          <stop stopColor="#d3eeff" />
          <stop offset=".34" stopColor="#75bbff" />
          <stop offset=".72" stopColor="#427df9" />
          <stop offset="1" stopColor="#274cd7" />
        </radialGradient>
        <linearGradient id="sweep" x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="white" stopOpacity=".25" />
          <stop offset=".54" stopColor="white" />
          <stop offset="1" stopColor="#c1dfff" />
        </linearGradient>
        <filter id="blur">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <clipPath id="ball">
          <circle cx="240" cy="202" r="125" />
        </clipPath>
      </defs>
      <ellipse
        cx="240"
        cy="365"
        rx="103"
        ry="10"
        fill="#0837af"
        opacity=".35"
        filter="url(#blur)"
      />
      <g transform="rotate(-23 240 202)">
        {[0, 1, 2].map((n) => (
          <ellipse
            key={n}
            cx="240"
            cy="202"
            rx={189 + 19 * n}
            ry={50 + 19 * n}
            stroke="#fff"
            strokeOpacity={n === 1 ? 0.7 : 0.34}
            strokeDasharray={n === 2 ? "4 8" : ""}
          />
        ))}
      </g>
      <circle
        cx="240"
        cy="202"
        r="125"
        fill="url(#glass)"
        stroke="#c0e6ff"
        strokeWidth="2"
      />
      <g
        clipPath="url(#ball)"
        transform="rotate(16 240 202)"
        stroke="#fff"
        opacity=".35"
        strokeWidth="1"
      >
        {[31, 61, 85, 105, 119].map((r) => (
          <ellipse key={r} cx="240" cy="202" rx={r} ry="125" />
        ))}
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
          <ellipse
            key={i}
            cx="240"
            cy={204 + i * 34}
            rx={Math.sqrt(125 * 125 - (34 * i) ** 2)}
            ry={17 - Math.abs(i) * 2}
          />
        ))}
      </g>
      <path
        d="M123 211h48l23-35 26 64 34-99 32 84 15-27h55"
        stroke="#1441d3"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity=".32"
        filter="url(#blur)"
      />
      <path
        d="M123 211h48l23-35 26 64 34-99 32 84 15-27h55"
        stroke="white"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g transform="rotate(-23 240 202)">
        <path
          d="M32 202a208 69 0 0 0 416 0"
          stroke="url(#sweep)"
          strokeWidth="3"
        />
        <circle cx="310" cy="267" r="6" fill="white" />
        <circle cx="80" cy="146" r="5" fill="#a9efff" />
      </g>
      <path
        d="M365 35q1 18 18 19q-17 1-18 19q-1-18-18-19q17-1 18-19M105 281q1 11 11 12q-10 1-11 12q-1-11-11-12q10-1 11-12"
        fill="white"
      />
      <circle cx="133" cy="78" r="3.5" fill="#fff" />
      <circle cx="390" cy="279" r="3" fill="#c0e7ff" />
    </svg>
  );
}
function Gate({
  code,
  signedIn,
  network,
  onRetry,
}: {
  code: string;
  signedIn: boolean;
  network: boolean;
  onRetry: () => void;
}) {
  const [value, set] = useState("");
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [paste, show] = useState(false);
  const hasInvite = !!code && !paste;
  async function enter() {
    const ticket = hasInvite ? code : parseInvite(value);
    if (!ticket) {
      warn("请粘贴完整的邀请码或智迹邀请链接，检查是否多复制了文字。");
      return;
    }
    wait(true);
    warn("");
    try {
      // The random browser pass is saved before exchanging it, so a lost
      // response can be retried without consuming a second seat.
      let pass = browserPass();
      if (!validCode(pass)) pass = newCode();
      try {
        localStorage.setItem(passKey, pass);
      } catch {
        warn("请允许此网站保存浏览器数据后再试");
        return;
      }
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Zhiji-Pass": pass },
        body: JSON.stringify({ code: ticket }),
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      const result = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !result.ok) {
        warn(result.error || "暂时无法领取，请稍后再试");
        return;
      }
      onRetry();
    } catch {
      warn("暂时无法连接，请检查网络并重试");
    } finally {
      wait(false);
    }
  }
  return (
    <main className="beta-outer">
      <section className="beta-box">
        <div className="beta-sky">
          <div className="beta-brand">
            <img src="/favicon.svg" alt="" />
            智迹 <span>全球版 4.1</span>
          </div>
          <Globe />
          <div className="beta-caption">
            <b>追踪全球智能体更新</b>
            <p>每天一份中文早报，和同伴一起发现新用法。</p>
          </div>
        </div>
        <div className="beta-panel">
          <div className="beta-tag">
            <Ticket />
            邀请内测
          </div>
          <h1>
            {network
              ? "暂时无法连接"
              : hasInvite
                ? "你收到一份内测邀请"
                : "加入智迹内测"}
          </h1>
          <p>
            {network
              ? "请检查网络后重新验证内测身份。"
              : hasInvite
                ? "无需注册或登录。领取名额后，智迹会为这台浏览器分配一个社区昵称。"
                : "把朋友发给你的邀请码或完整邀请链接粘贴到下方，无需 ChatGPT 账号。请勿把邀请码粘贴到搜索引擎。"}
          </p>
          {hasInvite && !network && (
            <div className="beta-features">
              <span>
                <Newspaper />
                中文早报
              </span>
              <span>
                <ChartNoAxesColumn />
                全球榜单
              </span>
              <span>
                <MessagesSquare />
                社区讨论
              </span>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) {
                if (network) onRetry();
                else void enter();
              }
            }}
          >
            {!hasInvite && !network && (
              <input
                type="text"
                aria-label="邀请码或内测邀请链接"
                placeholder="粘贴邀请码或完整邀请链接"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={value}
                onChange={(e) => {
                  set(e.target.value);
                  warn("");
                }}
              />
            )}
            {error && (
              <div className="beta-warning" role="alert">
                {error}
              </div>
            )}
            <button
              className="beta-join"
              disabled={busy || (!network && !hasInvite && !value.trim())}
            >
              {busy ? (
                <>
                  <LoaderCircle />
                  正在验证邀请…
                </>
              ) : network ? (
                <>
                  <RefreshCw />
                  重新连接
                </>
              ) : (
                <>
                  <BadgeCheck />
                  免登录进入
                </>
              )}
            </button>
          </form>
          {hasInvite && error && (
            <button
              className="beta-switch"
              onClick={() => {
                show(true);
                warn("");
              }}
            >
              使用其他邀请链接
            </button>
          )}
          <p className="beta-note">
            <ShieldCheck />
            免登录时请使用原浏览器。已绑定账号的成员可以登录找回内测身份。
          </p>
          <div className="beta-admin">
            {signedIn ? "当前账号没有有效内测身份。" : "已绑定账号或管理站点？"}{" "}
            <a
              href={
                signedIn
                  ? "/signout-with-chatgpt?return_to=%2F"
                  : "/signin-with-chatgpt?return_to=%2F"
              }
              target="_top"
            >
              {signedIn ? "切换账号" : "成员或管理员登录"}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
export function Access({
  children,
}: {
  children: (account: Account) => ReactNode;
}) {
  const [member, set] = useState<Account | null>(null);
  const [code, ticket] = useState("");
  const [network, failed] = useState(false);
  const [version, refresh] = useState(0);
  useEffect(() => {
    let alive = true,
      running = false;
    let last: Account | null = null;
    const capture = () => {
      if (!location.hash.startsWith("#join=")) return;
      const raw = parseInvite(location.href);
      history.replaceState(null, "", location.pathname);
      if (raw) ticket(raw);
    };
    capture();
    async function check() {
      if (running) return;
      running = true;
      const next = await fetchAccount().catch(() => null);
      running = false;
      if (!alive) return;
      if (!next && last?.key && (!last.expires || last.expires > Date.now()))
        return;
      if (next?.key) {
        ticket("");
      }
      if (last && next && last.key !== next.key) {
        location.reload();
        return;
      }
      last = next || guest;
      setAccountStorage(last);
      set(last);
      failed(!next);
      if (next && !next.key && browserPass()) {
        // Retain a pending, not yet redeemed pass when the first response was lost.
        try {
          if (localStorage.getItem("zhiji41:used") === browserPass()) {
            localStorage.removeItem(passKey);
            localStorage.removeItem("zhiji41:used");
          }
        } catch {}
      }
      if (next?.key && !next.admin)
        try {
          localStorage.setItem("zhiji41:used", browserPass());
        } catch {}
    }
    function visible() {
      if (!document.hidden) void check();
    }
    function changed(event: StorageEvent) {
      if (event.key === passKey || event.key === null) void check();
    }
    void check();
    const timer = setInterval(visible, 45000);
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    window.addEventListener("pageshow", visible);
    window.addEventListener("hashchange", capture);
    window.addEventListener("storage", changed);
    document.addEventListener("visibilitychange", visible);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
      window.removeEventListener("pageshow", visible);
      window.removeEventListener("storage", changed);
      window.removeEventListener("hashchange", capture);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [version]);
  if (!member)
    return (
      <div className="c-loading" role="status">
        <img src="/favicon.svg" alt="" />
        智迹全球版 4.1
      </div>
    );
  if (!member.key)
    return (
      <Gate
        code={code}
        signedIn={!!member.signedIn}
        network={network}
        onRetry={() => {
          set(null);
          refresh((n) => n + 1);
        }}
      />
    );
  return <>{children(member)}</>;
}
