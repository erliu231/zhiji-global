const path=require('path'),fs=require('fs'),esbuild=require('esbuild');
const out=path.resolve(process.argv[2]);
fs.cpSync('public',out+'/public',{recursive:true});
fs.copyFileSync('desktop/index.html',out+'/public/index.html');
fs.writeFileSync(out+'/schema.sql',fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort().map(f=>fs.readFileSync('drizzle/'+f,'utf8')).join('\n'));
const common={bundle:true,nodePaths:require.resolve.paths('react'),minify:true};
esbuild.buildSync({...common,entryPoints:['desktop/client.jsx'],external:['/deepseek.webp'],jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},outfile:out+'/public/client.js'});
esbuild.buildSync({...common,entryPoints:['desktop/server.js'],platform:'node',alias:{'cloudflare:workers':'./desktop/database.js'},outfile:out+'/server.cjs'});

