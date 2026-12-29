import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';import worker from '../dist/server/index.js';import {makeDB} from './local-db.mjs';
const DB=makeDB();let count=0,solved=0,locks=0;const api=async(path,body,expected=200)=>{const r=await worker.fetch(new Request('https://test.example/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),{DB});const o=await r.json();assert.equal(r.status,expected,`${path}: ${o.error||''}`);count++;return o};
const code=runInNewContext(['long-content-a.js','long-content-b.js','long-puzzles.js'].map(x=>readFileSync(new URL('../worker/'+x,import.meta.url),'utf8')).join('\n')+'\n;({chapters:[...LONG_A,...LONG_B],puzzle:longPuzzle})');assert.equal(code.chapters.length,8);for(const c of code.chapters){assert.equal(c.puzzles.length,5);assert.equal(new Set(c.puzzles.map(p=>p.kind)).size,5,'chapter has duplicate mechanic')}
const cfg=await(await worker.fetch(new Request('https://test.example/api/config'),{DB})).json();assert.equal(cfg.cases.find(x=>x.id==='theater').personalSteps,40);assert.equal(cfg.cases.find(x=>x.id==='theater').rounds,8);assert.ok(!JSON.stringify(cfg).includes('"answer"'));
for(let n=2;n<=15;n++){
 const seat=cfg.roles.slice(0,n),host=await api('create',{party:true,mode:n,caseId:'theater',storyVersion:2,role:seat[0].id,name:'Хозяин',avatar:cfg.avatars[0]});const members={[host.role]:host};const info=await api('room-info', {code:host.code});assert.equal(info.caseInfo.rounds,8);assert.equal(info.caseInfo.personalSteps,40);
 for(const role of seat.slice(1)){const p=await api('join',{code:host.code,role:role.id,name:'Игрок '+role.badge,avatar:cfg.avatars[1]});members[p.role]=p;}
 const start=await api('start',host);assert.equal(start.long,true);assert.equal(start.stageCount,8);const room=DB.prepare('SELECT * FROM rooms WHERE code=?').bind(host.code).first();
 for(let st=1;st<=8;st++){
   let states=await Promise.all(seat.map(r=>api('state',members[r.id])));assert.ok(states.every(s=>s.long&&s.stage===st));assert.ok(states.every(s=>s.personal.completed===(st-1)*5&&s.personal.partner?.clue));assert.equal(new Set(states.map(s=>s.personal.puzzle.kind)).size,Math.min(n,5));
   await api('ready',{...host,stage:st,ready:true},409);await api('answer',{...members[states[0].current.inputRole],stage:st,answers:[],seals:'0'.repeat(n)},409);
   for(let i=0;i<5;i++){
     assert.equal(new Set(states.map(s=>s.personal.puzzle.kind)).size,Math.min(n,5));
     for(let j=0;j<n;j++){
       const s=states[j],role=seat[j],p=s.personal.puzzle;assert.equal(p.index,(st-1)*5+i+1);assert.equal(p.step,i+1);assert.ok(['easy','medium','hard'].includes(p.difficulty));assert.ok(!Object.hasOwn(p,'answer')&&!Object.hasOwn(p,'partnerClue'));assert.equal(p.hints.length,0);assert.equal(p.needsPartner,i===4);
       const generated=code.puzzle(code.chapters[st-1].puzzles[(i+j)%5],room,j,p.difficulty,st-1,i);
       assert.deepEqual(p.clue,JSON.parse(JSON.stringify(generated.clue)));assert.deepEqual(p.options,JSON.parse(JSON.stringify(generated.options)));
       if(i===4){const previous=(j+n-1)%n;assert.equal(states[previous].personal.partner.forRole,role.id);assert.deepEqual(states[previous].personal.partner.clue,JSON.parse(JSON.stringify(generated.partnerClue)));}
       if(i===0&&j===0){await api('personal-answer',{...members[role.id],stage:st,index:p.index,answers:generated.answer.map(()=>'*')},422);let hinted=await api('personal-hint',{...members[role.id],stage:st,index:p.index});assert.equal(hinted.personal.puzzle.hints.length,1);}
       const answer=await api('personal-answer',{...members[role.id],stage:st,index:p.index,answers:[...generated.answer]});solved++;assert.equal(answer.personal.completed,p.index);if(i===4)assert.ok(answer.personal.earned);else assert.equal(answer.personal.puzzle.index,p.index+1);if(i===0&&j===0)await api('personal-answer',{...members[role.id],stage:st,index:p.index,answers:[...generated.answer]},409);
     }
     states=await Promise.all(seat.map(r=>api('state',members[r.id])));
   }
   assert.ok(states.every(s=>s.personal.earned&&s.personal.chapterCompleted===5));const who=states.find(s=>s.role.id===s.current.inputRole);assert.ok(who);assert.ok(states.every(s=>s.personal.teamSerials.length===n));const serialMap=Object.fromEntries(states.map(s=>[s.personal.earned.serial,s.personal.earned.digit]));const composite=who.personal.teamSerials.map(k=>serialMap[k]).join('');assert.equal(composite.length,n);
   for(let readyCount=0;readyCount<states.length;readyCount++){const s=states[readyCount],fresh=await api('ready',{...members[s.role.id],stage:st,ready:true});assert.equal(fresh.people.filter(p=>p.ready).length,readyCount+1);assert.equal(fresh.personal.peopleProgress.filter(p=>p.ready).length,readyCount+1);assert.equal(fresh.allReady,readyCount+1===n);}
   const nonSolver=states.find(s=>s.role.id!==who.role.id);await api('answer',{...members[nonSolver.role.id],stage:st,seals:composite},403);await api('answer',{...members[who.role.id],stage:st,seals:composite.slice(0,-1)+'x'},422);const answer=await api('answer',{...members[who.role.id],stage:st,seals:composite});locks++;assert.equal(answer.stage,st+1);if(st===8){assert.equal(answer.complete,true);assert.ok(answer.ending);}
 }
 assert.equal((await api('state',host)).complete,true);await api('close',host);await api('state',host,401);console.log('PASS',n,'participants: ',n*40,'personal riddles + 8 team locks');
}
const old=await api('create',{party:true,mode:4,caseId:'theater',role:'seat01',name:'Старый',avatar:cfg.avatars[0]});const legacy=await api('state',old);assert.equal(legacy.stageCount,5);assert.equal(legacy.long,undefined);await api('close',old);
console.log(`PASS ${count} extended API checks; ${solved} personal riddles, ${locks} team locks; old theater remains 5-stage.`);
