import {GET as health} from '../app/api/health/route';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {readFeed} from '../lib/readFeed';
import {readRanking} from '../lib/readRanking';
import {GET as digest} from '../app/api/digest/route';
const root=path.join(__dirname,'public');
const port=37653,host='127.0.0.1:'+port,origin='http://'+host;
const types={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',webmanifest:'application/manifest+json',png:'image/png',webp:'image/webp',jpg:'image/jpeg'};
let last=Date.now();
const api=new Map([['/api/feed',readFeed],['/api/ranks',readRanking],['/api/digest',digest],['/api/marks',()=>Response.json({local:true})],['/api/health',health]]);
const app=http.createServer(async(req,res)=>{
 try{
  if(req.headers.host!==host||req.method!=='GET'||(req.headers.origin&&req.headers.origin!==origin)||req.headers['sec-fetch-site']==='cross-site'){res.writeHead(403);return res.end()}
  const u=new URL(req.url,origin);
  if(u.origin!==origin){res.writeHead(400);return res.end()}
  last=Date.now();
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(u.pathname==='/alive')return res.end('ZhijiGlobal3');
  const route=api.get(u.pathname);
  if(route){
   const result=await route(new Request(u));
   res.writeHead(result.status,{'Content-Type':'application/json; charset=utf-8'});
   return res.end(Buffer.from(await result.arrayBuffer()));
  }
  const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',types[path.extname(file).slice(1)]||'application/octet-stream');
  res.end(fs.readFileSync(file));
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
app.listen(port,'127.0.0.1',()=>console.log('READY'));
setInterval(()=>{if(Date.now()-last>300000)process.exit(0)},30000);
setInterval(()=>{if(fs.existsSync(path.join(__dirname,'closing.flag')))process.exit(0)},500);
