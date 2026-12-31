/* JÂMES — gesture navigation for holographic function faces */
(()=>{"use strict";
const app=document.querySelector("main.app");
const tabs=[...document.querySelectorAll(".tabs .tab[data-tab]")];
if(!app||tabs.length<2)return;
let active= Math.max(0,tabs.findIndex(t=>t.classList.contains("active")));
let startX=0,startY=0,startAt=0,pointerId=null,locked=false,hintTimer=0;
const hint=document.createElement("div");hint.className="jh-hint";hint.textContent="DESLIZE PARA GIRAR O PAINEL";document.body.append(hint);
function showHint(){hint.classList.add("visible");clearTimeout(hintTimer);hintTimer=setTimeout(()=>hint.classList.remove("visible"),1500)}
function navigate(delta){
 if(locked)return;const next=(active+delta+tabs.length)%tabs.length;if(next===active)return;
 locked=true;active=next;
 app.classList.remove("jh-swipe-active");void app.offsetWidth;app.classList.add("jh-swipe-active");
 const button=tabs[active];button.click();
 const view=document.getElementById(button.dataset.tab);
 if(view){view.classList.remove("jh-enter-left","jh-enter-right");void view.offsetWidth;view.classList.add(delta>0?"jh-enter-right":"jh-enter-left");}
 setTimeout(()=>{app.classList.remove("jh-swipe-active");view?.classList.remove("jh-enter-left","jh-enter-right");locked=false},510);
}
tabs.forEach((tab,i)=>tab.addEventListener("click",()=>{active=i}));
app.addEventListener("pointerdown",e=>{
 if(e.pointerType==="mouse"&&e.button!==0)return;
 if(e.target.closest("button,input,textarea,select,a,[contenteditable=true],.messages,.chat-history-panel"))return;
 startX=e.clientX;startY=e.clientY;startAt=performance.now();pointerId=e.pointerId;
},{passive:true});
app.addEventListener("pointerup",e=>{
 if(pointerId!==e.pointerId)return;pointerId=null;
 const dx=e.clientX-startX,dy=e.clientY-startY,elapsed=performance.now()-startAt;
 if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.2)return;
 if(Math.abs(dx)>85||elapsed<330)navigate(dx<0?1:-1);
},{passive:true});
app.addEventListener("pointercancel",()=>{pointerId=null},{passive:true});
app.addEventListener("keydown",e=>{
 if(e.altKey&&e.key==="ArrowRight"){e.preventDefault();navigate(1)}
 if(e.altKey&&e.key==="ArrowLeft"){e.preventDefault();navigate(-1)}
});
showHint();
})();