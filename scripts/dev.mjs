import {fixtureHtml} from "./qa-fixture.mjs";
import {createServer} from "node:http";
import worker from "../dist/server/index.js";
import {makeDB} from "./local-db.mjs";
const env={DB:makeDB()};
const server=createServer(async (req,res)=>{
 try{
  const host=req.headers.host||"localhost";const chunks=[];
  for await(const ch of req)chunks.push(ch);
  const bytes=Buffer.concat(chunks);
  const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(", "):v);
  const proto=req.headers["x-forwarded-proto"]||"http";
  const request=new Request(proto+"://"+host+req.url,{method:req.method,headers,...(bytes.length?{body:bytes}:{} )});
  const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));const url=new URL(request.url),width=url.searchParams.get("previewWidth"),fixture=url.searchParams.get("qaFixture");if(fixture&&["ticket","lever","team","train","manor","adult"].includes(fixture)&&response.headers.get("content-type")?.startsWith("text/html")){res.end(fixtureHtml(await response.text(),fixture,width));}else if(width&&["375","390"].includes(width)&&response.headers.get("content-type")?.startsWith("text/html")){const html=(await response.text()).replace("<body>","<body style=\"max-width:"+width+"px;margin:0 auto\">");res.end(html.replace("</style>","#modal{width:"+width+"px;left:50%;right:auto;transform:translateX(-50%);box-sizing:border-box}.wrap{max-width:"+width+"px}"+(width==="375"?".wrap{padding-left:13px;padding-right:13px}":"")+"</style>"))}else res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end("Preview error")}
});
const port=Number(process.env.PORT||3000);
server.listen(port,"0.0.0.0",()=>console.log("Preview ready http://localhost:"+port));
