// Optional Windows preview cache. Only writes public GitHub releases to the local preview DB.
import fs from "node:fs"
import {execFile,spawnSync} from "node:child_process"
import {promisify} from "node:util"
import {repositories,releases} from "../lib/scores.ts"
const jobs=repositories.slice()
const records=new Map()
async function pull(){
 for(let p;(p=jobs.shift());){
  try{
   const {stdout}=await promisify(execFile)(process.platform==="win32"?"curl.exe":"curl",["--silent","--show-error","--fail","--location","--proto","=https","--proto-redir","=https","--retry","1","--max-time","15","--max-filesize","6000000",p.url+".atom"],{maxBuffer:6200000,windowsHide:true})
   records.set(p.id,releases(p,stdout))
  }catch{console.log("Unavailable",p.name)}
 }
}
await Promise.all(Array.from({length:4},pull))
const statements=[]
for(let i=0;i<repositories.length;i+=5){
 const items=repositories.slice(i,i+5)
 if(!items.every(p=>records.has(p.id)))continue
 const now=Date.now(),rows=items.flatMap(p=>records.get(p.id))
 const json=JSON.stringify({checked:now,at:now,rows,missing:[]}).replaceAll("'","''")
 statements.push("INSERT INTO source_cache(id,checked,payload) VALUES ('v3-board:feed"+i/5+"',"+now+",'"+json+"') ON CONFLICT(id) DO UPDATE SET checked=excluded.checked,payload=excluded.payload WHERE excluded.checked>source_cache.checked;")
}
console.log(records.size,"public release feeds",statements.length,"local batches")
if(statements.length){
 fs.mkdirSync("work",{recursive:true})
 const tmp="work/releases-"+process.pid+".sql"
 try{
  fs.writeFileSync(tmp,statements.join("\n"),{flag:"wx"})
  const r=spawnSync(process.execPath,["--import","./scripts/sites-env.mjs","./node_modules/wrangler/bin/wrangler.js","d1","execute","DB","--config","dist/server/wrangler.json","--local","--persist-to",".wrangler/preview3","--file",tmp],{encoding:"utf8",windowsHide:true})
  if(r.status!==0)throw Error(r.stderr)
 }finally{fs.rmSync(tmp,{force:true})}
}
