/* V15 personal puzzle engine. All values are pure/deterministic; answers are
   kept server-side. Public schema: mode=choose (one ID), order (IDs in
   requested order), levers (direction strings 0 left/1 up/2 right in options
   display order), digits (one digit per slot). Each clue has kind plus its
   display properties; art is a basename within /assets. Textual clues have
   text, photo clues have art/caption, clocks have value HH:MM, seals have
   value/icon, levers have icon/direction, documents have caption/fields or
   text. Options may include art, icon, time, num, stamp, color, or value. */
const LONG_SEALS=[['☾','Луна'],['✦','Звезда'],['⚿','Ключ'],['❧','Лист'],['♔','Корона'],['◇','Ромб'],['♧','Клевер'],['☉','Солнце'],['⚓','Якорь'],['✿','Цветок']];
const LONG_TREADS=['bars','leaf','diamond'];
const LONG_FINGERS=['arch','loop','whorl'];
const LONG_VOCAB={
 train:{rooms:['Почтовый вагон','Служебное купе','Багажный вагон','Вагон-ресторан','Тамбур'],items:['пломбы','конверты','ярлыки','посылки','ключи','билеты'],owners:['Почта','Багаж','Проводник','Академия'],grid:['Сова','Ключ','Шкатулка','Часы','Пломба','Письмо','Фонарь','Папка','Билет'],ledger:'Путевая ведомость',report:'Запись проводника',ticket:'багажный билет',box:'Ящик',notation:'Таблица почтовых обозначений'},
 manor:{rooms:['Восточная галерея','Библиотека','Оранжерея','Мастерская','Комната коллекций'],items:['этикетки','рамки','полевые листы','папки','образцы','обложки'],owners:['Галерея','Оранжерея','Архив','Лаборатория'],grid:['Рамка','Лист','Шкатулка','Лупа','Пресс','Папка','Этикетка','Книга','Футляр'],ledger:'Ведомость оранжереи',report:'Полевой журнал',ticket:'пропуск',box:'Футляр',notation:'Таблица полевых обозначений'},
 adult:{rooms:['Кабинет','Библиотека','Галерея','Гостиная','Столовая'],items:['письма','квитанции','фотографии','папки','приглашения','счета'],owners:['Архив','Кабинет','Библиотека','Поверенная'],grid:['Книга','Ключ','Портфель','Часы','Фото','Письмо','Лампа','Смета','Талон'],ledger:'Архивная ведомость',report:'Протокол свидетельства',ticket:'гардеробный талон',box:'Пакет',notation:'Таблица архивных обозначений'}
};
const LONG_PORTRAITS=[['bun','Волосы собраны в пучок.'],['beard','Лицо с заметной густой бородой.'],['tophat','Высокий цилиндр на голове.'],['bowtie','На шее хорошо видна бабочка.'],['cap','На голове плоская кепка.'],['waves','Распущенные волнистые волосы.']];
function longRng(seed){let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);let a=h>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;}}
function longPuzzle(descriptor,room,roleIndex,difficulty,chapterIndex,stepIndex){
 const r=longRng([room.code,room.created_at,roleIndex,chapterIndex,stepIndex,descriptor.kind].join(':'));
 const int=(lo,hi)=>lo+Math.floor(r()*(hi-lo+1)), pick=a=>a[int(0,a.length-1)], shuffle=a=>{let b=[...a];for(let i=b.length-1;i>0;i--){let j=int(0,i);[b[i],b[j]]=[b[j],b[i]]}return b}, level=difficulty==='hard'?2:difficulty==='medium'?1:0;
 const pad=n=>String(n).padStart(2,'0'), tm=m=>pad(Math.floor(((m%1440+1440)%1440)/60))+':'+pad((m%60+60)%60);
 const codes=(n,lo=10,hi=98)=>{let a=[];while(a.length<n){let v=int(lo,hi);if(!a.includes(v))a.push(v)}return a};
 const txt=text=>({kind:'text',text}), doc=(caption,fields)=>({kind:'document',caption,fields,text:fields.join('\n')}), picture=(art,caption)=>({kind:'picture',art,caption});
 const mk=(i,label,extra={})=>({id:'p'+i,label,...extra}), seal=(pair,i)=>mk(i,pair[1],{icon:pair[0],value:pair[0],art:'evidence-envelope.jpg'});
 const vocab=LONG_VOCAB[room.case_id];
 const base={kind:descriptor.kind,title:descriptor.title,context:descriptor.context,prompt:descriptor.prompt,mode:'choose',clue:[],task:'',options:[],answer:[],hints:[]};
 const done=(task,clue,options,answer,hints,extra={})=>{const mode=extra.mode||base.mode;const ids=new Map(options.map(o=>[String(o.id),Array.from({length:8},()=>int(0,15).toString(16)).join('')]));const publicOptions=options.map(o=>({...o,id:ids.get(String(o.id))}));const privateAnswer=['choose','order'].includes(mode)?answer.map(v=>ids.get(String(v))):answer.map(String);const out={...base,task,clue,options:publicOptions,answer:privateAnswer,hints,...extra};
 if(vocab&&descriptor.kind==='drum'&&vocab.box!=='Ящик'){
  const noun=vocab.box.toLowerCase(),trans=t=>typeof t==='string'?t.replace(/Ящик/g,vocab.box).replace(/ящиках/g,noun+'ах').replace(/ящиков/g,noun+'ов').replace(/ящике/g,noun+'е').replace(/ящика/g,noun+'а'):t;
  out.task=trans(out.task);out.clue=out.clue.map(c=>({...c,text:trans(c.text),fields:c.fields?.map(trans)}));out.hints=out.hints.map(trans);clue=out.clue;
 }if(stepIndex===4){out.partnerClue=clue[0];out.clue=clue.slice(1);if(!out.clue.length)out.clue=[txt('Недостающий лист находится у другого сыщика. Сверьте его с имеющимися вариантами.')];}return out};
 switch(descriptor.kind){
 case 'ticket': {
  const start=int(16*60,21*60),offset=pick(level===2?[10,15,20,25]:[5,10,15]),needed=start+offset,glyphs=shuffle(LONG_SEALS).slice(0,2),marks=codes(4),favor=pick(['зелёный','синий']);
  const wrongColor=favor==='зелёный'?'синий':'зелёный',color=x=>x==='зелёный'?'#466449':'#355e7a';
  const rows=[{time:needed,stamp:glyphs[0],color:favor},{time:needed,stamp:glyphs[1],color:favor},{time:needed+5,stamp:glyphs[0],color:favor},{time:needed,stamp:glyphs[0],color:wrongColor}];
  const opts=shuffle(rows.map((x,i)=>mk(i,'№ '+marks[i]+' · '+tm(x.time),{art:'evidence-ticket.jpg',num:marks[i],time:tm(x.time),stamp:x.stamp[0],icon:x.stamp[0],color:color(x.color),value:x.color})));
  return done(vocab?'Выберите единственный подходящий '+vocab.ticket+'.':'Выберите единственный подходящий багажный билет.',[doc(vocab?vocab.report:'Квитанция из журнала',['Время приёма: '+tm(start),'В служебную часть передали через '+offset+' мин.','Оттиск: '+glyphs[0][0]+', '+favor+' цвет.'])],opts,['p0'],['Сначала вычислите время передачи.','Сверьте не только время, но и рисунок и цвет оттиска.']);
 }
 case 'clock': {
  const start=int(17*60,22*60),delta=pick(level===2?[15,20,25,30]:[5,10,15]),sign=level>0&&int(0,1)?-1:1,correct=start+sign*delta;
  const times=[correct,correct+5,correct-5,start];if(times[3]===times[1]||times[3]===times[2])times[3]=correct+10;
  const opts=shuffle(times.map((v,i)=>mk(i,tm(v),{value:tm(v),art:'evidence-pocket-watch.jpg'})));
  return done('Отметьте фактическое время события.',[{kind:'clock',value:tm(start),caption:'Показание карманных часов'},txt('Эти часы '+(sign>0?'отстали на ':'спешили на ')+delta+' мин.')],opts,['p0'],['Прочитайте часы по стрелкам или указанному времени.','При отставании прибавляют минуты, при спешке вычитают.']);
 }
 case 'tread': case 'finger': {
  const tread=descriptor.kind==='tread', list=tread?LONG_TREADS:LONG_FINGERS, selected=pick(list), nums=codes(3), art=k=>'evidence-'+(tread?'tread':'finger')+'-'+k+'.jpg';
  const opts=shuffle(list.map((v,i)=>mk(i,'Карточка № '+nums[i],{art:art(v),value:v}))),answer=opts.find(o=>o.value===selected).id;
  return done(tread?'Найдите слепок следа той же подошвы.':'Найдите оттиск с таким же общим узором.',[picture(art(selected),tread?'След на месте события':'Оттиск на предмете'),txt(tread?'Сравнивайте повторяющийся рисунок по всей длине, а не случайные пятна.':'Сравнивайте форму центральных линий, а не тёмные участки.')],opts,[answer],[tread?'Начните с центральной части рисунка.':'Рассмотрите линии в центре отпечатка.',tread?'Важен тип повторяющегося узора, а не цвет бумаги.':'Дуга, петля и завиток различаются направлением линий.']);
 }
 case 'seal': {
  const candidates=shuffle(LONG_SEALS).slice(0,4),target=pick(candidates),nums=codes(4);const opts=shuffle(candidates.map((v,i)=>({...seal(v,i),label:'Конверт № '+nums[i]}))),answer=opts.find(o=>o.value===target[0]).id;
  return done('Выберите конверт с тем же оттиском.',[{kind:'seal',value:target[0],icon:target[0],caption:'Оттиск из служебной книги'},txt('В архиве оставили только отпечаток печати. Номер письма стёрт.')],opts,[answer],['Ориентируйтесь на центральный знак.','Цвет воска и номер конверта не помогают при сопоставлении.']);
 }
 case 'sequence': {
  const letters=shuffle(LONG_SEALS).slice(0,4),opts=shuffle(letters.map(seal)),A=letters[0][0],B=letters[1][0],C=letters[2][0],D=letters[3][0];
  const clue=level===0?[txt('Первая печать: '+A),txt(B+' следует сразу после '+A+'.'),txt(D+' стоит в самом конце.')]:level===1?[txt(C+' стоит сразу перед '+D+'.'),txt(A+' раньше '+B+'.'),txt(B+' предшествует '+C+'.')]:[txt(B+' идёт сразу после '+A+'.'),txt(D+' нельзя ставить до '+C+'.'),txt(C+' позже '+B+'.')];
  return done('Разложите четыре конверта в порядке регистрации.',clue,opts,['p0','p1','p2','p3'],['Сначала найдите пару знаков, стоящих рядом.','Проверьте каждое условие после составления всей цепочки.'],{mode:'order'});
 }
 case 'lever': {
  const letters=shuffle(LONG_SEALS).slice(0,4), dirs=[0,1,2,int(0,2)];let refs=shuffle(dirs), mirror=level===2;const opts=shuffle(letters.map((v,i)=>mk(i,v[1],{icon:v[0],value:v[0]})));
  const clues=letters.map((s,i)=>({kind:'lever',icon:s[0],direction:refs[i],value:String(refs[i]),caption:'Оттиск схемы'}));
  const ans=opts.map(o=>{let n=refs[Number(o.id.slice(1))];return String(mirror?2-n:n)});
  return done('Выставьте положение каждого из четырёх рычагов.',[...shuffle(clues),txt(mirror?'Схема снята с оборота панели: левая и правая стороны зеркально меняются местами, середина остаётся на месте.':'Сопоставьте знак и наклон рычага. Порядок знаков на панели отличается от порядка на схеме.')],opts,ans,['Сверяйте один и тот же знак, а не расположение рычага в ряду.',mirror?'У отражённой схемы меняйте только левое и правое положения.':'Перенесите наклон каждого рычага с его оттиска.'],{mode:'levers'});
 }
 case 'drum': {
  const n=level+3;
  if(level===2){const vals=Array.from({length:n},()=>int(1,9)),rows=vals.map((v,i)=>{const returned=int(2,20);return 'Ящик '+(i+1)+' · передано '+(returned+v)+' · возвращено '+returned});return done('Настройте кодовый барабан по ведомости.',[doc(vocab?vocab.ledger:'Ведомость мастерской',rows),txt('Надпись на механизме: «Сколько предметов осталось в каждом ящике? Начните с ящика № 1».')],[],vals,['Сравните число переданных и возвращённых предметов.','Из переданного количества вычтите возвращённое, соблюдайте порядок ящиков.'],{mode:'digits',digits:n})}
  const numbers=Array.from({length:n},()=>int(11,98)),vals=numbers.map(v=>level===1?(Math.floor(v/10)+v%10)%10:v%10),clue=doc(vocab?vocab.ledger:'Ведомость мастерской',numbers.map((x,i)=>'Ящик '+(i+1)+' · учётный номер '+x));
  return done('Настройте кодовый барабан: по одной цифре из номера каждого ящика.',[clue,txt(level===1?'Надпись: «Сложите две цифры каждого номера. Если сумма двузначная, возьмите только её последнюю цифру. Начните с ящика № 1».':'Надпись: «Нам нужна только последняя цифра каждого номера. Начните с ящика № 1».')],[],vals,[level===1?'Сложите десятки и единицы номера как отдельные цифры.':'Смотрите на последнюю цифру каждого двузначного числа.','Соблюдайте порядок номеров ящиков.'],{mode:'digits',digits:n});
 }
 case 'cipher': {
  const n=level+3, letters=shuffle(LONG_SEALS).slice(0,n+1),digits=shuffle(['0','1','2','3','4','5','6','7','8','9']).slice(0,n+1), selection=shuffle(letters.map((x,i)=>i)).slice(0,n), table=letters.map((s,i)=>s[0]+'  →  '+digits[i]);
  return done('Расшифруйте запись и введите только цифры.',[doc(vocab?vocab.notation:'Таблица условных знаков',shuffle(table)),txt('Шифрованная строка: '+selection.map(i=>letters[i][0]).join('  ·  '))],[],selection.map(i=>digits[i]),['У каждого символа в таблице есть собственное число.','Не переставляйте знаки: читайте строку слева направо.'],{mode:'digits',digits:n});
 }
 case 'logic': {
  const t=int(18*60,20*60), roomNames=shuffle(vocab?vocab.rooms:['Гардероб','Кулисы','Фойе','Мастерская','Салон']).slice(0,4), colors=shuffle(['красная','синяя','зелёная','белая']).slice(0,4),nums=codes(4);
  const rows=[{room:roomNames[0],color:colors[0],time:t},{room:roomNames[1],color:colors[0],time:t+5},{room:roomNames[0],color:colors[1],time:t+10},{room:roomNames[2],color:colors[2],time:t}];
  const opts=shuffle(rows.map((v,i)=>mk(i,'Карточка № '+nums[i]+' · '+v.room+' · '+v.color+' лента · '+tm(v.time))));
  const facts=level===0?['Место: '+roomNames[0]+'.','Цвет ленты: '+colors[0]+'.']:level===1?['Лента не '+colors[1]+' и не '+colors[2]+'.','Запись сделана раньше '+tm(t+5)+'.']:['Показания: лента так же окрашена, как в записи из помещения «'+roomNames[1]+'».','Нужная запись сделана не позже '+tm(t)+'.'];
  return done('Установите единственную запись, не противоречащую показаниям.',[doc('Показания дежурного',facts)],opts,['p0'],['Вычеркивайте записи, не соответствующие хотя бы одному условию.','Проверьте оставшийся вариант по всем утверждениям.']);
 }
 case 'portrait': {
  const list=shuffle(LONG_PORTRAITS).slice(0,level===0?4:6),target=pick(list),nums=codes(list.length),opts=shuffle(list.map((v,i)=>mk(i,'Фотокарточка № '+nums[i],{art:'evidence-look-'+v[0]+'.jpg',value:v[0]}))),answer=opts.find(o=>o.value===target[0]).id;
  return done('Определите фотокарточку из описания свидетеля.',[doc('Показания свидетеля',[target[1],'Других примет свидетель не запомнил.'])],opts,[answer],['Рассмотрите верхнюю часть портретов и детали одежды.','Не пытайтесь угадать имя или характер: важна конкретная видимая примета.']);
 }
 case 'route': {
  const grid=shuffle(vocab?vocab.grid:['Книга','Ключ','Шкатулка','Часы','Зеркало','Письмо','Лампа','Папка','Билет']), start=int(0,8),dirs=[[-1,0,'вверх'],[1,0,'вниз'],[0,-1,'влево'],[0,1,'вправо']];let pos=start, moves=[],n=level+2, visited=new Set([start]);
  for(let i=0;i<n;i++){let x=Math.floor(pos/3),y=pos%3;const inbounds=dirs.filter(([dx,dy])=>x+dx>=0&&x+dx<3&&y+dy>=0&&y+dy<3), unvisited=inbounds.filter(([dx,dy])=>!visited.has((x+dx)*3+y+dy));let [dx,dy,label]=pick(unvisited.length?unvisited:inbounds);pos=(x+dx)*3+y+dy;visited.add(pos);moves.push(label)}
  const wrong=shuffle(grid.filter((_,i)=>i!==pos)).slice(0,3), options=shuffle([grid[pos],...wrong].map((v,i)=>mk(i,v)));
  const mapRows=[0,1,2].map(i=>'Ряд '+(i+1)+': '+grid.slice(i*3,i*3+3).join(' | '));
  return done('Укажите предмет в конечной ячейке тайного плана.',[doc('План полок (слева направо)',mapRows),txt('Начало: '+grid[start]+'. Каждый шаг — в соседнюю ячейку. Маршрут: '+moves.join(' → ')+'.')],options,['p0'],['Найдите указанный начальный предмет.','Идите по одному шагу, сохраняя ориентацию плана: верх — к меньшему номеру ряда.']);
 }
 case 'document': {
  const numbers=codes(4), items=shuffle(vocab?vocab.items:['ноты','письма','перчатки','ленты','ключи','билеты']).slice(0,4), owners=shuffle(vocab?vocab.owners:['Репетиционная','Гардероб','Архив','Мастерская']), q=int(3,8), qty=[q,q+1,q-1,q], target=0;
  const rows=items.map((v,i)=>({label:'№ '+numbers[i]+' · '+v+' · '+qty[i]+' шт. · '+owners[i],num:numbers[i],item:v,qty:qty[i],owner:owners[i]}));
  const opts=shuffle(rows.map((v,i)=>mk(i,v.label)));
  const phrase=level===2?'В документе на один предмет меньше, чем '+(q+1)+', и получатель — '+owners[target]+'.':'В ведомости указаны '+qty[target]+' шт. и получатель «'+owners[target]+'».';
  return done('Найдите запись, соответствующую сохранившейся копии ведомости.',[doc('Копия распоряжения',[phrase,'Номер строки на копии вымаран чернилами.'])],opts,['p0'],['Сначала проверьте количество предметов.','Из оставшихся записей выберите ту, где совпадает получатель.']);
 }
 default:throw new Error('Unknown personal puzzle kind: '+descriptor.kind);
 }
}
