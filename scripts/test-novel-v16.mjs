import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import worker from '../dist/server/index.js';
const html=await (await worker.fetch(new Request('https://test.example/'),{})).text();
const raw=html.slice(html.indexOf('const winterNovel = (() => {'),html.indexOf('function startNovel()'));
assert.ok(raw.includes('novelV16Reaction')&&raw.includes('Object.assign(speakerByScene,novelV16Speakers)'));
const api=runInNewContext(raw.replace('return {start,scenes};','return {scenes,dialogueLines};')+'\nwinterNovel',{document:{addEventListener(){}},Intl});
const scenes=api.scenes,ids=Object.keys(scenes);
assert.equal(ids.length,58);
assert.equal(ids.filter(n=>scenes[n].ending).length,9);
let routes=0,edges=0,min=Infinity,max=0;const reached=new Set(),ends=new Set(),lineCache=new Set();
for(const [id,s] of Object.entries(scenes)){
 assert.ok(existsSync(new URL('../assets/'+s.art,import.meta.url)),id+' art');
 assert.ok(s.text?.length&&s.title,id+' text');
 if(!s.ending){assert.ok(s.choices?.length,id+' choices');for(const c of s.choices){assert.ok(Object.hasOwn(scenes,c.to),id+' dangling choice');edges++}}
}
function dfs(id,flags,path){
 assert.ok(!path.includes(id),'cycle at '+id);reached.add(id);const s=scenes[id];
 const key=id+JSON.stringify(flags);if(!lineCache.has(key)){lineCache.add(key);const lines=api.dialogueLines(id,flags);assert.ok(lines.length>0&&lines.every(l=>l.line.length<=155&&l.speaker),'line '+id);}
 if(s.ending){routes++;ends.add(id);min=Math.min(min,path.length+1);max=Math.max(max,path.length+1);return;}
 for(const c of s.choices)dfs(c.to,{...flags,...c.set},[...path,id]);
}
dfs('arrival',{},[]);assert.equal(reached.size,58);assert.equal(ends.size,9);assert.equal(routes,36792);assert.equal(edges,100);assert.ok(max<=50);console.log(`PASS novel: ${reached.size} scenes, ${ends.size} reachable endings, ${routes} choices paths, ${edges} edges and ${min}–${max} scenes per path; dialogue and art validated.`);
