import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import worker from '../dist/server/index.js';
import {makeDB} from './local-db.mjs';
const DB=makeDB();let count=0;
const data=runInNewContext(['game.js','train.js','manor.js','adult.js'].map(x=>readFileSync(new URL('../worker/'+x,import.meta.url),'utf8')).join('\n')+'\n;({theater:{stages:STAGES},train:TRAIN_CASE,manor:MANOR_CASE,adult:ADULT_CASE})');
async function api(path,body,expected=200){const r=await worker.fetch(new Request('https://test.example/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),{DB});const o=await r.json();assert.equal(r.status,expected,`${path} ${o.error||''}`);count++;return o;}
const cfg=await (await worker.fetch(new Request('https://test.example/api/config'),{DB})).json();assert.deepEqual(cfg.cases.map(c=>c.id),['theater','train','manor','adult']);assert.equal(cfg.avatars.length,22);assert.equal(cfg.roles.length,15);assert.ok(!JSON.stringify(cfg).includes('"correct"'));assert.ok(!JSON.stringify(cfg).includes('"ending"'));
for(const c of cfg.cases)for(let n=2;n<=15;n++){
 const seat=cfg.roles.slice(0,n);assert.deepEqual(new Set(seat.map(s=>s.difficulty)),new Set(n===2?['medium','hard']:['medium','hard','easy']));
 const host=await api('create',{party:true,mode:n,caseId:c.id,adultConsent:true,role:seat[n-1].id,name:'Хозяин',avatar:cfg.avatars[0]});const members={[host.role]:host};
 const info=await api('room-info',{code:host.code});assert.equal(info.roleSelection,true);assert.equal(info.caseInfo.id,c.id);assert.equal(info.roles.filter(r=>r.joined).length,1);assert.equal(info.roles.find(r=>r.joined).id,host.role);
 await api('join',{code:host.code,role:host.role,adultConsent:true,name:'Чужой',avatar:cfg.avatars[1]},409);
 await api('join',{code:host.code,role:'seat99',adultConsent:true,name:'Чужой',avatar:cfg.avatars[1]},400);
 for(const r of seat.filter(x=>x.id!==host.role)){const p=await api('join',{code:host.code,role:r.id,adultConsent:true,name:'Игрок '+r.badge,avatar:cfg.avatars[Number(r.badge)%cfg.avatars.length]});members[p.role]=p;}
 await api('close',members[seat[0].id],403);const start=await api('start',host);assert.equal(start.caseInfo.id,c.id);assert.equal(start.stage,1);assert.equal(start.allJoined,true);
 for(let st=1;st<=5;st++){
  const states=await Promise.all(seat.map(r=>api('state',members[r.id])));let solver=states.find(s=>s.role.id===s.current.inputRole);
  assert.ok(states.every(s=>s.stage===st));assert.ok(states.every(s=>s.role.difficulty&&s.current.clues.length>0&&s.current.image));assert.ok(states.every(s=>!JSON.stringify(s).includes('"correct"')));assert.equal(solver.role.difficulty,st===3||st===5?'hard':'medium');assert.ok(states.filter(s=>s!==solver).every(s=>s.current.fields.length===0));
  const stamps=states.map(s=>s.current.clues.find(x=>x.type==='seal').digit).join('');const expected=data[c.id].stages[st-1].correct;
  for(const p of Object.values(members))await api('ready',{...p,stage:st,ready:true});
  await api('answer',{...members[solver.role.id],stage:st,answers:expected,seals:'x'.repeat(n)},422);
  const next=await api('answer',{...members[solver.role.id],stage:st,answers:expected,seals:stamps});assert.equal(next.stage,st+1);
 }
 assert.equal((await api('state',host)).complete,true);await api('close',host);await api('room-info',{code:host.code},404);await api('state',host,401);
}
// Unauthorized requests without room secret do not enumerate active rooms.
await api('room-info',{code:'ZZZZZZZZ'},404);await api('state',{code:'ZZZZZZZZ',token:'0'.repeat(32)},401);
console.log(`PASS ${count} checks: all 4 independent stories with 2–15 players, selectable roles, difficulty-specific input, privacy, completion and intentional room closure.`);
