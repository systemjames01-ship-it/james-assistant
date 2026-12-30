/* JÂMES — bind holographic core behavior to real interface state. */
(()=>{
 const core=document.querySelector("#core .arc-hologram");
 if(!core)return;
 const watched=["#coreMode","#avatarState","#systemState","#liveText"];
 const nodes=watched.map(s=>document.querySelector(s)).filter(Boolean);
 const read=()=>{
  const values=nodes.map(n=>(n.textContent||"").toLowerCase()).join(" ");
  core.classList.toggle("core-active",/active|online|ouvindo|listening|conectado/.test(values));
  core.classList.toggle("core-busy",/processando|pensando|executando|analisando|gerando/.test(values));
  core.classList.toggle("core-listening",/ouvindo|listening/.test(values));
  core.setAttribute("aria-label",core.classList.contains("core-busy")?"Núcleo Jâmes processando uma solicitação":core.classList.contains("core-listening")?"Núcleo Jâmes em escuta":"Núcleo Jâmes");
 };
 const observer=new MutationObserver(read);
 nodes.forEach(node=>observer.observe(node,{childList:true,characterData:true,subtree:true}));
 read();
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)read()});
})();
