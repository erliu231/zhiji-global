const path=require('path'),fs=require('fs'),esbuild=require('esbuild');
const out=path.resolve(process.argv[2]);
fs.cpSync('public',out+'/public',{recursive:true});
fs.copyFileSync('desktop/index.html',out+'/public/index.html');
fs.writeFileSync(out+'/schema.sql',fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort().map(f=>fs.readFileSync('drizzle/'+f,'utf8')).join('\n'));
const common={bundle:true,nodePaths:require.resolve.paths('react'),minify:true};
const desktop={name:'desktop-view',setup(build){
 build.onLoad({filter:/app[\\/](page|community)\.tsx$/},({path:file})=>{
  let contents=fs.readFileSync(file,'utf8');
  if(file.endsWith('page.tsx')){
   const start=contents.indexOf('{account.expires ?');
   const end=contents.indexOf('</div>',start);
   if(start<0||end<0)throw Error('Check desktop help section');
   contents=contents.slice(0,start)+'<p>关注和收藏保存在当前浏览器。帖子和回复仅保存在这台电脑，不会同步到线上社区。</p><a href="https://zhiji-beta41.stirringdove256.chatgpt.site/#community" target="_blank" rel="noreferrer">打开线上内测站（需邀请）</a>'+contents.slice(end);
   contents='import {identity} from "../desktop/local"; import {setAccountStorage} from "./account";\n'+contents
    .replace('return <Access>{(account) => <Dashboard account={account} />}</Access>;','setAccountStorage(identity); return <Dashboard account={identity}/>;')
    .replace('{!account.admin && <LinkSeat account={account} />}','')
    .replace('内测身份与桌面使用','桌面版与线上社区')
    .replace('智迹社区 <small>4.1 内测','本机社区 <small>4.1 内测');
  }else{
   contents=contents.replace('分享亲身体验，友善交流。内容对内测成员可见，发帖使用系统昵称。','本机体验区 · 发帖、评分和回复只保存在此电脑，不会公开。')
    .replace('智迹社区 <small>内测','本机社区 <small>仅自己可见')
    .replace('"内测成员"','"本机用户"');
  }
  return {contents,loader:'tsx'};
 });
}};
esbuild.build({...common,plugins:[desktop],entryPoints:['desktop/client.jsx'],external:['/deepseek.webp'],jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},outfile:out+'/public/client.js'}).catch(()=>process.exitCode=1);
esbuild.buildSync({...common,entryPoints:['desktop/server.js'],platform:'node',alias:{'cloudflare:workers':'./desktop/database.js','@/lib/member':'./desktop/local.js'},outfile:out+'/server.cjs'});

