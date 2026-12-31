/* JÂMES — real 3D rotating three-face holographic deck */
(()=>{"use strict";
const app=document.querySelector("main.app"),tabs=[...document.querySelectorAll(".tabs .tab[data-tab]")];
if(!app||tabs.length!==3)return;
const faces=tabs.map(t=>document.getElementById(t.dataset.tab));
if(faces.some(x=>!x)||faces.some(x=>x.parentElement!==app))return;
const stage=document.createElement("div");stage.className="jh-prism-stage";
const prism=document.createElement("div");prism.className="jh-prism";
app.insertBefore(stage,faces[0]);stage.append(prism);
faces.forEach(face=>prism.append(face));
let active=Math.max(0,tabs.findIndex(t=>t.classList.contains("active"))),angle=-active*120,drag=null,locked=false;
let hint=document.createElement("div");hint.className="jh-hint";hint.textContent="DESLIZE HORIZONTALMENTE PARA GIRAR O PAINEL 3D";stage.after(hint);
function size(){const width=stage.clientWidth||app.clientWidth||320,depth=width/(2*Math.tan(Math.PI/3));prism.style.setProperty("--jh-depth",depth+"px");const face=faces[active];if(face){const h=Math.max(face.scrollHeight,240);stage.style.height=h+"px";prism.style.height=h+"px";faces.forEach(f=>f.style.height=h+"px")}}
function setAngle(index,animate=true){active=(index+3)%3;angle=-active*120;if(!animate)prism.style.transition="none";else prism.style.removeProperty("transition");prism.style.transform="rotateY("+angle+"deg)";tabs.forEach((t,i)=>{t.classList.toggle("active",i===active);t.setAttribute("aria-selected",String(i===active));faces[i].setAttribute("aria-hidden",String(i!==active));faces[i].hidden=false;faces[i].classList.toggle("active",i===active)});size();if(animate){stage.classList.remove("jh-turning");void stage.offsetWidth;stage.classList.add("jh-turning");setTimeout(()=>stage.classList.remove("jh-turning"),760)}}
function go(delta){if(locked)return;locked=true;setAngle(active+delta);setTimeout(()=>locked=false,760)}
tabs.forEach((t,i)=>t.addEventListener("click",()=>{if(i===active)return;setAngle(i)}));
let startX=0,startY=0,startTime=0,startAngle=0;
stage.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;if(e.target.closest("button,input,textarea,select,a,[contenteditable=true],.messages,.chat-history-panel"))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX};startX=e.clientX;startY=e.clientY;startTime=performance.now();startAngle=angle;stage.classList.add("jh-dragging");stage.setPointerCapture?.(e.pointerId)},{passive:true});
stage.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-startX,dy=e.clientY-startY;if(Math.abs(dx)>Math.abs(dy)*1.15){const width=Math.max(260,stage.clientWidth);prism.style.transform="rotateY("+(startAngle+dx/width*120)+"deg)";drag.last=e.clientX}},{passive:true});
function finish(e){if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-startX,dy=e.clientY-startY,elapsed=performance.now()-startTime;stage.classList.remove("jh-dragging");drag=null;if(Math.abs(dx)>Math.max(34,Math.abs(dy)*1.15)){const delta=(Math.abs(dx)>stage.clientWidth*.28||elapsed<280)?(dx<0?1:-1):Math.round(-dx/stage.clientWidth*3);setAngle(active+(delta|| (dx<0?1:-1)))}else setAngle(active)}
stage.addEventListener("pointerup",finish,{passive:true});stage.addEventListener("pointercancel",()=>{drag=null;stage.classList.remove("jh-dragging");setAngle(active)},{passive:true});
app.addEventListener("keydown",e=>{if(e.altKey&&e.key==="ArrowRight"){e.preventDefault();go(1)}if(e.altKey&&e.key==="ArrowLeft"){e.preventDefault();go(-1)}});
if("ResizeObserver"in window)new ResizeObserver(size).observe(stage);window.addEventListener("resize",size,{passive:true});
setAngle(active,false);requestAnimationFrame(()=>setAngle(active,false));
})();