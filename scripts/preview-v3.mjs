// Windows local preview. Never deploys or accesses the production DB.
import {spawn,spawnSync} from "node:child_process"
import fs from "node:fs"
import {setTimeout as wait} from "node:timers/promises"
import {fileURLToPath} from "node:url"
process.chdir(fileURLToPath(new URL("../",import.meta.url)))
const root="http://127.0.0.1:8793/",url=root+"#ranks"
const quiet=process.argv.includes("--no-open")
async function online(){
 try{
  const r=await fetch(root+"api/ranks?source=snapshot",{redirect:"error",signal:AbortSignal.timeout(2200)})
  if(!r.ok)return false
  const data=await r.json()
  return !!(data.model?.rows?.length&&data.compute?.rows?.length)
 }catch{return false}
}
function open(){
 console.log("智迹全球版 3.0 本地预览",url)
 if(!quiet&&process.platform==="win32")spawnSync("rundll32.exe",["url.dll,FileProtocolHandler",url],{windowsHide:true})
}
if(await online()){open();process.exit(0)}
if(process.argv.includes("--check"))process.exit(1)
if(!fs.existsSync("dist/server/wrangler.json"))throw Error("请先构建 3.0 预览版")
const child=spawn(process.execPath,["--import","./scripts/sites-env.mjs","./node_modules/wrangler/bin/wrangler.js","dev","--config","dist/server/wrangler.json","--local","--persist-to",".wrangler/preview3","--ip","127.0.0.1","--inspector-port","0","--port","8793","--log-level","error"],{stdio:"inherit",windowsHide:true})
let sync,timer
child.on("exit",code=>{if(timer)clearInterval(timer);if(sync)sync.kill();process.exitCode=code||0})
for(let i=0;i<40;i++){
 if(child.exitCode!==null)break
 if(await online()){
  open()
  console.log("请保留这个窗口，按 Ctrl+C 停止预览。")
  function update(){
   if(sync||child.exitCode!==null)return
   sync=spawn(process.execPath,["scripts/preview-releases.mjs"],{stdio:"inherit",windowsHide:true})
   sync.on("exit",()=>{sync=undefined})
  }
  if(!quiet){update();timer=setInterval(update,3*3600000)}
  break
 }
 if(i===39){child.kill();throw Error("本地服务未启动。请检查端口 8793 是否空闲。")}
 await wait(500)
}
