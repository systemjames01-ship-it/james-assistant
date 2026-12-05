/* JÂMES 6.1 — interactive personal space */
(()=>{
 "use strict";
 const $=(s,r=document)=>r.querySelector(s);
 const STORE="james_space_notes_v1";
 const POS="james_space_panel_position_v1";
 const chat=$("#chat");
 if(!chat||$("#jamesSpaceDock"))return;
 const dock=document.createElement("nav");
 dock.id="jamesSpaceDock";dock.setAttribute("aria-label","Atalhos do espaço Jâmes");
 dock.innerHTML='<button type="button" data-space="panel" aria-expanded="false">⌘ ESPAÇO</button><button type="button" data-space="note">＋ NOTA</button><button type="button" data-space="projects">⌬ PROJETOS</button><button type="button" data-space="rest" aria-pressed="false">◌ PAUSA</button>';
 const panel=document.createElement("section");
 panel.id="jamesSpacePanel";panel.hidden=true;panel.setAttribute("aria-label","Painel do espaço pessoal");
 panel.innerHTML='<header class="js-space-head" id="jamesSpaceDrag"><b>JÂMES / PERSONAL SPACE</b><button type="button" data-space-close aria-label="Fechar painel">×</button></header><div class="js-space-content"><div class="js-space-status"><article><small>NÚCLEO</small><strong id="jsSpaceCore">—</strong></article><article><small>CONEXÃO</small><strong id="jsSpaceLink">—</strong></article><article><small>PROJETOS LOCAIS</small><strong id="jsSpaceProjects">0</strong></article><article><small>HORÁRIO LOCAL</small><strong id="jsSpaceClock">—</strong></article></div><div class="js-space-section-title">ACESSO DIRETO</div><div class="js-space-shortcuts"><button class="js-space-action" type="button" data-space="chat"><span>01 / COMUNICAÇÃO</span><small>Voltar ao canal neural</small></button><button class="js-space-action" type="button" data-space="lab"><span>02 / LABORATÓRIO</span><small>Projetos e protótipos</small></button><button class="js-space-action" type="button" data-space="web"><span>03 / PESQUISA</span><small>Preparar uma busca web</small></button><button class="js-space-action" type="button" data-space="image"><span>04 / IMAGEM</span><small>Abrir criação visual</small></button></div><div class="js-space-section-title">CAPTURA RÁPIDA</div><div class="js-space-notes"><textarea id="jsSpaceNoteInput" maxlength="3000" placeholder="Registre uma ideia, lembrete ou algo para retomar depois…"></textarea><button class="js-space-action" id="jsSpaceSaveNote" type="button">SALVAR NOTA NESTE DISPOSITIVO</button><div class="js-space-note-list" id="jsSpaceNoteList"></div></div><div class="js-space-foot">Notas e posição deste painel são armazenadas apenas neste navegador. Não são enviadas ao Worker nem sincronizadas entre dispositivos.</div></div>';
 chat.append(dock,panel);
 const readNotes=()=>{try{const v=JSON.parse(localStorage.getItem(STORE)||"[]");return Array.isArray(v)?v:[]}catch{return []}};
 const writeNotes=v=>localStorage.setItem(STORE,JSON.stringify(v.slice(0,60)));
 function renderNotes(){
  const host=$("#jsSpaceNoteList");host.replaceChildren();
  const notes=readNotes();
  if(!notes.length){const empty=document.createElement("p");empty.className="js-space-foot";empty.textContent="Nenhuma nota salva.";host.append(empty);return}
  notes.slice(0,12).forEach(note=>{
   const row=document.createElement("article");row.className="js-space-note";
   const body=document.createElement("p");body.textContent=note.text;
   const del=document.createElement("button");del.type="button";del.textContent="EXCLUIR";del.setAttribute("aria-label","Excluir nota");
   del.addEventListener("click",()=>{writeNotes(readNotes().filter(x=>x.id!==note.id));renderNotes()});
   row.append(body,del);host.append(row);
  });
 }
 function updateStatus(){
  const core=$("#systemState")?.textContent?.trim()||"NÃO CONSULTADO";
  const link=$("#roomConnection")?.textContent?.trim()||$("#networkState")?.textContent?.trim()||"NÃO CONSULTADO";
  const projects=(()=>{try{return JSON.parse(localStorage.getItem("james_stark_projects_v1")||"[]").length}catch{return 0}})();
  $("#jsSpaceCore").textContent=core;
  $("#jsSpaceLink").textContent=link;
  $("#jsSpaceProjects").textContent=String(projects);
  $("#jsSpaceClock").textContent=new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
 }
 function setPanel(open){
  panel.hidden=!open;
  dock.querySelector('[data-space="panel"]').setAttribute("aria-expanded",String(open));
  if(open){updateStatus();renderNotes()}
 }
 function openChat(){document.querySelector('.tab[data-tab="chat"]')?.click()}
 function seedPrompt(value,mode){
  openChat();
  const input=$("#input");if(input){input.value=value;input.focus()}
  if(mode==="web")$("#webSearchToggle")?.click();
  if(mode==="image")$("#imageModeToggle")?.click();
 }
 dock.addEventListener("click",e=>{
  const b=e.target.closest("button[data-space]");if(!b)return;
  const action=b.dataset.space;
  if(action==="panel"){setPanel(panel.hidden);return}
  if(action==="note"){setPanel(true);$("#jsSpaceNoteInput").focus();return}
  if(action==="projects"){document.querySelector('.tab[data-tab="control"]')?.click();setTimeout(()=>$("#starkStudio")?.scrollIntoView({behavior:"smooth",block:"start"}),120);return}
  if(action==="rest"){const active=document.body.classList.toggle("james-rest-mode");b.setAttribute("aria-pressed",String(active));b.textContent=active?"◌ RETOMAR":"◌ PAUSA";return}
 });
 panel.addEventListener("click",e=>{
  if(e.target.closest("[data-space-close]")){setPanel(false);return}
  const b=e.target.closest("button[data-space]");if(!b)return;
  const action=b.dataset.space;
  if(action==="chat"){openChat();setPanel(false)}
  if(action==="lab"){document.querySelector('.tab[data-tab="control"]')?.click();setTimeout(()=>$("#starkStudio")?.scrollIntoView({behavior:"smooth",block:"start"}),120);setPanel(false)}
  if(action==="web"){seedPrompt("Pesquise na web sobre: ","web");setPanel(false);$("#input")?.focus()}
  if(action==="image"){seedPrompt("Crie uma imagem de: ","image");setPanel(false)}
 });
 $("#jsSpaceSaveNote").addEventListener("click",()=>{
  const field=$("#jsSpaceNoteInput");const value=field.value.trim();if(!value){field.focus();return}
  const notes=readNotes();notes.unshift({id:Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,8),text:value,createdAt:new Date().toISOString()});
  writeNotes(notes);field.value="";renderNotes();updateStatus();
 });
 function restorePosition(){
  try{const p=JSON.parse(localStorage.getItem(POS)||"null");if(p&&Number.isFinite(p.left)&&Number.isFinite(p.top)){panel.style.left=Math.max(8,Math.min(innerWidth-panel.offsetWidth-8,p.left))+"px";panel.style.top=Math.max(8,Math.min(innerHeight-90,p.top))+"px";panel.style.right="auto";panel.style.bottom="auto"}}catch{}
 }
 const handle=$("#jamesSpaceDrag");
 let drag=null;
 handle.addEventListener("pointerdown",e=>{
  if(e.target.closest("button")||innerWidth<=600)return;
  const r=panel.getBoundingClientRect();drag={x:e.clientX-r.left,y:e.clientY-r.top};handle.setPointerCapture(e.pointerId);
 });
 handle.addEventListener("pointermove",e=>{
  if(!drag)return;
  const left=Math.max(8,Math.min(innerWidth-panel.offsetWidth-8,e.clientX-drag.x));
  const top=Math.max(8,Math.min(innerHeight-panel.offsetHeight-8,e.clientY-drag.y));
  panel.style.left=left+"px";panel.style.top=top+"px";panel.style.right="auto";panel.style.bottom="auto";
 });
 const stopDrag=()=>{if(!drag)return;drag=null;const r=panel.getBoundingClientRect();localStorage.setItem(POS,JSON.stringify({left:r.left,top:r.top}))};
 handle.addEventListener("pointerup",stopDrag);handle.addEventListener("pointercancel",stopDrag);
 document.addEventListener("keydown",e=>{if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==="j"){e.preventDefault();setPanel(panel.hidden)}if(e.key==="Escape"&&!panel.hidden)setPanel(false)});
 window.addEventListener("resize",()=>{if(!panel.hidden&&innerWidth<=600){panel.style.left="";panel.style.top="";panel.style.right="10px";panel.style.bottom="75px"}});
 setInterval(updateStatus,15000);
 restorePosition();updateStatus();renderNotes();
})();
