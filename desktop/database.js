import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
const data=path.join(process.env.LOCALAPPDATA,'ZhijiBeta41Data');
fs.mkdirSync(data,{recursive:true});
const db=new DatabaseSync(path.join(data,"zhiji41.sqlite"));
db.exec("PRAGMA busy_timeout=5000");
if(!db.prepare("PRAGMA user_version").get().user_version){
 db.exec("BEGIN");
 db.exec(fs.readFileSync(path.join(__dirname,"schema.sql"),"utf8"));
 db.exec("PRAGMA user_version=1;COMMIT");
}
export const env={DB:{
 prepare(sql){
  const q=db.prepare(sql);let params=[];
  return {bind(...args){params=args;return this},async all(){return {results:q.all(...params)}},
   async first(){return q.get(...params)??null},execute(){return q.columns().length ? {results:q.all(...params)} : {meta:q.run(...params)}},async run(){return this.execute()}};
 },
 async batch(items){
  db.exec("BEGIN");try{const res=items.map(x=>x.execute());db.exec("COMMIT");return res}
  catch(e){db.exec("ROLLBACK");throw e}
 }
}};


