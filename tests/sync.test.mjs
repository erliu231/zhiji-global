import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { isWatchId, oldStars } from "../lib/watch.ts";
import { sources, calendarDay } from "../lib/rank.ts";
import { sourceIds } from "../lib/catalog.ts";
import { acceptable, combineHistory, validDay } from "../lib/guard-data.ts";
import { claimWindow, sectionIndex, sections } from "../lib/coverage.ts";
import { checkpoint, savePositions } from "../lib/monitor.ts";
const seed=JSON.parse(readFileSync(new URL("../lib/rank-data.json",import.meta.url)));
const now=Math.max(...Object.values(seed).map(p=>p.at))+1000;
function database(){
  const db = new DatabaseSync(":memory:");
  const dir=new URL("../drizzle/",import.meta.url);
  for (const file of readdirSync(dir).filter(f=>f.endsWith(".sql")).sort()) db.exec(readFileSync(new URL(file,dir),"utf8"));
  db.prepareD1 = {prepare: sql=>({bind:(...args)=>({run:()=>db.prepare(sql).run(...args)})})};
  return db;
}
test("all scheduled checks are bounded fixed sources, including the last GitHub batch",()=>{
  const list=sections.flatMap(s=>s.ids);
  assert.deepEqual(list.sort(),[...sourceIds,...Object.keys(seed).map(k=>"v3-board:"+k)].sort());
  for(const input of ["","-1","4.0","00","../","https://example.org","0&refresh=1","9999"]) assert.equal(sectionIndex(input),-1);
  assert.equal(sectionIndex("0"),0);
  const db=database();
  const claim=db.prepare(claimWindow);
  assert.equal(claim.run("0",now).changes,1);
  assert.equal(claim.run("0",now+1799999).changes,0);
  assert.equal(claim.run("1",now).changes,1);
  assert.equal(claim.run("0",now+1800000).changes,1);
  db.close();
});
test("repeated problems retain last success, stale results cannot overwrite recovery",()=>{
  const db=database();
  const check=(offset,ok)=>checkpoint(db.prepareD1,"source",now+offset,ok).run();
  check(0,true); check(1,false); check(2,false); check(3,false);
  const inspect=()=>db.prepare("SELECT * FROM source_health").get();
  assert.equal(inspect().failures,3);
  assert.equal(inspect().succeeded,now);
  check(5,true);check(4,false);
  assert.equal(inspect().failures,0); assert.equal(inspect().succeeded,now+5);
  db.close();
});
test("valid snapshots including unscored directory items survive, broken tables are refused",()=>{
  for (const source of sources) {
    const packet=seed[source];
    assert.ok(acceptable(packet,packet,now),source);
    assert.equal(acceptable({...packet,rows:packet.rows.slice(0,1)},packet,now),false);
    assert.equal(acceptable({...packet,at:now+86400000},packet,now),false);
    assert.equal(acceptable({...packet,at:packet.at-1},packet,now),false);
  }
  assert.equal(validDay("2024-02-29",now),true);
  assert.equal(validDay("2024-02-30",now),false);
  assert.equal(validDay(calendarDay(now+86400000),now),false);
});
test("board history merges independent boards, retains one row per day and expires old snapshots",()=>{
  const db=database();
  for (const s of sources) for (const query of savePositions(db.prepareD1,s,seed[s])) query.run();
  for (const query of savePositions(db.prepareD1,"model",seed.model)) query.run();
  assert.equal(db.prepare("SELECT count(*) n FROM board_history").get().n,4);
  const day=calendarDay(now);
  assert.deepEqual(combineHistory({"2000-01-01":{},[day]:{a:{x:1}}},{[day]:{b:{y:3}}},now),{[day]:{a:{x:1},b:{y:3}}});
  db.close();
});
test("old stars are validated and do not undo pending deletions",()=>{
  const id=seed.model.rows[0].id,other=seed.feed0.rows[0].id;
  assert.ok(isWatchId(id) && isWatchId(other));
  assert.deepEqual(oldStars([null,"m:<x>",id,id,other],[{kind:"watch",key:other}]),[id]);
  assert.deepEqual(oldStars("",[]),[]);
  assert.ok(!isWatchId("a:"+"x".repeat(300)));
});
