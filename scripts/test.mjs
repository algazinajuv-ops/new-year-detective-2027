import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import {makeDB} from "./local-db.mjs";
const DB=makeDB();let count=0;
async function api(path,body,expected=200){
 const req=new Request("https://test.example/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const r=await worker.fetch(req,{DB});const o=await r.json();assert.equal(r.status,expected,"API "+path+" expected "+expected);count++;return o;
}
const configs=["analyst","signs","letters","mechanics","tracker"];
const answers=[["costume","21:20"],["sofia"],["72846"],["safe","chest"],["moon","snow","key","star"]];
for(const mode of [4,5]){
 const host=await api("create",{mode,role:"analyst"}),seats=[host];
 assert.equal(host.code.length,8);assert.ok(host.token.length>=32);
 await api("start",host,409);
 for(const role of configs.slice(1,mode))seats.push(await api("join",{code:host.code,role}));
 await api("join",{code:host.code,role:"analyst"},409);
 if(mode===4){await api("join",{code:host.code,role:"tracker"},400);const s=await api("mode",{...host,mode:5});assert.equal(s.mode,5);const back=await api("mode",{...host,mode:4});assert.equal(back.mode,4)}
 const start=await api("start",host);assert.equal(start.stage,1);assert.equal(start.allJoined,true);
 for(let i=1;i<=5;i++){
  const states=await Promise.all(seats.map(p=>api("state",p)));
  assert.ok(states.every(s=>s.stage===i&&!s.complete&&!s.ending));
  const designated=states.find(s=>s.role.id===s.current.inputRole);
  assert.ok(designated.current.fields.length>0);
  assert.ok(states.filter(s=>s.role.id!==s.current.inputRole).every(s=>s.current.fields.length===0));
  assert.ok(states.every(s=>s.current.clues.length>0&&!JSON.stringify(s).includes('"correct"')));
  assert.equal(new Set(states.map(s=>JSON.stringify(s.current.clues))).size,mode);
  const idx=states.indexOf(designated);
  await api("answer",{...seats[idx],stage:i,answers:answers[i-1]},409);
  const wrong=(idx+1)%mode;
  await api("answer",{...seats[wrong],stage:i,answers:answers[i-1]},403);
  const hinted=await api("hint",{...host,stage:i});assert.equal(hinted.current.hints.length,1);
  const sharedHint=await api("state",seats[wrong]);assert.equal(sharedHint.hintCount,1);
  for(const p of seats)await api("ready",{...p,stage:i,ready:true});
  await api("answer",{...seats[idx],stage:i,answers:answers[i-1].map(()=>"wrong")},422);
  const safe=await api("state",host);assert.equal(safe.stage,i);assert.equal(safe.attempts,1);
  const next=await api("answer",{...seats[idx],stage:i,answers:answers[i-1]});assert.equal(next.stage,i+1);
 }
 const done=await Promise.all(seats.map(p=>api("state",p)));
 assert.ok(done.every(s=>s.complete&&s.ending&&s.notebook.length===5));
}
await api("state",{code:"AAAAAAAA",token:"f".repeat(32)},401);
const html=await worker.fetch(new Request("https://test.example/"),{DB});assert.equal(html.status,200);const str=await html.text();assert.ok(str.includes("Северная роза")&&str.includes("localQR")&&!str.includes("Дело закрыто. Звезда возвращена."));
console.log("PASS: "+count+" API assertions in 4- and 5-player rooms; per-player clues, rotated input, shared readiness and hints, wrong/correct submissions, finale, access isolation and landing source checked.");
