const $=id=>document.getElementById(id);
let room=null,token=null,role="player",poll=null,localState={remaining:3600000,running:false,lit:true};
const api=async(path,data)=>{const r=await fetch(path,{method:data?"POST":"GET",headers:data?{"Content-Type":"application/json"}:{},body:data?JSON.stringify(data):undefined});const j=await r.json();if(!r.ok)throw Error(j.error||"Erreur réseau");return j};
function showMsg(id,msg){$(id).textContent=msg||""}
function hexMix(a,b,t){
 const pa=[parseInt(a.slice(1,3),16),parseInt(a.slice(3,5),16),parseInt(a.slice(5,7),16)];
 const pb=[parseInt(b.slice(1,3),16),parseInt(b.slice(3,5),16),parseInt(b.slice(5,7),16)];
 return '#'+pa.map((v,i)=>Math.round(v+(pb[i]-v)*t).toString(16).padStart(2,'0')).join('');
}
function flamePalette(fraction){
 // Changements volontairement francs et lisibles au cours de l'heure.
 const stops=[
  [1.00,'#fffdf2','#ffffff','#fff0c4','#fff8e6'],
  [0.75,'#fff0a0','#fff8d5','#ffd46b','#ffe7a0'],
  [0.50,'#ffbd4a','#ffe0a0','#ff982f','#ffbd4a'],
  [0.25,'#f47724','#ffb15a','#e65320','#f47724'],
  [0.00,'#c9271c','#ff6832','#8f1714','#c9271c']
 ];
 for(let i=0;i<stops.length-1;i++){
  const hi=stops[i],lo=stops[i+1];
  if(fraction<=hi[0]&&fraction>=lo[0]){
   const t=(hi[0]-fraction)/(hi[0]-lo[0]);
   return [1,2,3,4].map(n=>hexMix(hi[n],lo[n],t));
  }
 }
 return stops[stops.length-1].slice(1);
}
function display(s){
 localState=s;
 const fraction=Math.max(0,Math.min(1,s.remaining/3600000));
 const sec=Math.max(0,Math.ceil(s.remaining/1000)),m=String(Math.floor(sec/60)).padStart(2,"0"),ss=String(sec%60).padStart(2,"0");
 $("time").textContent=m+":"+ss;
 $("status").textContent=!s.lit?"TORCHE ÉTEINTE":s.running?"LA FLAMME VACILLE":"EN PAUSE";
 $("burnbar").style.width=(fraction*100)+"%";
 const glow=$("glow");
 const flame=$("flameGroup");
 const [outer,core,mid,halo]=flamePalette(fraction);
 $("outerFlame").setAttribute("fill",outer);
 $("innerFlame").setAttribute("fill",core);
 $("fireStop0").setAttribute("stop-color",core);
 $("fireStop1").setAttribute("stop-color",mid);
 $("fireStop2").setAttribute("stop-color",halo);
 glow.style.background=`radial-gradient(ellipse, ${halo}55 0%, ${outer}22 38%, transparent 72%)`;
 // La flamme garde presque toute sa hauteur jusqu'à la fin : elle change surtout de couleur.
 glow.style.opacity=s.lit?Math.max(.18,.42+.48*fraction):0;
 flame.style.opacity=s.lit?1:0;
 flame.style.transformOrigin="110px 145px";
 flame.style.transform=`scale(1, ${.94+.06*fraction})`;
 $("roleLabel").textContent=role==="gm"?"ÉCRAN DU MAÎTRE DU JEU":"ÉCRAN JOUEUR";
}
function applyRoleView(asGM){
 const playerOnlyHidden=["time","status","burntrack","leave","gameMsg","footnote"];
 document.body.classList.toggle("player-mode",!asGM);
 for(const id of playerOnlyHidden){const el=$(id);if(el)el.style.display=asGM?"":"none";}
 const roomline=document.querySelector(".roomline");if(roomline)roomline.style.display=asGM?"":"none";
 const header=document.querySelector("header"),footer=document.querySelector("footer");
 if(header)header.style.display=asGM?"":"none";
 if(footer)footer.style.display=asGM?"":"none";
}
async function enter(code,asGM=false){
 room=code;role=asGM?"gm":"player";
 applyRoleView(asGM);
 $("home").classList.add("hidden");$("game").classList.remove("hidden");
 $("gmControls").classList.toggle("hidden",!asGM);$("roomCode").textContent=code;
 try{const x=await api("/api/state/"+code);display(x.state)}catch(e){showMsg("gameMsg",e.message)}
 clearInterval(poll);
 poll=setInterval(async()=>{try{const x=await api("/api/state/"+room);display(x.state)}catch(e){showMsg("gameMsg",e.message);clearInterval(poll)}},1000);
}
$("create").onclick=async()=>{try{const x=await api("/api/create",{});token=x.token;await enter(x.code,true);showMsg("gameMsg","Partie créée. Communique ce code au joueur.")}catch(e){showMsg("homeMsg",e.message)}};
$("join").onclick=async()=>{const c=$("codeInput").value.trim();if(!/^\d{6}$/.test(c)){showMsg("homeMsg","Saisis un code à 6 chiffres.");return}try{await api("/api/join",{code:c});await enter(c,false)}catch(e){showMsg("homeMsg",e.message)}};
async function control(action,extra={}){try{const x=await api("/api/control/"+room,{action,token,...extra});display(x.state);showMsg("gameMsg","")}catch(e){showMsg("gameMsg",e.message)}}
$("start").onclick=()=>control("start");$("pause").onclick=()=>control("pause");$("relight").onclick=()=>control("relight");$("extinguish").onclick=()=>control("extinguish");$("adjust").onclick=()=>control("adjust",{minutes:Number($("minutes").value)});
$("leave").onclick=()=>{clearInterval(poll);room=null;token=null;document.body.classList.remove("player-mode");applyRoleView(true);$("game").classList.add("hidden");$("home").classList.remove("hidden");showMsg("homeMsg","")};
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
