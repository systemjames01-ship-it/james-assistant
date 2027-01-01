/* JÂMES — real four-face holographic cube, rotated directly by touch */
(()=>{"use strict";
const app=document.querySelector("main.app"),tabs=[...document.querySelectorAll(".tabs .tab[data-tab]")];
if(!app||tabs.length!==4)return;
const faces=tabs.map(t=>document.getElementById(t.dataset.tab));
if(faces.some(x=>!x)||faces.some(x=>x.parentElement!==app))return;
if(document.querySelector(".jh-prism-stage"))return;
const stage=document.createElement("div");stage.className="jh-prism-stage";
const prism=document.createElement("div");prism.className="jh-prism";
app.insertBefore(stage,faces[0]);stage.append(prism);faces.forEach(face=>prism.append(face));
const labels=["NÚCLEO","COMUNICAÇÃO","SIMULAÇÃO","SISTEMA"];
faces.forEach((face,i)=>{const hud=document.createElement("div");hud.className="jh-face-hud";const prev=document.createElement("button");prev.type="button";prev.className="jh-face-arrow";prev.setAttribute("aria-label","Girar para a função anterior");prev.textContent="‹";prev.addEventListener("click",()=>paint(active-1));const next=document.createElement("button");next.type="button";next.className="jh-face-arrow";next.setAttribute("aria-label","Girar para a próxima função");next.textContent="›";next.addEventListener("click",()=>paint(active+1));const brand=document.createElement("span");brand.textContent="JÂMES / PROJEÇÃO HOLOGRÁFICA";const name=document.createElement("b");name.textContent=labels[i];const controls=document.createElement("div");controls.className="jh-face-controls";controls.append(prev,next);hud.append(brand,name,controls);face.prepend(hud)});
const corner=document.createElement("div");corner.className="jh-cube-corner";document.body.append(corner);
let active=Math.max(0,tabs.findIndex(t=>t.classList.contains("active"))),angle=-active*90,drag=null,sx=0,sy=0,started=0,base=0,finishTimer=0;
function paint(index,animate=true){
 active=(index+4)%4;angle=-active*90;
 prism.style.transition=animate?"transform .72s cubic-bezier(.16,.78,.18,1)":"none";
 prism.style.transform="rotateY("+angle+"deg)";
 tabs.forEach((t,i)=>{const on=i===active;t.classList.toggle("active",on);t.setAttribute("aria-selected",String(on));faces[i].classList.toggle("active",on);faces[i].setAttribute("aria-hidden",String(!on));faces[i].style.pointerEvents=on?"auto":"none";faces[i].inert=!on});
 corner.textContent="JÂMES  /  FACE 0"+(active+1)+" DE 04  /  "+labels[active]+"  /  DESLIZE PARA GIRAR";
 clearTimeout(finishTimer);stage.classList.add("jh-turning");
 if(animate)finishTimer=setTimeout(()=>stage.classList.remove("jh-turning"),760);else stage.classList.remove("jh-turning");
}
tabs.forEach((tab,i)=>tab.addEventListener("click",()=>paint(i)));
stage.addEventListener("pointerdown",e=>{
 if(e.pointerType==="mouse"&&e.button!==0)return;
 if(e.target.closest("button,input,textarea,select,a,[contenteditable=true],dialog"))return;
 drag={id:e.pointerId};sx=e.clientX;sy=e.clientY;started=performance.now();base=angle;
 stage.classList.add("jh-dragging");try{stage.setPointerCapture(e.pointerId)}catch{}
},{passive:true});
stage.addEventListener("pointermove",e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-sx,dy=e.clientY-sy;
 if(Math.abs(dx)>Math.abs(dy)*1.05){
  const width=Math.max(280,stage.clientWidth);
  const raw=base+dx/width*90;
  prism.style.transform="rotateY("+raw+"deg)";
 }
},{passive:true});
function release(e){
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-sx,dy=e.clientY-sy,elapsed=performance.now()-started;
 drag=null;stage.classList.remove("jh-dragging");
 if(Math.abs(dx)>Math.max(28,Math.abs(dy)*1.05)){
  const velocity=Math.abs(dx)/Math.max(1,elapsed);
  const steps=Math.abs(dx)>stage.clientWidth*.78||velocity>.95?2:1;
  paint(active+(dx<0?steps:-steps));
 }else paint(active);
}
stage.addEventListener("pointerup",release,{passive:true});
stage.addEventListener("pointercancel",()=>{drag=null;stage.classList.remove("jh-dragging");paint(active)},{passive:true});
window.addEventListener("keydown",e=>{if(e.altKey&&e.key==="ArrowRight"){e.preventDefault();paint(active+1)}if(e.altKey&&e.key==="ArrowLeft"){e.preventDefault();paint(active-1)}});
paint(active,false);
})();