"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Plus, UserPlus } from "lucide-react";
import { accountHeaders } from "./account";
import { Modal } from "./widgets";
import { inviteState, type Invite } from "@/lib/invites";
import { until } from "./beta";
type Result = { rows: Invite[]; id: string; code: string; error?: string };
async function request(input?: Record<string, unknown>) {
  const res = await fetch("/api/invites", {
    method: input ? "POST" : "GET",
    headers: { ...accountHeaders(), "Content-Type": "application/json" },
    body: input ? JSON.stringify(input) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const result = (await res.json()) as Result;
  if (!res.ok) throw Error(result.error || "暂时无法操作");
  return result;
}
function Panel() {
  const [rows, load] = useState<Invite[] | null>(null);
  const [label, name] = useState("同学内测");
  const [days, period] = useState("7"),
    [slots, limit] = useState("10");
  const [fresh, set] = useState<{ id: string; url: string } | null>(null);
  const [message, warn] = useState("");
  const [busy, wait] = useState(false);
  const [copied, mark] = useState<"link" | "steps" | null>(null);
  async function copy(mode: "link" | "steps") {
    if (!fresh) return;
    const url = new URL(fresh.url);
    const steps = [
      "邀请你体验智迹 4.1，无需注册或登录。",
      "第一步，点开下面的网址。也可以按 Ctrl+L，把网址粘贴到浏览器顶部地址栏，按回车。",
      url.origin + "/",
      "第二步，只复制下一行的邀请码，粘贴到智迹页面，点「免登录进入」。",
      url.hash.slice("#join=".length),
      "邀请码请勿转发或粘贴到搜索框。如看到 Cloudflare 拦截页，请把页面底部的 Ray ID 和访问时间发给邀请人。",
    ].join("\n");
    try {
      await navigator.clipboard.writeText(mode === "link" ? fresh.url : steps);
      mark(mode);
      warn("");
    } catch {
      warn("浏览器未允许自动复制，请选中邀请链接按 Ctrl+C 复制。");
    }
  }
  async function list() {
    try {
      load((await request()).rows);
    } catch {
      warn("暂时无法载入邀请记录，请重试");
    }
  }
  useEffect(() => {
    void list();
  }, []);
  async function change(id?: string) {
    if (busy) return;
    if (
      id &&
      !window.confirm(
        "撤销这批邀请后，已领取的成员也将失去访问权限。确认撤销？",
      )
    )
      return;
    if (
      !id &&
      fresh &&
      !copied &&
      !window.confirm("当前链接只显示一次，请先复制保存。继续生成新链接？")
    )
      return;
    wait(true);
    warn("");
    try {
      const result = await request(
        id
          ? { action: "revoke", id }
          : {
              action: "create",
              label,
              slots: Number(slots),
              days: Number(days),
            },
      );
      if (!id) {
        set({ id: result.id, url: location.origin + "/#join=" + result.code });
        mark(null);
      }
      if (id && id === fresh?.id) set(null);
      await list();
    } catch (e) {
      warn(e instanceof Error ? e.message : "请求失败，请重试");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="beta-manage">
      <p>
        每台浏览器领取一次。单独邀请朋友时，建议把名额设为
        1。到期或撤销后，这一批成员都会失去访问权限。
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void change();
        }}
      >
        <label>
          批次名称
          <input
            value={label}
            required
            maxLength={30}
            onChange={(e) => name(e.target.value)}
          />
        </label>
        <label>
          名额
          <input
            type="number"
            min={1}
            max={100}
            required
            value={slots}
            onChange={(e) => limit(e.target.value)}
          />
        </label>
        <label>
          有效天数
          <input
            type="number"
            min={1}
            max={30}
            required
            value={days}
            onChange={(e) => period(e.target.value)}
          />
        </label>
        <button className="c-primary" disabled={busy}>
          <Plus />
          生成链接
        </button>
      </form>
      {message && (
        <div role="alert" className="beta-warning">
          {message}
        </div>
      )}
      {fresh && !busy && (
        <div className="beta-out">
          <b>请立即复制，关闭窗口后无法再次查看原链接。</b>
          <input
            aria-label="新邀请链接"
            readOnly
            value={fresh.url}
            onFocus={(e) => e.target.select()}
          />
          <div className="beta-copy-options">
            <button className="c-text" onClick={() => copy("link")}>
              {copied === "link" ? <Check /> : <Copy />}
              {copied === "link" ? "已复制邀请链接" : "复制邀请链接"}
            </button>
            <button className="c-text" onClick={() => copy("steps")}>
              {copied === "steps" ? <Check /> : <Copy />}
              {copied === "steps" ? "已复制分步邀请" : "复制分步邀请"}
            </button>
          </div>
          <small>
            分步邀请会把网址和邀请码分开，附上电脑操作说明。请私发给受邀人。
          </small>
        </div>
      )}
      <h3>
        邀请记录{" "}
        <button
          className="c-text"
          onClick={() => {
            warn("");
            void list();
          }}
        >
          刷新
        </button>
      </h3>
      {rows === null
        ? "正在加载…"
        : !rows.length
          ? "还没有发出邀请"
          : rows.map((i) => (
              <div className="beta-record" key={i.id}>
                <div>
                  <b>{i.label}</b>
                  <span>{inviteState(i)}</span>
                  <small>
                    已领 {i.used} / {i.slots} · 北京时间 {until(i.expires)} 到期
                  </small>
                </div>
                {!i.revoked && i.expires > Date.now() && (
                  <button disabled={busy} onClick={() => change(i.id)}>
                    撤销
                  </button>
                )}
              </div>
            ))}
    </div>
  );
}
export function Invitation() {
  const [visible, show] = useState(false);
  return (
    <>
      <button onClick={() => show(true)}>
        <UserPlus />
        邀请管理
      </button>
      {visible && (
        <Modal title="邀请管理" close={() => show(false)}>
          <Panel />
        </Modal>
      )}
    </>
  );
}
