/* JÂMES — four functional faces of a full-screen holographic cube */
(()=>{"use strict";
const app=document.querySelector("main.app"),tabs=[...document.querySelectorAll(".tabs .tab[data-tab]")];
if(!app||tabs.length!==4)return;
const faces=tabs.map(t=>document.getElementById(t.dataset.tab));
if(faces.some(x=>!x)||faces.some(x=>x.parentElement!==app))return;
const stage=document.createElement("div");stage.className="jh-prism-stage";
const prism=document.createElement("div");prism.className="jh-prism";
app.insertBefore(stage,faces[0]);stage.append(prism);faces.forEach(face=>prism.append(face));
const labels=["NÚCLEO","COMUNICAÇÃO","SIMULAÇÃO","SISTEMA"];
faces.forEach((face,i)=>{const hud=document.createElement("div");hud.className="jh-face-hud";hud.innerHTML="<span>JÂMES / HOLOGRAPHIC INTERFACE</span><b>"+labels[i]+"</b>";face.prepend(hud)});
const corner=document.createElement("div");corner.className="jh-cube-corner";corner.textContent="CUBO HOLOGRÁFICO · DESLIZE PARA GIRAR";document.body.append(corner);
let active=Math.max(0,tabs.findIndex(t=>t.classList.contains("active"))),angle=-active*90,drag=null;
function setAngle(index,animate=true){active=(index+4)%4;angle=-active*90;prism.style.transition=animate?"":"none";prism.style.transform="rotateY("+angle+"deg)";tabs.forEach((t,i)=>{const selected=i===active;t.classList.toggle("active",selected);t.setAttribute("aria-selected",String(selected));faces[i].setAttribute("aria-hidden",String(!selected));faces[i].hidden=false;faces[i].classList.toggle("active",selected)});corner.textContent="FACE 0"+(active+1)+" / 04 · "+labels[active]+" · DESLIZE PARA GIRAR";if(animate){stage.classList.remove("jh-turning");void stage.offsetWidth;stage.classList.add("jh-turning");setTimeout(()=>stage.classList.remove("jh-turning"),850)}}
tabs.forEach((tab,i)=>tab.addEventListener("click",()=>setAngle(i)));
let sx=0,sy=0,started=0,base=0;
stage.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;if(e.target.closest("button,input,textarea,select,a,[contenteditable=true],dialog"))return;drag={id:e.pointerId};sx=e.clientX;sy=e.clientY;started=performance.now();base=angle;stage.classList.add("jh-dragging");try{stage.setPointerCapture(e.pointerId)}catch{}},{passive:true});
stage.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-sx,dy=e.clientY-sy;if(Math.abs(dx)>Math.abs(dy)*1.12){const w=Math.max(280,innerWidth);prism.style.transform="rotateY("+(base+dx/w*90)+"deg)"}},{passive:true});
function release(e){if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-sx,dy=e.clientY-sy,elapsed=performance.now()-started;drag=null;stage.classList.remove("jh-dragging");if(Math.abs(dx)>Math.max(34,Math.abs(dy)*1.12)){let steps=Math.abs(dx)>innerWidth*.65?2:1;if(elapsed<230)steps=Math.max(1,steps);setAngle(active+(dx<0?steps:-steps))}else setAngle(active)}
stage.addEventListener("pointerup",release,{passive:true});stage.addEventListener("pointercancel",()=>{drag=null;stage.classList.remove("jh-dragging");setAngle(active)},{passive:true});
window.addEventListener("keydown",e=>{if(e.altKey&&e.key==="ArrowRight"){e.preventDefault();setAngle(active+1)}if(e.altKey&&e.key==="ArrowLeft"){e.preventDefault();setAngle(active-1)}});
setAngle(active,false);
})();