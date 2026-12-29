/* Jâmes City Camera Wall — public snapshots and explicitly authorized feeds. */
(()=> {
 "use strict";
 const KEY="james_city_camera_sources_v1";
 const REFRESH_MS=120000;
 const MAX_CAMERAS=30;
 const $=(root,selector)=>selector?root.querySelector(selector):document.querySelector(root);
 const safeUrl=value=>{
  try{const url=new URL(String(value||"").trim());return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password?url.href:""}catch{return ""}
 };
 const load=()=>{try{const value=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(value)?value.filter(item=>item&&typeof item==="object").slice(0,MAX_CAMERAS):[]}catch{return []}};
 const save=items=>localStorage.setItem(KEY,JSON.stringify(items.slice(0,MAX_CAMERAS)));
 const make=(tag,className,text)=>{
  const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;
 };
 function mount(panel){
  if(panel.dataset.cityMonitorMounted==="1")return;
  const wall=$(panel,".james-command-camera-wall");if(!wall)return;
  panel.dataset.cityMonitorMounted="1";
  const section=make("section","james-city-monitor");
  section.innerHTML='<div class="james-city-monitor-head"><div><b>MONITORAMENTO URBANO · CAMPO ALEGRE DE LOURDES</b><small>FONTES PÚBLICAS OU COMPARTILHADAS COM AUTORIZAÇÃO · IMAGENS HTTP(S)</small></div><span id="jamesCityCameraCount">0 CÂMERAS</span></div><p class="james-city-monitor-note">Adicione o endereço público de uma imagem JPEG/PNG atualizada pela câmera. O mural salva os cadastros neste aparelho e tenta atualizar a imagem a cada 2 minutos enquanto a central estiver aberta. Uma imagem só será marcada como atual após carregar com sucesso; o horário é da última captura recebida pelo navegador, não um relógio da câmera.</p><form id="jamesCityCameraForm" class="james-city-camera-form"><input id="jamesCityCameraName" maxlength="80" placeholder="Nome da câmera (ex.: Praça central)" required><input id="jamesCityCameraLocation" maxlength="120" placeholder="Local / bairro / povoado" required><input id="jamesCityCameraImageUrl" type="url" inputmode="url" placeholder="URL pública da imagem JPEG/PNG (https://…)" required><input id="jamesCityCameraSourceUrl" type="url" inputmode="url" placeholder="Página da fonte ou operador (opcional)"><button type="submit">＋ ADICIONAR AO MURAL</button></form><div class="james-city-camera-toolbar"><span id="jamesCityCameraStatus" role="status">Nenhuma fonte cadastrada. Adicione uma câmera pública ou compartilhada com autorização.</span><button id="jamesCityCameraRefresh" type="button">ATUALIZAR TODAS</button></div><div id="jamesCityCameraGrid" class="james-city-camera-grid"></div><small class="james-city-camera-foot">Compatível com imagens HTTP/HTTPS acessíveis pelo navegador. URLs RTSP/ONVIF, câmeras protegidas por senha e redes privadas não funcionam diretamente nesta página; exigem integração autorizada com NVR/gateway no servidor. Não cadastre links privados nem credenciais aqui.</small>';
  wall.append(section);
  const form=$("#jamesCityCameraForm",section),grid=$("#jamesCityCameraGrid",section),status=$("#jamesCityCameraStatus",section),count=$("#jamesCityCameraCount",section);
  let items=load(),timer=null,refreshing=false;
  const formatDate=value=>value?new Date(value).toLocaleString("pt-BR"):"Ainda não recebida";
  function updateCount(){count.textContent=items.length+" CÂMERA(S) CADASTRADA(S)"}
  function render(){
   grid.replaceChildren();updateCount();
   if(!items.length){grid.append(make("p","james-city-camera-empty","O mural está vazio. Cadastre uma URL pública de imagem ou aguarde uma fonte autorizada."));return}
   items.forEach(item=>{
    const card=make("article","james-city-camera-card");card.dataset.cameraId=item.id;
    const head=make("div","james-city-camera-card-head");head.append(make("b","",item.name),make("small","",item.location));card.append(head);
    const img=make("img","james-city-camera-image");img.alt="Imagem da câmera "+item.name;img.loading="lazy";img.referrerPolicy="no-referrer";img.dataset.imageUrl=item.imageUrl;
    if(item.lastImageAt)img.dataset.lastImageAt=item.lastImageAt;
    img.addEventListener("load",()=>{const at=new Date().toISOString();item.lastImageAt=at;item.lastStatus="ok";item.lastError="";const stamp=$(card,".james-city-camera-stamp");if(stamp)stamp.textContent="Imagem recebida: "+formatDate(at)+" · captura atualizada";save(items);});
    img.addEventListener("error",()=>{item.lastStatus="error";item.lastError="Imagem não carregou nesta atualização.";const stamp=$(card,".james-city-camera-stamp");if(stamp)stamp.textContent="Falha ao carregar · última imagem recebida: "+formatDate(item.lastImageAt);save(items);});
    card.append(img);
    const stamp=make("small","james-city-camera-stamp",item.lastImageAt?"Última imagem recebida: "+formatDate(item.lastImageAt):"Aguardando primeira imagem");card.append(stamp);
    const actions=make("div","james-city-camera-actions");
    const refresh=make("button","","ATUALIZAR");refresh.type="button";refresh.addEventListener("click",()=>loadOne(item,card,true));actions.append(refresh);
    if(item.sourceUrl){const source=make("a","","FONTE ↗");source.href=item.sourceUrl;source.target="_blank";source.rel="noopener noreferrer";actions.append(source)}
    const analyze=make("button","","ANALISAR COM JÂMES");analyze.type="button";analyze.addEventListener("click",async()=>{
     analyze.disabled=true;analyze.textContent="PREPARANDO…";
     try{
      const response=await fetch(imageUrl(item),{cache:"no-store",mode:"cors",credentials:"omit"});
      if(!response.ok)throw new Error("A fonte não liberou a leitura da imagem (HTTP "+response.status+").");
      const blob=await response.blob();
      if(!/^image\/(jpeg|png|webp)$/.test(blob.type)||blob.size>5*1024*1024)throw new Error("A imagem precisa ser JPG, PNG ou WebP de até 5 MB.");
      const file=new File([blob],(item.name||"camera").replace(/[^a-z0-9_-]+/gi,"-").slice(0,45)+".jpg",{type:blob.type});
      const transfer=new DataTransfer();transfer.items.add(file);$("#attachments").files=transfer.files;
      $("#input").value="Jâmes, analise esta imagem da câmera "+item.name+" em "+item.location+". Descreva somente o que está visível, informe limitações e não identifique pessoas.";
      renderAttachmentPreviews();panel.classList.remove("open");
      document.querySelector('.tab[data-tab="chat"]')?.click();
      $("#form").requestSubmit();
     }catch(error){status.textContent="Não foi possível enviar a imagem para análise: "+error.message+" A fonte pode bloquear leitura externa (CORS)."}
     finally{analyze.disabled=false;analyze.textContent="ANALISAR COM JÂMES"}
    });actions.append(analyze);
    const remove=make("button","james-city-camera-remove","REMOVER");remove.type="button";remove.addEventListener("click",()=>{items=items.filter(entry=>entry.id!==item.id);save(items);render();status.textContent="Fonte removida deste aparelho."});actions.append(remove);
    card.append(actions);grid.append(card);
    if(item.lastStatus==="error")stamp.textContent="Falha na última carga · última imagem recebida: "+formatDate(item.lastImageAt);
    else if(item.lastImageAt)stamp.textContent="Última imagem recebida: "+formatDate(item.lastImageAt);
    else stamp.textContent="Aguardando primeira imagem";
    loadOne(item,card,false);
   });
  }
  function imageUrl(item){const url=new URL(item.imageUrl);url.searchParams.set("_james_refresh",String(Date.now()));return url.href}
  function loadOne(item,card,manual){
   const img=$(card,"img");if(!img)return;
   if(manual)status.textContent="Atualizando "+item.name+"…";
   img.src=imageUrl(item);
  }
  async function refreshAll(){
   if(refreshing)return;refreshing=true;
   try{items.forEach(item=>{const card=grid.querySelector('[data-camera-id="'+CSS.escape(item.id)+'"]');if(card)loadOne(item,card,false)});status.textContent="Solicitação de atualização enviada para "+items.length+" fonte(s). O resultado aparece em cada cartão."}
   finally{refreshing=false}
  }
  form.addEventListener("submit",event=>{
   event.preventDefault();
   const name=$("#jamesCityCameraName",section).value.trim(),location=$("#jamesCityCameraLocation",section).value.trim();
   const imageUrlValue=safeUrl($("#jamesCityCameraImageUrl",section).value),sourceInput=$("#jamesCityCameraSourceUrl",section).value.trim(),sourceUrl=sourceInput?safeUrl(sourceInput):"";
   if(!name||!location||!imageUrlValue){status.textContent="Preencha nome, local e uma URL HTTP/HTTPS válida para a imagem.";return}
   if(sourceInput&&!sourceUrl){status.textContent="A URL da fonte deve usar HTTP ou HTTPS.";return}
   if(items.length>=MAX_CAMERAS){status.textContent="Limite de "+MAX_CAMERAS+" fontes neste aparelho.";return}
   items.unshift({id:crypto.randomUUID(),name,location,imageUrl:imageUrlValue,sourceUrl,createdAt:new Date().toISOString(),lastImageAt:null,lastStatus:"pending"});
   save(items);form.reset();render();status.textContent="Câmera adicionada. Aguardando confirmação da primeira imagem.";
  });
  $("#jamesCityCameraRefresh",section).addEventListener("click",refreshAll);
  render();
  timer=setInterval(()=>{if(panel.classList.contains("open"))refreshAll()},REFRESH_MS);

  panel._cityCameraRefresh=refreshAll;
 }
 const observer=new MutationObserver(()=>{const panel=document.querySelector("#jamesWebcamsPanel");if(panel)mount(panel)});
 observer.observe(document.documentElement,{childList:true,subtree:true});
 const existing=document.querySelector("#jamesWebcamsPanel");if(existing)mount(existing);
})();
