const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const err=(msg,status=400)=>json({error:msg},status);
const now=()=>Date.now();
const rand=(n,chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789")=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>chars[x%chars.length]).join('');
const token=()=>rand(32,"0123456789abcdef");
const LEGACY_AVATARS=["analyst","young-expert","archivist","mechanic","investigator"];
const AVATARS=[...LEGACY_AVATARS,...Object.keys(ASSETS).filter(x=>/^portrait-\d\d\.jpg$/.test(x)).map(x=>x.slice(9,-4)).filter(x=>!["05","09","20"].includes(x)).sort()];
const CASES={theater:{id:"theater",title:"Дело о пропавшей звезде",subtitle:"Ночь в зимнем театре",tagline:"31 декабря. Театральное украшение исчезло за несколько минут до полуночи.",caseIntro:CASE_INTRO,stages:STAGES,suspects:SUSPECTS,ending:ENDING,sceneArt:["vestibule.jpg","costume-room.jpg","clockmaker.jpg","music-room.jpg","theater-stage.jpg"]},train:TRAIN_CASE,manor:MANOR_CASE,adult:ADULT_CASE};
/*__LONG_STATE__*/
const caseFor=r=>isLong(r)?LONG_CASES[r.case_id]:CASES[r.case_id]||CASES.theater;
const caseSummary=c=>({id:c.id,title:c.title,subtitle:c.subtitle,tagline:c.tagline||c.caseIntro.split(".")[0]+".",inspiration:c.inspiration||null,contentWarning:c.contentWarning||null,image:c.id==="adult"?"murder-manor.jpg":c.sceneArt[0],rounds:c.stages.length,personalSteps:c.personalSteps||null});
const publicCases=()=>Object.values(CASES).map(c=>caseSummary(LONG_CASES[c.id]||c));
const ROLE_SPECS=[
 ["Архивариус","medium","Читает документы, сверяет даты и показания."],
 ["Мастер шифров","hard","Собирает сложные закономерности, вводит коды и управляет механизмами."],
 ["Следопыт","easy","Сравнивает рисунки, знаки и детали изображений."],
 ["Хранитель писем","medium","Сопоставляет записки и свидетельства."],
 ["Инспектор механики","hard","Разбирает схемы и порядок действий."],
 ["Эксперт по печатям","easy","Ищет совпадающие оттиски и узоры."],
 ["Летописец","medium","Восстанавливает ход событий по коротким записям."],
 ["Исследователь кодов","hard","Проверяет последовательности и скрытые связи."],
 ["Знаток символов","easy","Сверяет визуальные символы и предметы."],
 ["Дежурный сыщик","medium","Сверяет журнал и сообщения свидетелей."],
 ["Инспектор архива","hard","Объединяет фрагменты сложных документов."],
 ["Хранитель находок","easy","Осматривает предметы и небольшие детали."],
 ["Эксперт хронологии","medium","Разбирается во времени и последовательности событий."],
 ["Аналитик улик","hard","Связывает несколько свидетельств в единую версию."],
 ["Наблюдатель","easy","Внимательно сравнивает картинки и отметки."]];
const roleSpec=i=>{const [specialty,difficulty,description]=ROLE_SPECS[i];return {specialty,difficulty,description}};
const roleList=(n,players=[])=>partyRoles(n).map((id,i)=>({id,badge:String(i+1).padStart(2,"0"),...roleSpec(i),joined:players.some(p=>p.role===id)}));
const partyCount=r=>r.party_size||r.mode;
const partySeat=i=>"seat"+String(i+1).padStart(2,"0");
const partyRoles=n=>Array.from({length:n},(_,i)=>partySeat(i));
const seatIndex=r=>Number(r.slice(4))-1;
const cleanName=v=>typeof v==="string"?v.normalize("NFC").trim().replace(/\s+/g," "):"";
const validName=v=>v.length>=1&&v.length<=24&&/^[\p{L}\p{M}\p{N} ._·-]+$/u.test(v);
const validProfile=b=>validName(cleanName(b.name))&&AVATARS.includes(b.avatar);
const seatInfo=(id,p,r)=>{const index=seatIndex(id),base=ROLES[ROLE_ORDER[index%ROLE_ORDER.length]];return {id,name:p?.display_name||"Сыщик "+(index+1),specialty:base.specialty,badge:String(index+1).padStart(2,"0"),glyph:base.glyph,...(r?.rules_version?roleSpec(index):{}),avatar:p?.avatar||AVATARS[index%AVATARS.length]}};
const roleInfo=(r)=>({id:r,name:ROLES[r].name,specialty:ROLES[r].specialty,badge:ROLES[r].badge,glyph:ROLES[r].glyph});
const rolesFor=(mode)=>ROLE_ORDER.slice(0,mode);
const roomRoles=r=>r.party_size?partyRoles(r.party_size):rolesFor(r.mode);
const designated=(stage,r)=>{if(isLong(r))return partySeat((Math.max(stage,1)-1)%r.party_size);if(!r.party_size)return inputRole(stage,r.mode);if(!r.rules_version)return partySeat(r.party_size<=5?(stage-1)%r.party_size:Math.floor((stage-1)*r.party_size/STAGES.length));
 const slots=partyRoles(r.party_size),hard=slots.filter((_,i)=>roleSpec(i).difficulty==="hard"),medium=slots.filter((_,i)=>roleSpec(i).difficulty==="medium");
 return stage===3||stage===5?hard[stage===3?0:Math.min(1,hard.length-1)]:medium[(stage===4?2:stage-1)%medium.length];};
const inputRole=(stage,mode)=>(["analyst","signs","mechanics","letters",mode===5?"tracker":"analyst"])[stage-1];
const norm=(s)=>String(s||'').trim().toLowerCase().replace(/\s+/g,'');
const validCode=(c)=>/^[A-Z2-9]{8}$/.test(c);
const roomCode=(c)=>String(c||'').toUpperCase().replace(/[^A-Z2-9]/g,'');
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const readRoom=(db,c)=>q(db,"SELECT * FROM rooms WHERE code=? AND updated_at>? AND closed_at IS NULL",c,now()-7*86400000).first();
const readPlayers=async(db,c)=>(await q(db,"SELECT role,ready,joined_at,display_name,avatar,personal_done,personal_hint FROM players WHERE code=? ORDER BY joined_at",c).all()).results;
function publicClue(c,suspects=SUSPECTS){const out={...c};if(out.people)out.people=out.people.map(id=>suspects.find(x=>x.id===id));return out;}
function cluesFor(s,r,mode){return [...(s.clues[r]||[]),...(mode===4&&s.extraRole===r?s.clues.tracker:[])].map(c=>publicClue(c))}
function stampDigit(room,stage,idx){let h=2166136261;for(const c of room.code+":"+stage+":"+idx+":"+room.created_at)h=Math.imul(h^c.charCodeAt(0),16777619);return String((h>>>0)%10)}
function partyClues(s,role,room,storyOnly=false){const idx=seatIndex(role),n=room.party_size,scenario=caseFor(room),stage=scenario.stages.indexOf(s)+1;
 const original=ROLE_ORDER.flatMap(k=>s.clues[k]||[]);
 // In small groups keep complete records. In larger teams split supporting evidence into
 // independently held excerpts, diagrams and annotated observations, without losing any material.
 let fragments=original;
 if(n>5&&n>original.length){fragments=original.flatMap((c,j)=>{
   const title=c.title,parts=[],visualKeys=["people","symbols","sequence","sole","finger","pattern","map"],vis=Object.fromEntries(visualKeys.filter(k=>c[k]!=null).map(k=>[k,c[k]]));
   const hasVisual=Object.keys(vis).length>0;
   if(hasVisual)parts.push({title:title+" · приложение",type:c.type,body:"Отдельное графическое приложение к документу № "+(j+1)+".",...vis});
   const sentences=c.body.match(/[^.!?]+[.!?]?/g)||[c.body];
   for(let i=0;i<sentences.length;i++)parts.push({title:title+" · запись "+(i+1),type:"fragment",body:sentences[i].trim()});
   if(c.detail)parts.push({title:title+" · примечание",type:"fragment",body:c.detail});
   return parts;
 });}
 let assigned;
 if(!room.rules_version)assigned=fragments.filter((_,i)=>i%n===idx);
 else{const buckets=Array.from({length:n},()=>[]),groups={easy:[],medium:[],hard:[]};for(let k=0;k<n;k++)groups[roleSpec(k).difficulty].push(k);
 const ranked=c=>["shoe","fingerprint","ruler","clock","photo","map","print","symbol"].includes(c.type)?"easy":["blueprint","symbols","suspects"].includes(c.type)||/(?:после|раньше|кроме|между|перед)/u.test(c.body)?"hard":"medium";
 for(const c of fragments){const requested=ranked(c),group=groups[requested].length?groups[requested]:groups.medium;const best=group.reduce((a,b)=>buckets[a].length<=buckets[b].length?a:b);buckets[best].push(c)}
 // If one category had no matching records, move a spare fragment to any empty seat.
 for(let k=0;k<n;k++)if(!buckets[k].length){const donor=buckets.findIndex(b=>b.length>1);if(donor>=0)buckets[k].push(buckets[donor].pop())}
 assigned=buckets[idx]}
 assigned=assigned.map(c=>publicClue(c,scenario.suspects));
 if(storyOnly)return assigned;
 const serial=String(idx+1).padStart(2,"0"),digit=stampDigit(room,stage,idx);
 assigned.push({title:"Печать архивного листа № "+serial,type:"seal",serial,digit,body:"На обороте документа оттиск: лист № "+serial+", цифра "+digit+". Этот лист лично выдан твоему персонажу.",detail:"Оригиналы разложены по порядку номеров. Сверьте печати всей команды, чтобы подтвердить подлинность пакета улик."});
 return assigned;
}
const explorationRole=(r,stage)=>partySeat(Math.min(r.party_size-1,Math.floor((stage-1)*r.party_size/5)));
const explorationPos=[[47,24],[57,74],[16,70],[85,79],[12,73]];
const explorationCode=(r,stage)=>stampDigit(r,stage,stage+31);
const readExploration=async(db,c)=>(await q(db,"SELECT stage,role FROM exploration WHERE code=? ORDER BY stage",c).all()).results;
function hiddenEvidence(r,stage){const v=caseFor(r).exploration[stage-1];return {...v,serial:stage,fragment:explorationCode(r,stage)}}
const roomClues=(s,role,r)=>r.party_size?partyClues(s,role,r):cluesFor(s,role,r.mode);
async function snapshot(db,room,player){
 const scenario=caseFor(room),stages=scenario.stages,players=await readPlayers(db,room.code),current=stages[room.stage-1],stage=room.stage,done=stage>stages.length,isHost=room.host===player.role;
 const input=designated(stage,room),isParty=!!room.party_size;
 const list=roomRoles(room).map(r=>({ ...(isParty?seatInfo(r,players.find(p=>p.role===r),room):roleInfo(r)),joined:players.some(p=>p.role===r),ready:players.some(p=>p.role===r&&p.ready===stage)}));
 const response={code:room.code,mode:partyCount(room),party:isParty,stage,isHost,role:isParty?seatInfo(player.role,player,room):roleInfo(player.role),intro:isParty?(room.rules_version?"Тебе поручено личное досье: "+roleSpec(seatIndex(player.role)).description+" Работай с командой, осматривай документы и делись находками. "+scenario.caseIntro:ROLES[ROLE_ORDER[seatIndex(player.role)%ROLE_ORDER.length]].intro):ROLES[player.role].intro,people:list,caseInfo:caseSummary(scenario),caseIntro:scenario.caseIntro,stageCount:stages.length,attempts:room.attempts,hintCount:room.hint_count,startedAt:room.started_at,complete:done,lastEvent:room.last_event,allReady:list.every(p=>p.joined&&p.ready),allJoined:list.every(p=>p.joined)};
 if(isLong(room)){response.long=true;if(current){response.current={title:current.title,subtitle:current.subtitle,room:current.room,image:scenario.sceneArt[stage-1],duration:current.duration,scene:current.scene,task:current.task,inputRole:input,fields:[],sealCount:room.party_size,clues:[],hintMax:current.hints.length,hints:current.hints.slice(0,room.hint_count)};response.personal=longSnapshotParts(room,player,players);
 const original=storyEvidence(room,stage);if(original&&response.personal.earned){response.current.legacyStage=current.legacyStage;response.current.storyTask=original.task;response.current.fields=player.role===input?original.fields:[];response.current.candidates=player.role===input?scenario.suspects.map(({id,name,job,look,initial})=>({id,name,job,look,initial})):null;response.current.clues=partyClues(original,player.role,room,true);}}if(stage>1)response.notebook=stages.slice(0,Math.min(stage-1,stages.length)).map((s,i)=>({n:i+1,title:s.title,clues:[],result:s.success}));}
 else if(current){response.current={candidates:stage===2&&player.role===input?scenario.suspects.map(({id,name,job,look,initial})=>({id,name,job,look,initial})):null,title:current.title,subtitle:current.subtitle,room:current.room,image:scenario.sceneArt[stage-1],duration:current.duration,scene:current.scene,task:current.task,inputRole:input,fields:player.role===input?current.fields:[],sealCount:isParty&&player.role===input?room.party_size:0,clues:roomClues(current,player.role,room),hints:current.hints.slice(0,room.hint_count)};}
 if(!isLong(room)&&stage>1)response.notebook=stages.slice(0,Math.min(stage-1,stages.length)).map((s,i)=>({n:i+1,title:s.title,clues:roomClues(s,player.role,room),result:s.success}));
 if(room.case_id==="adult"){
 const found=await readExploration(db,room.code),mine=found.filter(x=>x.role===player.role);
 const ex=explorationIndex(room,stage);if(current&&ex&&player.role===explorationRole(room,ex)){const got=mine.some(x=>x.stage===ex);response.current.explore={position:explorationPos[ex-1],found:got,evidence:got?hiddenEvidence(room,ex):null}}
 if(mine.length)response.hiddenNotes=mine.map(x=>hiddenEvidence(room,x.stage));
 if(done&&found.length===scenario.exploration.length)response.epilogue={open:!!room.epilogue_open,body:room.epilogue_open?scenario.secretEnding:null};
 }
 if(done)response.ending=scenario.ending;
 return json(response);
}
async function authenticate(db,body){
 const code=roomCode(body.code),secret=String(body.token||'');if(!validCode(code)||!/^[a-f0-9]{32}$/.test(secret))return null;
 const room=await readRoom(db,code);if(!room)return null;
 const player=await q(db,"SELECT * FROM players WHERE code=? AND token=?",code,secret).first();return player?{room,player}:null;
}
/* The public endpoint accepts feedback only; there is no public retrieval API. */
async function saveFeedback(db,b){
 if(!b||typeof b!=="object"||Array.isArray(b))return err("Некорректный отзыв.");
 const allowed=["rating","nickname","liked","confusing","comment"];
 if(Object.keys(b).some(k=>!allowed.includes(k)))return err("В отзыве есть неизвестные поля.");
 if(!Number.isInteger(b.rating)||b.rating<1||b.rating>5)return err("Поставьте оценку от 1 до 5.");
 const lengths={nickname:40,liked:1000,confusing:1000,comment:1000},fields={};
 for(const [key,max] of Object.entries(lengths)){
  const value=b[key]===undefined?"":b[key];
  if(typeof value!=="string"||value.length>max)return err("Слишком длинный текст или некорректный формат отзыва.");
  fields[key]=value.trim();
 }
 if(fields.liked.length+fields.confusing.length+fields.comment.length>3000)return err("Слишком длинный отзыв.");
 await q(db,"INSERT INTO feedback (rating,nickname,liked,confusing,comment,created_at) VALUES (?,?,?,?,?,?)",b.rating,fields.nickname||null,fields.liked||null,fields.confusing||null,fields.comment||null,now()).run();
 return json({ok:true},201);
}

async function api(req,env,path){
 if(!env.DB)return err("Игра ещё не готова: хранилище комнаты недоступно.",503);
 const db=env.DB;
 if(path==="/api/config"&&req.method==="GET")return json({avatars:AVATARS,cases:publicCases(),roles:roleList(15),stageCount:STAGES.length});
 if(req.method!=="POST")return err("Неверный запрос.",405);
 const origin=req.headers.get("origin");if(origin&&origin!==new URL(req.url).origin)return err("Запрос с другого сайта отклонён.",403);
 const size=Number(req.headers.get('content-length')||0);if(size>20000)return err("Слишком большой запрос.",413);
 let b;try{b=await req.json();}catch{return err("Некорректный запрос.");}
 if(!b||typeof b!=="object")return err("Некорректный запрос.");
 if(path==="/api/feedback")return saveFeedback(db,b);
 if(path==="/api/room-info"){
   const code=roomCode(b.code);if(!validCode(code))return err("Введите 8 символов кода комнаты.");const room=await readRoom(db,code);if(!room)return err("Комната не найдена или уже закрылась.",404);
   return json({party:!!room.party_size,mode:partyCount(room),caseInfo:caseSummary(caseFor(room)),roleSelection:!!room.rules_version,roles:room.rules_version?roleList(room.party_size,await readPlayers(db,code)):room.party_size?[]:roomRoles(room).map(roleInfo)});
 }
 if(path==="/api/create"&&b.party===true){
   const mode=Number(b.mode);if(!Number.isInteger(mode)||mode<2||mode>15||!validProfile(b))return err("Выберите число игроков, имя и портрет.");
   const fresh=b.caseId!==undefined;if(fresh&&(!Object.hasOwn(CASES,b.caseId)||!partyRoles(mode).includes(b.role)))return err("Выберите расследование и роль.");if(b.caseId==="adult"&&b.adultConsent!==true)return err("Это дело 18+. Подтвердите выбор.");const role=fresh?b.role:partySeat(0),secret=token();let code,created=false;for(let i=0;i<5;i++){code=rand(8);const t=now();const ins=await q(db,"INSERT OR IGNORE INTO rooms(code,mode,party_size,host,stage,created_at,updated_at,attempts,hint_count,last_event,case_id,rules_version) VALUES(?,4,?,?,0,?,?,0,0,'',?,?)",code,mode,role,t,t,fresh?b.caseId:null,fresh?(b.storyVersion===2?2:1):null).run();if(ins.meta.changes>0){created=true;break;}}
   if(!created)return err("Не получилось создать комнату, попробуйте ещё раз.",503);
   await q(db,"INSERT INTO players(code,role,token,ready,joined_at,display_name,avatar,name_key) VALUES(?,?,?,-1,?,?,?,?)",code,role,secret,now(),cleanName(b.name),b.avatar,cleanName(b.name).toLowerCase()).run();return json({code,token:secret,role});
 }
 if(path==="/api/create"){
   const mode=Number(b.mode),role=b.role;if(![4,5].includes(mode)||!rolesFor(mode).includes(role))return err("Выберите состав и роль.");
   let code,created=false;for(let i=0;i<5;i++){code=rand(8);const t=now();const ins=await q(db,"INSERT OR IGNORE INTO rooms(code,mode,host,stage,created_at,updated_at,attempts,hint_count,last_event) VALUES(?,?,?,0,?,?,0,0,'')",code,mode,role,t,t).run();if(ins.meta.changes>0){created=true;break;}}
   if(!created)return err("Не получилось создать комнату, попробуйте ещё раз.",503);
   const secret=token();await q(db,"INSERT INTO players(code,role,token,ready,joined_at) VALUES(?,?,?,-1,?)",code,role,secret,now()).run();return json({code,token:secret,role});
 }
 if(path==="/api/join"){
   const code=roomCode(b.code),role=b.role;if(!validCode(code))return err("Введите 8 символов кода комнаты.");
   const room=await readRoom(db,code);if(!room)return err("Комната не найдена или уже закрылась.",404);
   if(room.party_size){
     if(room.case_id==="adult"&&b.adultConsent!==true)return err("Это дело 18+. Подтвердите выбор.");
     if(!validProfile(b))return err("Введите имя и выберите портрет.");
     if(room.stage>0)return err("Расследование уже началось. Используйте сохранённый вход на своём телефоне.",409);
     const name=cleanName(b.name),secret=token();
     if(room.rules_version&&!partyRoles(room.party_size).includes(b.role))return err("Выберите свободную роль.");
     for(const seat of room.rules_version?[b.role]:partyRoles(room.party_size)){
       const ins=await q(db,"INSERT OR IGNORE INTO players(code,role,token,ready,joined_at,display_name,avatar,name_key) SELECT ?,?,?,-1,?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND stage=0 AND party_size>?) AND NOT EXISTS(SELECT 1 FROM players WHERE code=? AND name_key=?)",code,seat,secret,now(),name,b.avatar,name.toLowerCase(),code,seatIndex(seat),code,name.toLowerCase()).run();
       if(ins.meta.changes){await q(db,"UPDATE rooms SET updated_at=? WHERE code=?",now(),code).run();return json({code,token:secret,role:seat})}
     }
     return err("Роль или имя уже заняты либо дело началось. Обновите список и выберите свободное досье.",409);
   }
   if(!rolesFor(room.mode).includes(role))return err("Этой роли нет в выбранном составе.");
   if(room.stage>0)return err("Расследование уже началось. Используйте сохранённый вход на своём телефоне.",409);
   const secret=token();
   const ins=await q(db,"INSERT OR IGNORE INTO players(code,role,token,ready,joined_at) SELECT ?,?,?,-1,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND stage=0 AND (?!='tracker' OR mode=5))",code,role,secret,now(),code,role).run();
   if(!ins.meta.changes)return err("Эта роль уже занята или дело началось.",409);
   await q(db,"UPDATE rooms SET updated_at=? WHERE code=?",now(),code).run();return json({code,token:secret,role});
 }
 const auth=await authenticate(db,b);if(!auth)return err("Сохранённый вход не найден. Проверьте код или вернитесь к выбору роли.",401);
 const {room,player}=auth,code=room.code,stage=room.stage,isHost=room.host===player.role,scenario=caseFor(room),stages=scenario.stages;
 if(path==="/api/state")return snapshot(db,room,player);
 if(path==="/api/mode"){
   if(!isHost||stage!==0)return err("Состав можно поменять только до начала дела.",403);
   const mode=Number(b.mode);if(room.party_size){if(!Number.isInteger(mode)||mode<2||mode>15)return err("Выберите от 2 до 15 игроков.");const players=await readPlayers(db,code);if(players.some(p=>seatIndex(p.role)>=mode))return err("Сначала освободите места за пределами нового состава.",409);await q(db,"UPDATE rooms SET party_size=?,updated_at=? WHERE code=? AND stage=0",mode,now(),code).run();return snapshot(db,await readRoom(db,code),player)}
   if(![4,5].includes(mode)||mode===4&&room.host==="tracker")return err("Выберите подходящий состав.");
   if(mode===4){await db.batch([q(db,"DELETE FROM players WHERE code=? AND role='tracker' AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND stage=0)",code,code),q(db,"UPDATE rooms SET mode=4,updated_at=? WHERE code=? AND stage=0",now(),code)]);}
   else await q(db,"UPDATE rooms SET mode=5,updated_at=? WHERE code=? AND stage=0",now(),code).run();
 }else if(path==="/api/start"){
   if(!isHost||stage!==0)return err("Начать дело может создатель комнаты.",403);
   const result=await q(db,"UPDATE rooms SET stage=1,started_at=?,updated_at=?,last_event=? WHERE code=? AND stage=0 AND (SELECT COUNT(*) FROM players WHERE code=?)=COALESCE(party_size,mode)",now(),now(),"Расследование началось!",code,code).run();
   if(!result.meta.changes)return err("Сначала все участники должны войти.",409);
 }else if(path==="/api/explore"){
   const ex=room.case_id==="adult"?explorationIndex(room,stage):0;if(room.case_id!=="adult"||stage<1||stage>stages.length||!ex||b.stage!==stage||player.role!==explorationRole(room,ex))return err("Здесь пока нет материалов для этого досье.",403);
   await q(db,"INSERT OR IGNORE INTO exploration(code,stage,role) VALUES(?,?,?)",code,ex,player.role).run();
 }else if(path==="/api/epilogue"){
   if(room.case_id!=="adult"||stage<=stages.length||(await readExploration(db,code)).length!==scenario.exploration.length)return err("Приложение пока недоступно.",403);
   if(String(b.fragments||"")!==Array.from({length:scenario.exploration.length},(_,i)=>explorationCode(room,i+1)).join(""))return err("Оттиски пока не совпадают.",422);
   await q(db,"UPDATE rooms SET epilogue_open=1,updated_at=? WHERE code=?",now(),code).run();
 }else if(path==="/api/close"){
   if(!isHost)return err("Закрыть комнату может только создатель.",403);
   await q(db,"UPDATE rooms SET closed_at=?,updated_at=? WHERE code=? AND closed_at IS NULL",now(),now(),code).run();return json({closed:true});
 }else if(path==="/api/leave"){
   if(stage!==0)return err("Дело уже началось. Ваше место сохранено.",409);
   if(isHost)return err("Создатель может открыть эту комнату снова с сохранённого входа.",409);
   await q(db,"DELETE FROM players WHERE code=? AND role=? AND token=?",code,player.role,player.token).run();return json({left:true});
 }else if(path==="/api/personal-answer"||path==="/api/personal-hint"){
   if(!isLong(room)||stage<1||stage>8||b.stage!==stage)return err("Эта личная загадка уже изменилась.",409);
   const done=longProgress(room,player),step=done-(stage-1)*5;
   if(step<0||step>=5||b.index!==done+1)return err("Эта личная загадка уже изменилась.",409);
   const puzzle=longGenerated(room,seatIndex(player.role),stage-1,step);
   if(path==="/api/personal-hint"){
     await q(db,"UPDATE players SET personal_hint=MIN(personal_hint+1,?) WHERE code=? AND role=? AND personal_done=?",puzzle.hints.length,code,player.role,done).run();
   }else{
     if(!Array.isArray(b.answers)||b.answers.length!==puzzle.answer.length||!b.answers.every(v=>typeof v==="string"))return err("Заполните все элементы ответа.");
     if(!puzzle.answer.every((v,i)=>norm(v)===norm(b.answers[i])))return err("Пока не совпадает. Рассмотрите улики ещё раз или запросите подсказку.",422);
     const result=await q(db,"UPDATE players SET personal_done=personal_done+1,personal_hint=0 WHERE code=? AND role=? AND personal_done=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND stage=?)",code,player.role,done,code,stage).run();
     if(!result.meta.changes)return err("Эта загадка уже решена.",409);
   }
   await q(db,"UPDATE rooms SET updated_at=? WHERE code=?",now(),code).run();
 }else if(path==="/api/ready"){
   if(stage<1||stage>stages.length||b.stage!==stage)return err("Раунд уже изменился.",409);
   if(isLong(room)&&b.ready!==false&&longProgress(room,player)<stage*5)return err("Сначала решите все пять личных загадок этой главы.",409);
   await q(db,"UPDATE players SET ready=? WHERE code=? AND role=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND stage=?)",b.ready===false?-1:stage,code,player.role,code,stage).run();
   await q(db,"UPDATE rooms SET updated_at=? WHERE code=?",now(),code).run();
 }else if(path==="/api/hint"){
   if(stage<1||stage>stages.length||b.stage!==stage)return err("Раунд уже изменился.",409);
   await q(db,"UPDATE rooms SET hint_count=MIN(hint_count+1,?),updated_at=? WHERE code=? AND stage=?",stages[stage-1].hints.length,now(),code,stage).run();
 }else if(path==="/api/answer"){
   if(stage<1||stage>stages.length||b.stage!==stage)return err("Раунд уже изменился.",409);
   if(player.role!==designated(stage,room))return err("Ответ вводит назначенный участник.",403);
   const s=stages[stage-1];const players=await readPlayers(db,code);
   if(players.length!==partyCount(room)||!players.every(p=>p.ready===stage))return err("Сначала каждый участник должен сообщить, что готов.",409);
   if(isLong(room)){
     if(!players.every(p=>Number(p.personal_done)>=stage*5))return err("Не все личные загадки решены.",409);
     if(norm(b.seals)!==longCode(room,stage))return err("Печати пока не совпадают. Сверьте номер каждого оттиска.",422);
     const original=storyEvidence(room,stage);if(original&&(!Array.isArray(b.answers)||b.answers.length!==original.correct.length||!original.correct.every((v,i)=>norm(v)===norm(b.answers[i]))))return err("Вывод пока не подтверждён. Сопоставьте подлинные улики всей команды.",422);
     const result=await q(db,"UPDATE rooms SET stage=stage+1,attempts=0,hint_count=0,updated_at=?,last_event=? WHERE code=? AND stage=?",now(),s.success,code,stage).run();
     if(!result.meta.changes)return err("Участники уже перешли дальше.",409);
     const next=await readRoom(db,code);return snapshot(db,next,player);
   }
   if(!Array.isArray(b.answers)||b.answers.length!==s.correct.length)return err("Заполните все поля ответа.");
   const seals=room.party_size?Array.from({length:room.party_size},(_,i)=>stampDigit(room,stage,i)).join(""):null;
   const correct=s.correct.every((v,i)=>norm(v)===norm(b.answers[i]))&&(!seals||norm(b.seals)===seals);
   if(!correct){
     await q(db,"UPDATE rooms SET attempts=attempts+1,updated_at=?,last_event='Версия пока не сходится. Проверьте улики.' WHERE code=? AND stage=?",now(),code,stage).run();
     return err("Версия пока не сходится. Сверьте улики, при необходимости откройте подсказку.",422);
   }
   const result=await q(db,"UPDATE rooms SET stage=stage+1,attempts=0,hint_count=0,updated_at=?,last_event=? WHERE code=? AND stage=?",now(),s.success,code,stage).run();
   if(!result.meta.changes)return err("Участники уже перешли дальше.",409);
 }else return err("Такого действия нет.",404);
 const newRoom=await readRoom(db,code);const newPlayer=isLong(newRoom)?await q(db,"SELECT * FROM players WHERE code=? AND role=?",code,player.role).first():player;return snapshot(db,newRoom,newPlayer);
}
export default {async fetch(req,env){const url=new URL(req.url);try{
 if(url.pathname.startsWith('/assets/') && req.method==="GET"){const name=url.pathname.slice(8);const encoded=Object.hasOwn(ASSETS,name)?ASSETS[name]:null;if(!encoded)return new Response("Not found",{status:404});const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));return new Response(bytes,{headers:{"Content-Type":"image/jpeg","Cache-Control":"public,max-age=86400","X-Content-Type-Options":"nosniff"}})}
 if(url.pathname.startsWith('/api/'))return await api(req,env,url.pathname);
 if(url.pathname==="/" && req.method==="GET")return new Response(PAGE,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-cache","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"}});
 if(url.pathname==="/favicon.ico")return new Response(null,{status:204});
 return new Response("Not found",{status:404});
 }catch(e){console.error("Game operation failed",String(e?.message||e));return err("Связь с архивом прервалась. Попробуйте ещё раз.",503);}
}};
