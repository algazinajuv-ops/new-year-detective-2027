const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const err=(msg,status=400)=>json({error:msg},status);
const now=()=>Date.now();
const rand=(n,chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789")=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>chars[x%chars.length]).join('');
const token=()=>rand(32,"0123456789abcdef");
const roleInfo=(r)=>({id:r,name:ROLES[r].name,specialty:ROLES[r].specialty,badge:ROLES[r].badge,glyph:ROLES[r].glyph});
const rolesFor=(mode)=>ROLE_ORDER.slice(0,mode);
const inputRole=(stage,mode)=>(["analyst","signs","mechanics","letters",mode===5?"tracker":"analyst"])[stage-1];
const norm=(s)=>String(s||'').trim().toLowerCase().replace(/\s+/g,'');
const validCode=(c)=>/^[A-Z2-9]{8}$/.test(c);
const roomCode=(c)=>String(c||'').toUpperCase().replace(/[^A-Z2-9]/g,'');
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const readRoom=(db,c)=>q(db,"SELECT * FROM rooms WHERE code=? AND updated_at>?",c,now()-7*86400000).first();
const readPlayers=async(db,c)=>(await q(db,"SELECT role,ready,joined_at FROM players WHERE code=? ORDER BY joined_at",c).all()).results;
function publicClue(c){const out={...c};if(out.people)out.people=out.people.map(id=>SUSPECTS.find(x=>x.id===id));return out;}
function cluesFor(s,r,mode){return [...(s.clues[r]||[]),...(mode===4&&s.extraRole===r?s.clues.tracker:[])].map(publicClue)}
async function snapshot(db,room,player){
 const players=await readPlayers(db,room.code), current=STAGES[room.stage-1], stage=room.stage, done=stage>STAGES.length, isHost=room.host===player.role;
 const list=rolesFor(room.mode).map(r=>({ ...roleInfo(r),joined:players.some(p=>p.role===r),ready:players.some(p=>p.role===r&&p.ready===stage)}));
 const response={code:room.code,mode:room.mode,stage,isHost,role:roleInfo(player.role),intro:ROLES[player.role].intro,people:list,caseIntro:CASE_INTRO,stageCount:STAGES.length,attempts:room.attempts,hintCount:room.hint_count,startedAt:room.started_at,complete:done,lastEvent:room.last_event,allReady:list.every(p=>p.joined&&p.ready),allJoined:list.every(p=>p.joined)};
 if(current){response.current={candidates:stage===2&&player.role===inputRole(stage,room.mode)?SUSPECTS.map(({id,name,job,look,initial})=>({id,name,job,look,initial})):null,title:current.title,subtitle:current.subtitle,room:current.room,duration:current.duration,scene:current.scene,task:current.task,inputRole:inputRole(stage,room.mode),fields:player.role===inputRole(stage,room.mode)?current.fields:[],clues:cluesFor(current,player.role,room.mode),hints:current.hints.slice(0,room.hint_count)};}
 if(stage>1)response.notebook=STAGES.slice(0,Math.min(stage-1,STAGES.length)).map((s,i)=>({n:i+1,title:s.title,clues:cluesFor(s,player.role,room.mode),result:s.success}));
 if(done)response.ending=ENDING;
 return json(response);
}
async function authenticate(db,body){
 const code=roomCode(body.code),secret=String(body.token||'');if(!validCode(code)||!/^[a-f0-9]{32}$/.test(secret))return null;
 const room=await readRoom(db,code);if(!room)return null;
 const player=await q(db,"SELECT * FROM players WHERE code=? AND token=?",code,secret).first();return player?{room,player}:null;
}
async function api(req,env,path){
 if(!env.DB)return err("Игра ещё не готова: хранилище комнаты недоступно.",503);
 const db=env.DB;
 if(path==="/api/config"&&req.method==="GET")return json({roles:ROLE_ORDER.map(roleInfo),stageCount:STAGES.length});
 if(req.method!=="POST")return err("Неверный запрос.",405);
 const origin=req.headers.get("origin");if(origin&&origin!==new URL(req.url).origin)return err("Запрос с другого сайта отклонён.",403);
 const size=Number(req.headers.get('content-length')||0);if(size>20000)return err("Слишком большой запрос.",413);
 let b;try{b=await req.json();}catch{return err("Некорректный запрос.");}
 if(!b||typeof b!=="object")return err("Некорректный запрос.");
 if(path==="/api/create"){
   const mode=Number(b.mode),role=b.role;if(![4,5].includes(mode)||!rolesFor(mode).includes(role))return err("Выберите состав и роль.");
   let code,created=false;for(let i=0;i<5;i++){code=rand(8);const t=now();const ins=await q(db,"INSERT OR IGNORE INTO rooms(code,mode,host,stage,created_at,updated_at,attempts,hint_count,last_event) VALUES(?,?,?,0,?,?,0,0,'')",code,mode,role,t,t).run();if(ins.meta.changes>0){created=true;break;}}
   if(!created)return err("Не получилось создать комнату, попробуйте ещё раз.",503);
   const secret=token();await q(db,"INSERT INTO players(code,role,token,ready,joined_at) VALUES(?,?,?,-1,?)",code,role,secret,now()).run();return json({code,token:secret,role});
 }
 if(path==="/api/join"){
   const code=roomCode(b.code),role=b.role;if(!validCode(code))return err("Введите 8 символов кода комнаты.");
   const room=await readRoom(db,code);if(!room)return err("Комната не найдена или уже закрылась.",404);
   if(!rolesFor(room.mode).includes(role))return err("Этой роли нет в выбранном составе.");
   if(room.stage>0)return err("Расследование уже началось. Используйте сохранённый вход на своём телефоне.",409);
   const secret=token();
   const ins=await q(db,"INSERT OR IGNORE INTO players(code,role,token,ready,joined_at) SELECT ?,?,?,-1,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND stage=0 AND (?!='tracker' OR mode=5))",code,role,secret,now(),code,role).run();
   if(!ins.meta.changes)return err("Эта роль уже занята или дело началось.",409);
   await q(db,"UPDATE rooms SET updated_at=? WHERE code=?",now(),code).run();return json({code,token:secret,role});
 }
 const auth=await authenticate(db,b);if(!auth)return err("Сохранённый вход не найден. Проверьте код или вернитесь к выбору роли.",401);
 const {room,player}=auth,code=room.code,stage=room.stage,isHost=room.host===player.role;
 if(path==="/api/state")return snapshot(db,room,player);
 if(path==="/api/mode"){
   if(!isHost||stage!==0)return err("Состав можно поменять только до начала дела.",403);
   const mode=Number(b.mode);if(![4,5].includes(mode)||mode===4&&room.host==="tracker")return err("Выберите подходящий состав.");
   if(mode===4){await db.batch([q(db,"DELETE FROM players WHERE code=? AND role='tracker' AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND stage=0)",code,code),q(db,"UPDATE rooms SET mode=4,updated_at=? WHERE code=? AND stage=0",now(),code)]);}
   else await q(db,"UPDATE rooms SET mode=5,updated_at=? WHERE code=? AND stage=0",now(),code).run();
 }else if(path==="/api/start"){
   if(!isHost||stage!==0)return err("Начать дело может создатель комнаты.",403);
   const result=await q(db,"UPDATE rooms SET stage=1,started_at=?,updated_at=?,last_event=? WHERE code=? AND stage=0 AND (SELECT COUNT(*) FROM players WHERE code=?)=mode",now(),now(),"Расследование началось!",code,code).run();
   if(!result.meta.changes)return err("Сначала все участники должны войти.",409);
 }else if(path==="/api/leave"){
   if(stage!==0)return err("Дело уже началось. Ваше место сохранено.",409);
   if(isHost)return err("Создатель может открыть эту комнату снова с сохранённого входа.",409);
   await q(db,"DELETE FROM players WHERE code=? AND role=? AND token=?",code,player.role,player.token).run();return json({left:true});
 }else if(path==="/api/ready"){
   if(stage<1||stage>STAGES.length||b.stage!==stage)return err("Раунд уже изменился.",409);
   await q(db,"UPDATE players SET ready=? WHERE code=? AND role=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND stage=?)",b.ready===false?-1:stage,code,player.role,code,stage).run();
   await q(db,"UPDATE rooms SET updated_at=? WHERE code=?",now(),code).run();
 }else if(path==="/api/hint"){
   if(stage<1||stage>STAGES.length||b.stage!==stage)return err("Раунд уже изменился.",409);
   await q(db,"UPDATE rooms SET hint_count=MIN(hint_count+1,?),updated_at=? WHERE code=? AND stage=?",STAGES[stage-1].hints.length,now(),code,stage).run();
 }else if(path==="/api/answer"){
   if(stage<1||stage>STAGES.length||b.stage!==stage)return err("Раунд уже изменился.",409);
   if(player.role!==inputRole(stage,room.mode))return err("Ответ вводит назначенный участник.",403);
   const s=STAGES[stage-1];const players=await readPlayers(db,code);
   if(players.length!==room.mode||!players.every(p=>p.ready===stage))return err("Сначала каждый участник должен сообщить, что готов.",409);
   if(!Array.isArray(b.answers)||b.answers.length!==s.correct.length)return err("Заполните все поля ответа.");
   const correct=s.correct.every((v,i)=>norm(v)===norm(b.answers[i]));
   if(!correct){
     await q(db,"UPDATE rooms SET attempts=attempts+1,updated_at=?,last_event='Версия пока не сходится. Проверьте улики.' WHERE code=? AND stage=?",now(),code,stage).run();
     return err("Версия пока не сходится. Сверьте улики, при необходимости откройте подсказку.",422);
   }
   const result=await q(db,"UPDATE rooms SET stage=stage+1,attempts=0,hint_count=0,updated_at=?,last_event=? WHERE code=? AND stage=?",now(),s.success,code,stage).run();
   if(!result.meta.changes)return err("Участники уже перешли дальше.",409);
 }else return err("Такого действия нет.",404);
 const newRoom=await readRoom(db,code);return snapshot(db,newRoom,player);
}
export default {async fetch(req,env){const url=new URL(req.url);try{
 if(url.pathname.startsWith('/assets/') && req.method==="GET"){const name=url.pathname.slice(8);const encoded=Object.hasOwn(ASSETS,name)?ASSETS[name]:null;if(!encoded)return new Response("Not found",{status:404});const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));return new Response(bytes,{headers:{"Content-Type":"image/jpeg","Cache-Control":"public,max-age=86400","X-Content-Type-Options":"nosniff"}})}
 if(url.pathname.startsWith('/api/'))return await api(req,env,url.pathname);
 if(url.pathname==="/" && req.method==="GET")return new Response(PAGE,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-cache","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"}});
 if(url.pathname==="/favicon.ico")return new Response(null,{status:204});
 return new Response("Not found",{status:404});
 }catch(e){console.error("Game operation failed",String(e?.message||e));return err("Связь с архивом прервалась. Попробуйте ещё раз.",503);}
}};
