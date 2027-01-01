/* JÂMES — interactive 3D holographic mechanical workbench.
   Conceptual assembly only: not manufacturer CAD or a validated engineering simulator. */
(()=>{"use strict";
const viewport=document.getElementById("simViewport"),domain=document.getElementById("simDomain");
if(!viewport||!domain)return;
let T,renderer,scene,camera,root,parts={},exploded=false,zoom=8.4,raf=0;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
const palette={cyan:0x50dcff,ice:0xd9fbff,blue:0x148fca,dark:0x082638,glass:0x55dfff};
const material=(color,opacity=.72,emissive=0x0b6b91)=>new T.MeshStandardMaterial({color,metalness:.35,roughness:.32,transparent:true,opacity,emissive,emissiveIntensity:.48,depthWrite:false});
function group(name,offset=[0,0,0]){const g=new T.Group();g.name=name;g.position.set(...offset);root.add(g);parts[name]=g;return g}
function box(parent,w,h,d,mat,x=0,y=0,z=0){const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);parent.add(o);return o}
function cyl(parent,r1,r2,h,mat,x=0,y=0,z=0,segments=32){const o=new T.Mesh(new T.CylinderGeometry(r1,r2,h,segments),mat);o.position.set(x,y,z);parent.add(o);return o}
function tube(parent,r,t,mat,x,y,z,axis="x"){const o=new T.Mesh(new T.TorusGeometry(r,t,10,56),mat);if(axis==="x")o.rotation.y=Math.PI/2;if(axis==="y")o.rotation.x=Math.PI/2;o.position.set(x,y,z);parent.add(o);return o}
function makeEngine(){
 if(!T||!root)return;
 Object.values(parts).forEach(g=>root.remove(g));parts={};
 const alloy=material(palette.ice,.66,0x174f69),blockMat=material(palette.blue,.48,0x087ca5),bright=material(palette.cyan,.86,0x19b9ed),dark=material(palette.dark,.82,0x06334a),glass=material(palette.cyan,.18,0x138eb4);
 const block=group("Bloco do motor");box(block,3.15,1.15,1.28,blockMat,0,0,0);box(block,3.3,.16,1.38,alloy,0,.64,0);box(block,3.3,.15,1.38,alloy,0,-.64,0);
 for(let i=0;i<4;i++){const x=-1.08+i*.72;const bore=cyl(block,.25,.25,.9,glass,x,.04,0);bore.rotation.z=Math.PI/2;tube(block,.27,.025,bright,x,.64,0,"y");}
 const head=group("Cabeçote",[0,1.0,0]);box(head,3.35,.48,1.42,alloy);box(head,3.42,.08,1.48,bright,0,.25,0);
 for(let i=0;i<4;i++){const x=-1.08+i*.72;for(let j=-1;j<=1;j+=2){cyl(head,.075,.075,.22,bright,x,.37,j*.38);}}
 const sump=group("Cárter",[0,-1.0,0]);box(sump,2.65,.42,1.1,dark);box(sump,2.3,.07,.9,bright,0,-.24,0);
 const crank=group("Virabrequim",[0,-.05,0]);const shaft=cyl(crank,.12,.12,3.2,bright);shaft.rotation.z=Math.PI/2;
 for(let i=0;i<4;i++){const x=-1.08+i*.72;const web=box(crank,.18,.62,.16,alloy,x,-.05,0);web.rotation.z=i%2?.35:-.35;const pin=cyl(crank,.1,.1,.3,bright,x,-.2,0);pin.rotation.z=Math.PI/2;}
 const pistons=group("Pistões e bielas");for(let i=0;i<4;i++){const x=-1.08+i*.72;const p=cyl(pistons,.205,.205,.24,alloy,x,.05,0);p.rotation.x=Math.PI/2;const rod=box(pistons,.09,.58,.09,bright,x,-.28,0);rod.rotation.z=(i%2?.18:-.18);}
 const intake=group("Coletor de admissão",[0,1.5,.9]);box(intake,2.8,.25,.28,bright);for(let i=0;i<4;i++){const x=-1.05+i*.7;const pipe=cyl(intake,.09,.09,.48,glass,x,-.28,0);pipe.rotation.x=Math.PI/2;}
 const exhaust=group("Coletor de escape",[0,.9,-.92]);box(exhaust,2.6,.18,.2,alloy);for(let i=0;i<4;i++){const x=-1.05+i*.7;const pipe=cyl(exhaust,.085,.085,.45,bright,x,-.25,0);pipe.rotation.x=Math.PI/2;}
 const timing=group("Distribuição e tampa",[1.75,.1,0]);box(timing,.28,1.35,1.34,alloy);for(let i=0;i<2;i++){const gear=cyl(timing,.27,.27,.12,bright,0,.36-i*.72,.72);gear.rotation.x=Math.PI/2;tube(timing,.2,.025,glass,0,.36-i*.72,.8);}
 const alternator=group("Alternador",[-1.95,-.15,.55]);cyl(alternator,.32,.32,.38,alloy).rotation.z=Math.PI/2;tube(alternator,.25,.04,bright,0,0,.22);
 const starter=group("Motor de partida",[1.85,-.52,.58]);cyl(starter,.17,.17,.55,bright).rotation.z=Math.PI/2;
 const mounts=group("Suportes e fixações");for(const x of [-1.35,1.35])box(mounts,.18,.3,.8,alloy,x,-.78,0);
 const names=Object.keys(parts);renderPartControls(names);
}
function renderPartControls(names){
 let panel=viewport.querySelector(".jh-lab-inspector");if(!panel){panel=document.createElement("div");panel.className="jh-lab-inspector";panel.innerHTML='<div class="jh-lab-inspector-head"><b>COMPONENTES / VISIBILIDADE</b><button type="button" data-explode>EXPLODIR</button></div><div class="jh-lab-part-list"></div>';viewport.append(panel);panel.querySelector("[data-explode]").addEventListener("click",()=>{exploded=!exploded;panel.querySelector("[data-explode]").textContent=exploded?"RECOMPOR":"EXPLODIR";applyExplode()})}
 const list=panel.querySelector(".jh-lab-part-list");list.replaceChildren();
 names.forEach(name=>{const b=document.createElement("button");b.type="button";b.textContent=name;b.className="jh-part-toggle is-on";b.addEventListener("click",()=>{const visible=!parts[name].visible;parts[name].visible=visible;b.classList.toggle("is-on",visible)});list.append(b)});
}
function applyExplode(){Object.entries(parts).forEach(([name,g],i)=>{const p=g.userData.base||g.position.clone();g.userData.base=p;if(!exploded){g.position.copy(p);return}const angle=i*2.399;g.position.set(p.x+Math.cos(angle)*(.24+(i%3)*.08),p.y+Math.sin(angle)*(.28+(i%2)*.12),p.z+((i%2)?-.38:.38))})}
function frame(){raf=requestAnimationFrame(frame);if(document.hidden||!renderer)return;if(!reduced&&!dragging)root.rotation.y+=.0012;renderer.render(scene,camera)}
let dragging=false,lastX=0,lastY=0;
function setupControls(canvas){
 canvas.addEventListener("pointerdown",e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener("pointermove",e=>{if(!dragging)return;root.rotation.y+=(e.clientX-lastX)*.008;root.rotation.x+=(e.clientY-lastY)*.006;lastX=e.clientX;lastY=e.clientY});
 const end=()=>dragging=false;canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);
 canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(5.2,Math.min(12,zoom+Math.sign(e.deltaY)*.45));camera.position.z=zoom},{passive:false});
}
async function boot(){
 try{
 T=await import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js");
 scene=new T.Scene();camera=new T.PerspectiveCamera(36,1,.1,80);camera.position.set(0,.2,zoom);
 renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.domElement.className="jh-lab-canvas";renderer.domElement.setAttribute("aria-label","Modelo holográfico tridimensional interativo de um motor conceitual de quatro cilindros");
 const old=viewport.querySelector(".sim-cube");if(old)old.hidden=true;const grid=viewport.querySelector(".sim-grid");if(grid)grid.style.opacity=".2";
 viewport.prepend(renderer.domElement);const hemi=new T.HemisphereLight(0xc9f8ff,0x052033,2.2);scene.add(hemi);const key=new T.DirectionalLight(0x9ceeff,2.6);key.position.set(-4,5,6);scene.add(key);const point=new T.PointLight(0x24caff,22,10);point.position.set(0,1,3);scene.add(point);
 root=new T.Group();scene.add(root);makeEngine();
 const resize=()=>{const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)};new ResizeObserver(resize).observe(viewport);resize();setupControls(renderer.domElement);frame();
 const note=document.createElement("div");note.className="jh-lab-model-note";note.textContent="MODELO CONCEITUAL · 4 CILINDROS · NÃO É CAD OFICIAL DO ONIX";viewport.append(note);
 }catch(error){console.warn("Jâmes 3D lab unavailable",error);const msg=document.createElement("div");msg.className="jh-lab-fallback";msg.textContent="Visualização 3D indisponível neste navegador. O relatório e as variáveis continuam acessíveis.";viewport.append(msg)}
}
domain.addEventListener("change",()=>{if(domain.value==="automotive"&&T)makeEngine()});
boot();
window.addEventListener("beforeunload",()=>cancelAnimationFrame(raf),{once:true});
})();