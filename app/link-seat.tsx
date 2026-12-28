"use client";
import { useState } from "react";
import { accountHeaders, type Account } from "./account";

export function LinkSeat({ account }: { account: Account }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (account.linked) return <p className="muted">已绑定账号。换电脑后，用同一 ChatGPT 账号登录即可找回昵称、关注、星标和收藏。有效期与邀请一致。</p>;
  async function link() {
    if (!window.confirm("将此内测身份绑定到当前登录的 ChatGPT 账号？请确认是自己的账号。绑定后无法自行更换。")) return;
    setBusy(true);
    try {
      const r = await fetch("/api/link-seat", {
        method:"POST", headers:{...accountHeaders(),"Content-Type":"application/json"},
        body:"{}", signal:AbortSignal.timeout(10000),
      });
      const data = await r.json() as {ok?:boolean; error?:string};
      if (r.ok && data.ok) location.reload();
      else setMessage(data.error || "请稍后重试。");
    } catch { setMessage("请刷新页面确认绑定状态。"); }
    finally { setBusy(false); }
  }
  return <div>
    <p className="muted">想换电脑继续看？可以选择绑定自己的 ChatGPT 账号，保留昵称、关注、星标和收藏。免登录也能在这台电脑继续使用。</p>
    {account.signedIn
      ? <button className="installLink" disabled={busy} onClick={link}>绑定当前账号</button>
      : <a className="installLink" href="/signin-with-chatgpt?return_to=%2F" target="_top">登录后回到设置，确认绑定</a>}
    {message && <p role="status">{message}</p>}
  </div>;
}
