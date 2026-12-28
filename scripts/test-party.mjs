import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {makeDB} from './local-db.mjs';
const DB=makeDB();let count=0;
async function api(path,body,expected=200){const r=await worker.fetch(new Request('https://test.example/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),{DB});const o=await r.json();assert.equal(r.status,expected,`${path} ${o.error||''}`);count++;return o;}
const answers=[["costume","21:20"],["sofia"],["72846"],["safe","chest"],["moon","snow","key","star"]];
const conf=await worker.fetch(new Request('https://test.example/api/config'),{DB});const {avatars}=await conf.json();assert.equal(avatars.length,22);assert.equal(new Set(avatars).size,22);
for(const avatar of avatars){const r=await worker.fetch(new Request('https://test.example/assets/portrait-'+avatar+'.jpg'),{DB});assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');count++}
for(const invalid of [0,1,16,2.1])await api('create',{party:true,mode:invalid,name:'Тест',avatar:avatars[0]},400);
await api('create',{party:true,mode:2,name:'<script>',avatar:avatars[0]},400);
await api('create',{party:true,mode:2,name:'Тест',avatar:'../x'},400);
for(let n=2;n<=15;n++){
 const host=await api('create',{party:true,mode:n,name:'Сыщик 01',avatar:avatars[0]}),seats=[host];
 const info=await api('room-info',{code:host.code});assert.equal(info.mode,n);assert.equal(info.party,true);
 await api('start',host,409);await api('join',{code:host.code,name:'сыщик 01',avatar:avatars[0]},409);
 for(let k=1;k<n;k++)seats.push(await api('join',{code:host.code,name:'Сыщик '+String(k+1).padStart(2,'0'),avatar:avatars[k%avatars.length]}));
 assert.equal(new Set(seats.map(p=>p.role)).size,n);await api('join',{code:host.code,name:'Лишний',avatar:avatars[0]},409);
 const start=await api('start',host);assert.equal(start.stage,1);assert.equal(start.mode,n);assert.equal(start.allJoined,true);assert.equal(start.role.name,'Сыщик 01');assert.equal(start.role.avatar,avatars[0]);
 for(let i=1;i<=5;i++){
  const states=await Promise.all(seats.map(p=>api('state',p)));const designated=states.find(s=>s.role.id===s.current.inputRole),idx=states.indexOf(designated);
  assert.ok(designated.current.fields.length>0);assert.equal(designated.current.sealCount,n);assert.ok(states.filter(s=>s!==designated).every(s=>s.current.fields.length===0&&s.current.sealCount===0));
  assert.ok(states.every(s=>s.current.clues.length>0&&!JSON.stringify(s).includes('"correct"')));const seals=states.map(s=>s.current.clues.find(c=>c.type==='seal'));assert.equal(new Set(seals.map(c=>c.serial)).size,n);const sealCode=seals.map(c=>c.digit).join('');assert.equal(sealCode.length,n);
  await api('answer',{...seats[idx],stage:i,answers:answers[i-1],seals:sealCode},409);await api('answer',{...seats[(idx+1)%n],stage:i,answers:answers[i-1],seals:sealCode},403);
  for(const seat of seats)await api('ready',{...seat,stage:i,ready:true});
  await api('answer',{...seats[idx],stage:i,answers:answers[i-1],seals:'x'.repeat(n)},422);
  const next=await api('answer',{...seats[idx],stage:i,answers:answers[i-1],seals:sealCode});assert.equal(next.stage,i+1);
 }
 assert.equal((await api('state',host)).complete,true);
}
const host=await api('create',{party:true,mode:5,name:'Хозяин',avatar:avatars[0]});const p=await api('join',{code:host.code,name:'Второй',avatar:avatars[1]});const p3=await api('join',{code:host.code,name:'Третий',avatar:avatars[2]});await api('mode',{...host,mode:2},409);await api('leave',p3);const reduced=await api('mode',{...host,mode:2});assert.equal(reduced.mode,2);assert.equal(reduced.allJoined,true);await api('state',p3,401);await api('start',host);assert.equal((await api('state',p)).stage,1);
console.log(`PASS: ${count} checks in all 2–15 player party modes, avatars, nicknames, access, capacity, required seals, every round and finale, rejoin and resize.`);
