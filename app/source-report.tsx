"use client";
import { useState, useEffect } from "react";
import { accountHeaders } from "./account";
import type { Health } from "@/lib/monitor";
const time = (n: number) => n ? new Date(n + 28800000).toISOString().slice(5,16).replace("T"," ") : "尚无记录";

export function SourceReport({refreshing}:{refreshing:boolean}) {
  const [items,set] = useState<(Health & {name:string})[]>();
  useEffect(()=>{
    if (refreshing) return;
    let active = true;
    fetch("/api/health", { headers:accountHeaders(), signal:AbortSignal.timeout(6000), cache:"no-store" })
      .then(async r => {
        if (!r.ok) return;
        const data = await r.json();
        if (active && Array.isArray(data)) set(data);
      }).catch(()=>{});
    return () => { active = false; };
  },[refreshing]);
  if (!items?.length) return null;
  const alarms = items.filter(x=>x.failures>=3);
  return <details style={{margin:"12px 0",padding:"12px",background:"#f5f7fd",borderRadius:12}}>
    <summary style={{cursor:"pointer",fontWeight:600,color:alarms.length?"#9c440e":"#294589"}}>
      来源监测 · {items.length} 组{alarms.length ? " · "+alarms.length+" 组连续多次未取到完整数据" : ""}
    </summary>
    <p className="muted">连续 3 次没有取到完整数据时提醒，恢复后自动解除。时间为北京时间。</p>
    {items.map(row=><div key={row.id} style={{padding:"8px 0",borderTop:"1px solid #dde4f2",overflowWrap:"anywhere"}}>
      {row.name}
      <div style={{fontSize:13,color:row.failures>=3?"#9c440e":"#52628a"}}>
        最近检查 {time(row.attempted)} · 上次完整获取 {time(row.succeeded)}
        {row.failures ? " · 连续 "+row.failures+" 次未取全" : ""}
      </div>
    </div>)}
  </details>;
}
