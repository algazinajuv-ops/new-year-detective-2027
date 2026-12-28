import {readFileSync,writeFileSync,readdirSync} from "node:fs";
const mods=readdirSync("vendor/qr").filter(x=>x.endsWith(".js")).map(x=>JSON.stringify("./"+x.replace(/\.js$/,""))+":function(module,exports,require){\n"+readFileSync("vendor/qr/"+x,"utf8")+"\n}");
const qr="(function(){const mods={"+mods.join(",")+"};const cache={};function req(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;mods[id](m,m.exports,req);return m.exports;}window.localQR=req('./index');})();";
const html=readFileSync("worker/page.html","utf8").replace("/*__QR_VENDOR__*/",()=>qr);
const assets=Object.fromEntries(readdirSync("assets").filter(x=>x.endsWith(".jpg")).map(x=>[x,readFileSync("assets/"+x).toString("base64")]));
const content=["const ASSETS="+JSON.stringify(assets)+";","const PAGE="+JSON.stringify(html)+";",readFileSync("worker/game.js","utf8"),readFileSync("worker/train.js","utf8"),readFileSync("worker/manor.js","utf8"),readFileSync("worker/adult.js","utf8"),readFileSync("worker/index.js","utf8")].join("\n");
writeFileSync("dist/server/index.js",content);
