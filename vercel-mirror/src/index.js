import express from "express";
import { Readable } from "node:stream";
const app=express();
app.disable("x-powered-by");
const UPSTREAM="https://midnight-star-detective-2027.comet-hero-9129.chatgpt.site";
app.use(express.raw({type:()=>true,limit:"128kb"}));
app.use(async(req,res)=>{
  const u=new URL(req.originalUrl, "https://"+req.headers.host);
  const api=/^\/api\/[a-z0-9-]+$/.test(u.pathname), asset=/^\/assets\/[a-zA-Z0-9_./-]+$/.test(u.pathname);
  if(!((["GET","HEAD"].includes(req.method)&&(u.pathname==="/"||api||asset))||(req.method==="POST"&&api)))return res.sendStatus(404);
  const origin=req.get("Origin");
  if(origin&&origin!==u.origin&&origin!=="http://"+req.headers.host)return res.sendStatus(403);
  const target=new URL(UPSTREAM);target.pathname=u.pathname;target.search=u.search;
  const headers=new Headers({Accept:req.get("Accept")||"*/*"});
  let body;
  if(req.method==="POST"){headers.set("Content-Type","application/json");headers.set("Origin",UPSTREAM);body=Buffer.isBuffer(req.body)?req.body:Buffer.from(JSON.stringify(req.body??{}));}
  try{
    const response=await fetch(target,{method:req.method,headers,body,redirect:"manual",signal:AbortSignal.timeout(25000)});
    if(response.status>=300&&response.status<400&&response.status!==304)return res.sendStatus(502);
    for(const k of ["content-type","cache-control","content-security-policy","referrer-policy","x-content-type-options","etag","last-modified"])if(response.headers.has(k))res.set(k,response.headers.get(k));
    res.set("x-robots-tag","noindex, nofollow");
    res.status(response.status);
    if(!response.body||req.method==="HEAD")return res.end();
    Readable.fromWeb(response.body).pipe(res);
  }catch{return res.status(502).send("Game server temporarily unavailable. Please reload.");}
});
if(!process.env.VERCEL)app.listen(Number(process.env.PORT)||3000,"0.0.0.0");
export default app;
