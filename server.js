
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const PORT = process.env.PORT || 3000;
const rooms = new Map();
const publicDir = path.join(__dirname, "public");
function code(){ let s=""; do { s=String(Math.floor(100000+Math.random()*900000)); } while(rooms.has(s)); return s; }
function json(res, status, data){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Access-Control-Allow-Origin":"*"});res.end(JSON.stringify(data));}
function body(req){return new Promise((resolve,reject)=>{let b="";req.on("data",c=>{b+=c;if(b.length>10000) reject(new Error("too large"));});req.on("end",()=>{try{resolve(JSON.parse(b||"{}"));}catch(e){reject(e);}});});}
function snapshot(r){ const now=Date.now(); let remaining=r.remaining; if(r.running) remaining=Math.max(0, remaining-(now-r.updatedAt)); if(remaining===0){ r.running=false; r.lit=false; } r.remaining=remaining; r.updatedAt=now; return {remaining:Math.ceil(remaining),running:r.running,lit:r.lit,updatedAt:now};}
const app=http.createServer(async(req,res)=>{
  const u=new URL(req.url,"http://localhost");
  if(req.method==="OPTIONS"){res.writeHead(204,{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"GET,POST,OPTIONS"});return res.end();}
  if(u.pathname==="/api/create"&&req.method==="POST"){const c=code();rooms.set(c,{remaining:3600000,running:false,lit:true,updatedAt:Date.now(),token:crypto.randomBytes(18).toString("hex")});return json(res,200,{code:c,token:rooms.get(c).token,state:snapshot(rooms.get(c))});}
  if(u.pathname==="/api/join"&&req.method==="POST"){const b=await body(req);const r=rooms.get(String(b.code||""));if(!r)return json(res,404,{error:"Code introuvable. Vérifie les 6 chiffres."});return json(res,200,{state:snapshot(r)});}
  if(u.pathname.startsWith("/api/state/")&&req.method==="GET"){const c=u.pathname.split("/").pop(),r=rooms.get(c);if(!r)return json(res,404,{error:"Partie introuvable."});return json(res,200,{state:snapshot(r)});}
  if(u.pathname.startsWith("/api/control/")&&req.method==="POST"){const c=u.pathname.split("/").pop(),r=rooms.get(c);if(!r)return json(res,404,{error:"Partie introuvable."});const b=await body(req);if(!b.token||b.token!==r.token)return json(res,403,{error:"Commande réservée au MJ."});snapshot(r);
    if(b.action==="start"){if(r.lit&&r.remaining>0)r.running=true;}
    if(b.action==="pause")r.running=false;
    if(b.action==="relight"){r.remaining=3600000;r.lit=true;r.running=false;}
    if(b.action==="extinguish"){r.running=false;r.lit=false;r.remaining=0;}
    if(b.action==="adjust"){const m=Math.max(0,Math.min(180,Number(b.minutes)||0));r.remaining=m*60000;r.lit=m>0;r.running=false;}
    r.updatedAt=Date.now();return json(res,200,{state:snapshot(r)});
  }
  let p=u.pathname==="/"?"/index.html":u.pathname;const file=path.join(publicDir,path.normalize(p).replace(/^(\.\.[/\\])+/, ""));
  if(!file.startsWith(publicDir))return json(res,403,{error:"Forbidden"});
  fs.readFile(file,(e,data)=>{if(e){res.writeHead(404);return res.end("Not found");}const ext=path.extname(file);res.writeHead(200,{"Content-Type":({".html":"text/html; charset=utf-8",".css":"text/css",".js":"text/javascript",".svg":"image/svg+xml"}[ext]||"application/octet-stream"),"Cache-Control":"no-store"});res.end(data);});
});
app.listen(PORT,()=>console.log("Shadowdark Torch server on "+PORT));
