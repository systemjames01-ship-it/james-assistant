const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const API=localStorage.getItem("james_api")||"https://james-ai.systemjames01.workers.dev";
let on=false,stream=null,rec=null,voiceMode=false,recognitionActive=false,restartTimer=null,startedAt=null,session=localStorage.getItem("james_session")||("james_"+crypto.randomUUID());
localStorage.setItem("james_session",session);
const msgs=$("#messages");
const CHAT_KEY="james_chat_v4";
let chat=JSON.parse(localStorage.getItem(CHAT_KEY)||"[]");
let busy=false;
let webSearchMode=false,imageMode=false;
let healthTimer=null;
let lastHealth=0;
let lastProactiveCheck=0;
const PROACTIVE_SEEN_KEY="james_proactive_seen_v1";
let proactiveSeen=(()=>{try{return JSON.parse(localStorage.getItem(PROACTIVE_SEEN_KEY)||"{}")}catch{return {}}})();
let speechQueue=[],speechActive=false;
function formatMessage(value){
  const escapeHtml=text=>String(text).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const parts=String(value||"").split(/\x60{3}([\w+-]*)\n([\s\S]*?)\x60{3}/g);
  let html="";
  for(let i=0;i<parts.length;){
    if(i%3===1){html+="<pre><code>"+escapeHtml(parts[i+1]||"")+"</code></pre>";i+=3;continue}
    let prose=escapeHtml(parts[i]||"");
    prose=prose.replace(/\x60([^\x60]+)\x60/g,"<code>$1</code>");
    prose=prose.replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>");
    prose=prose.replace(/\*(.+?)\*/g,"<em>$1</em>");
    prose=prose.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    html+=prose.replace(/\n/g,"<br>");i++;
  }
  return html;
}
function add(t,w="bot",save=true){
  const d=document.createElement("div"); d.className="msg "+w; d.innerHTML=formatMessage(t);
  msgs.appendChild(d); msgs.scrollTop=msgs.scrollHeight;
  if(save){chat.push({role:w==="user"?"user":"model",text:t});chat=chat.slice(-40);localStorage.setItem(CHAT_KEY,JSON.stringify(chat))}
}
function renderChat(){
  msgs.innerHTML="";
  if(!chat.length)return
  chat.forEach(x=>add(x.text,x.role==="user"?"user":"bot",false));
}
renderChat();
let pendingMessageDraft=null;
function ensureMessageReviewDialog(){
  if($("#messageReviewDialog"))return;
  const style=document.createElement("style");
  style.id="messageReviewStyles";
  style.textContent=`
    #messageReviewDialog{width:min(92vw,680px);max-height:88vh;overflow:auto;border:1px solid rgba(76,190,255,.55);border-radius:18px;background:linear-gradient(145deg,#07182b,#06101e);color:#e8f7ff;padding:22px;box-shadow:0 0 38px rgba(0,164,255,.22)}
    #messageReviewDialog::backdrop{background:rgba(0,5,14,.78);backdrop-filter:blur(5px)}
    #messageReviewDialog h2{margin:0 0 8px;color:#9ce6ff;font-size:1.08rem;letter-spacing:.08em}
    #messageReviewDialog .message-review-meta{color:#9bbbd0;font-size:.86rem;margin:0 0 12px}
    #messageReviewDialog .message-review-warning{border-left:3px solid #42bfff;padding:9px 11px;background:rgba(35,143,205,.1);font-size:.82rem;line-height:1.45;margin:12px 0}
    #messageReviewDialog textarea{box-sizing:border-box;width:100%;min-height:220px;resize:vertical;border:1px solid rgba(104,188,231,.35);border-radius:12px;background:#030c17;color:#eaf8ff;padding:13px;font:inherit;line-height:1.5}
    #messageReviewDialog textarea:focus{outline:2px solid #43bfff}
    #messageReviewDialog .message-review-actions{display:flex;gap:9px;justify-content:flex-end;flex-wrap:wrap;margin-top:15px}
    #messageReviewDialog button{border:1px solid rgba(92,190,245,.5);border-radius:10px;padding:11px 16px;background:#102c43;color:#eaf8ff;font-weight:700}
    #messageReviewDialog button[data-primary="true"]{background:#087bb8;border-color:#42c5ff}
    #messageReviewDialog button:disabled{opacity:.55}
  `;
  document.head.append(style);
  const dialog=document.createElement("dialog");
  dialog.id="messageReviewDialog";
  dialog.innerHTML='<h2>REVISAR MENSAGEM</h2><p class="message-review-meta" id="messageReviewRecipient"></p><textarea id="messageReviewText" aria-label="Mensagem para revisar" readonly></textarea><p class="message-review-warning" id="messageReviewPrivacy">Revise o conteúdo antes de continuar. Não inclua dados pessoais se deseja usar um canal anônimo. O canal oficial pode aplicar suas próprias regras de privacidade.</p><label id="whatsappOwnerTokenRow" hidden style="display:block;margin-top:12px;color:#bfeaff;font-size:.85rem">CHAVE DE AUTORIZAÇÃO DO PROPRIETÁRIO<input id="whatsappOwnerToken" type="password" autocomplete="current-password" placeholder="Token configurado no Worker" style="box-sizing:border-box;width:100%;margin-top:6px;padding:12px;border-radius:10px;background:#030c17;color:#eaf8ff;border:1px solid rgba(104,188,231,.35)"></label><p id="whatsappSendStatus" class="message-review-meta" role="status"></p><div class="message-review-actions"><button type="button" id="messageReviewCancel">CANCELAR</button><button type="button" id="messageReviewEdit">EDITAR</button><button type="button" id="messageReviewSend" data-primary="true">ENVIAR</button></div>';
  document.body.append(dialog);
  $("#messageReviewCancel").onclick=()=>{pendingMessageDraft=null;dialog.close();add("Envio cancelado. Nenhuma mensagem foi encaminhada.","bot");};
  $("#messageReviewEdit").onclick=()=>{const field=$("#messageReviewText");field.readOnly=false;field.focus();field.setSelectionRange(field.value.length,field.value.length);};
  $("#messageReviewSend").onclick=()=>{
    if(!pendingMessageDraft)return;
    const message=$("#messageReviewText").value.trim();
    if(!message){$("#messageReviewText").focus();return;}
    const destination=pendingMessageDraft.url;
    const label=pendingMessageDraft.label;
    const button=$("#messageReviewSend");
    button.disabled=true;
    if(pendingMessageDraft.whatsapp){
      const ownerToken=$("#whatsappOwnerToken").value.trim();
      if(!ownerToken){button.disabled=false;$("#whatsappSendStatus").textContent="Informe a chave de autorização configurada nos segredos do Worker.";return;}
      $("#whatsappSendStatus").textContent="Enviando para as duas contas...";
      Promise.all(pendingMessageDraft.recipientKeys.map(async recipientKey=>{
        const response=await fetch(API+"?action=whatsapp-send",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+ownerToken},body:JSON.stringify({recipientKey,message}),cache:"no-store"});
        const data=await response.json().catch(()=>({}));
        return {recipientKey,ok:response.ok&&data.accepted===true,data};
      })).then(results=>{
        const accepted=results.filter(item=>item.ok);
        const failed=results.filter(item=>!item.ok);
        if(accepted.length)pendingMessageDraft.recipientKeys=failed.map(item=>item.recipientKey);
        if(!failed.length){
          dialog.close();pendingMessageDraft=null;$("#whatsappOwnerToken").value="";button.disabled=false;
          add("A Meta aceitou as duas solicitações de envio pelo WhatsApp. Confira a chegada nas duas contas; aceitação pela API ainda não é confirmação de entrega.","bot");
          $("#liveText").textContent="Duas mensagens aceitas pela API do WhatsApp.";
          return;
        }
        button.disabled=false;
        const reason=failed.map(item=>item.data.error||item.data.errorCode||"falha sem detalhes").join(" · ");
        $("#whatsappSendStatus").textContent=(accepted.length?accepted.length+" envio(s) aceito(s); não serão repetidos. ":"")+"Falha: "+reason;
        if(accepted.length)add("A Meta aceitou "+accepted.length+" envio(s). O Jâmes não repetirá esse envio; somente o destinatário que falhou poderá ser tentado novamente.","bot");
      }).catch(error=>{button.disabled=false;$("#whatsappSendStatus").textContent="Falha de conexão: "+(error?.message||"tente novamente.");});
      return;
    }
    if(destination){const link=document.createElement("a");link.href=destination;link.target="_blank";link.rel="noopener noreferrer";link.click();}
    const finish=(message)=>{dialog.close();pendingMessageDraft=null;button.disabled=false;add(message+" **A entrega deve ser confirmada no aplicativo ou canal escolhido.**","bot");$("#liveText").textContent="A mensagem foi preparada para compartilhamento; confirme a entrega no destino.";};
    if(destination){
      const copied=navigator.clipboard?.writeText(message).then(()=>true).catch(()=>false)||Promise.resolve(false);
      copied.then(ok=>finish((ok?"Mensagem copiada. ":"Não foi possível copiar automaticamente. ")+"Canal oficial aberto: "+label+". Cole o texto no formulário e conclua o envio por lá. **O Jâmes não confirmou protocolo nem envio ao órgão.**"));
    }else if(navigator.share){
      navigator.share({title:"Mensagem preparada pelo Jâmes",text:message}).then(()=>finish("Compartilhamento concluído pelo sistema. Verifique se o aplicativo de destino realmente enviou a mensagem.")).catch(error=>{button.disabled=false;if(error?.name==="AbortError"){$("#liveText").textContent="Compartilhamento cancelado; mensagem não enviada.";}else{navigator.clipboard?.writeText(message).then(()=>finish("Mensagem copiada para compartilhamento manual." )).catch(()=>finish("Não foi possível abrir o compartilhamento nem copiar o texto."));}});
    }else{
      const copied=navigator.clipboard?.writeText(message).then(()=>true).catch(()=>false)||Promise.resolve(false);
      copied.then(ok=>finish(ok?"Mensagem copiada. Cole-a no aplicativo do destinatário e confirme o envio.":"Não foi possível copiar. Selecione e copie o texto manualmente."));
    }
  };
}
function reviewMessageDraft({label,url,text,anonymous=true,whatsapp=false,recipientKeys=[]}){
  ensureMessageReviewDialog();
  pendingMessageDraft={label,url,anonymous,whatsapp,recipientKeys};
  $("#messageReviewRecipient").textContent="DESTINATÁRIO: "+label+(anonymous?" · MODO SEM IDENTIFICAÇÃO":"");
  $("#messageReviewText").value=text;
  $("#messageReviewText").readOnly=true;
  $("#messageReviewPrivacy").textContent=whatsapp
    ?"Envio pela API oficial da Meta. As duas contas precisam ter iniciado uma conversa com o número comercial do Jâmes nas últimas 24 horas. A API pode aceitar o pedido sem confirmar a entrega final."
    :anonymous
      ?"O texto não inclui nome, telefone ou endereço do comunicante. Isso não garante anonimato absoluto do aparelho ou da conexão; confira as regras do canal oficial."
      :"Confira os dados pessoais e o destinatário antes de enviar.";
  $("#whatsappOwnerTokenRow").hidden=!whatsapp;
  $("#whatsappOwnerTokenRow").style.display=whatsapp?"block":"none";
  $("#whatsappOwnerToken").value="";
  $("#whatsappSendStatus").textContent="";
  $("#messageReviewSend").disabled=false;
  $("#messageReviewDialog").showModal();
  $("#liveText").textContent="Mensagem pronta para revisão.";
}
let avatarModeTimer=null;
function setAvatarMode(mode="idle",label="AGUARDANDO"){
 const avatar=$("#core .arc-reactor.arc-hologram"),state=$("#avatarState");
 if(!avatar)return;
 avatar.classList.remove("is-listening","is-thinking","is-speaking");
 if(mode!=="idle")avatar.classList.add("is-"+mode);
 if(state)state.textContent=label;
}
function pulseAvatarResponse(){
 setAvatarMode("speaking","RESPONDENDO");
 clearTimeout(avatarModeTimer);
 avatarModeTimer=setTimeout(()=>{if(!speechActive&&!busy)setAvatarMode(voiceMode?"listening":"idle",voiceMode?"OUVINDO":"AGUARDANDO")},1100);
}
function speak(t){return new Promise(resolve=>{if(!("speechSynthesis"in window)){resolve();return}speechQueue=[];speechActive=false;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="pt-BR";u.rate=.98;u.onstart=()=>setAvatarMode("speaking","FALANDO");u.onend=()=>{setAvatarMode(voiceMode?"listening":"idle",voiceMode?"OUVINDO":"AGUARDANDO");resolve()};u.onerror=()=>{setAvatarMode(voiceMode?"listening":"idle",voiceMode?"OUVINDO":"AGUARDANDO");resolve()};speechSynthesis.speak(u)})}
function pumpSpeech(){
  if(speechActive)return;
  if(!speechQueue.length){if(voiceMode&&!busy)scheduleListening(250);return}
  if(!("speechSynthesis"in window))return;
  const text=speechQueue.shift();speechActive=true;
  const u=new SpeechSynthesisUtterance(text);u.lang="pt-BR";u.rate=.98;
  const finish=()=>{speechActive=false;setAvatarMode(voiceMode?"listening":"idle",voiceMode?"OUVINDO":"AGUARDANDO");pumpSpeech()};
  u.onstart=()=>setAvatarMode("speaking","FALANDO");u.onend=finish;u.onerror=finish;speechSynthesis.speak(u);
}
function queueSpeech(text){const value=String(text||"").trim();if(!value||!("speechSynthesis"in window))return;speechQueue.push(value);pumpSpeech()}
function stopSpeech(){speechQueue=[];speechActive=false;speechSynthesis?.cancel()}
function extractSpeechChunks(buffer,flush=false){
  const chunks=[];let rest=buffer;
  while(rest){
    const match=rest.match(/^([\s\S]*?[.!?…](?:[”’"')\]]*)\s+)/);
    if(match){chunks.push(match[1].trim());rest=rest.slice(match[0].length);continue}
    if(rest.length>190){let cut=rest.lastIndexOf(" ",180);if(cut<100)cut=180;chunks.push(rest.slice(0,cut).trim());rest=rest.slice(cut).trimStart();continue}
    break;
  }
  if(flush&&rest.trim())chunks.push(rest.trim());
  return {chunks,rest:flush?"":rest};
}
function stopListening(){clearTimeout(restartTimer);if(rec){const old=rec;rec=null;try{old.onend=null;old.stop()}catch{}}recognitionActive=false}
function scheduleListening(delay=700){clearTimeout(restartTimer);if(voiceMode&&!busy&&on)restartTimer=setTimeout(startListening,delay)}
function startListening(){if(!voiceMode||busy||!on||recognitionActive)return;if(speechActive||speechSynthesis?.speaking||speechSynthesis?.pending){scheduleListening(500);return}const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){voiceMode=false;$("#liveText").textContent="Reconhecimento de voz indisponível neste navegador.";$("#voiceModeLabel").textContent="VOICE UNAVAILABLE";return}try{const instance=new R();rec=instance;instance.lang="pt-BR";instance.interimResults=false;instance.continuous=false;instance.maxAlternatives=1;instance.onstart=()=>{recognitionActive=true;setAvatarMode("listening","OUVINDO");$("#liveText").textContent="Estou ouvindo. Pode falar.";$("#avatarState").textContent="OUVINDO";$("#mVoice").textContent="OUVINDO";$("#voiceModeLabel").textContent="MICROFONE ATIVO"};instance.onresult=e=>{const heard=e.results&&e.results[0]&&e.results[0][0]?e.results[0][0].transcript.trim():"";if(!heard)return;if(heard.toLowerCase().includes("encerrar conversa")){voiceMode=false;stopListening();$("#liveText").textContent="Conversa por voz encerrada.";$("#voiceModeLabel").textContent="VOICE STANDBY";$("#listen").querySelector("b").textContent="INICIAR CONVERSA";return}send(heard)};instance.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"){voiceMode=false;$("#liveText").textContent="Permissão de microfone negada. Libere o microfone no Chrome.";$("#voiceModeLabel").textContent="MICROFONE BLOQUEADO"}};instance.onend=()=>{recognitionActive=false;if(rec===instance)rec=null;if(voiceMode&&!busy&&!speechActive&&!speechSynthesis?.speaking)scheduleListening(700)};instance.start()}catch(e){recognitionActive=false;scheduleListening(1400)}}
function setState(v){$("#systemState").textContent=v}
async function controlRequest(action,method="GET",payload=null){
  const url=API+"?action="+encodeURIComponent(action)+"&sessionId="+encodeURIComponent(session);
  const options={method,headers:{"Content-Type":"application/json"}};
  if(payload)options.body=JSON.stringify(payload);
  const response=await fetch(url,options);
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||data.errorCode||"D1 indisponível (HTTP "+response.status+").");
  return data;
}
function renderTasks(tasks){
  const list=$("#taskList");list.replaceChildren();
  if(!tasks.length){list.textContent="Nenhuma tarefa nesta sessão.";return}
  tasks.forEach(task=>{
    const row=document.createElement("div");row.className="data-row";
    const label=document.createElement("div");label.className="data-row-text";
    label.textContent=task.title;
    const detail=document.createElement("small");
    const due=task.due_at?new Date(task.due_at):null;
    const dueLabel=due&&!Number.isNaN(due.getTime())?" · PRAZO "+due.toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}):"";
    detail.textContent=(task.details||"")+(task.status==="completed"?" · CONCLUÍDA":"")+dueLabel;
    label.appendChild(detail);row.appendChild(label);
    if(task.status!=="completed"){
      const button=document.createElement("button");button.textContent="CONCLUIR";
      button.onclick=async()=>{try{await controlRequest("tasks","POST",{operation:"complete",taskId:task.id});await refreshTasks()}catch(error){$("#taskStatus").textContent=error.message}};
      row.appendChild(button);
    }
    list.appendChild(row);
  });
}
async function refreshTasks(){
  const data=await controlRequest("tasks");renderTasks(data.tasks||[]);
  $("#taskStatus").textContent=(data.tasks||[]).length+" tarefa(s) persistida(s) nesta sessão.";
}
function renderMemories(memories){
  const list=$("#memoryList");list.replaceChildren();
  if(!memories.length){list.textContent="Nenhuma memória explícita nesta sessão.";return}
  memories.forEach(memory=>{
    const row=document.createElement("div");row.className="data-row";
    const label=document.createElement("div");label.className="data-row-text";
    label.textContent=memory.memory_key+": "+memory.memory_value;
    row.appendChild(label);
    const button=document.createElement("button");button.textContent="APAGAR";
    button.onclick=async()=>{try{await controlRequest("memories","POST",{operation:"delete",key:memory.memory_key});await refreshMemories()}catch(error){$("#memoryStatus").textContent=error.message}};
    row.appendChild(button);list.appendChild(row);
  });
}
async function refreshMemories(){
  const data=await controlRequest("memories");renderMemories(data.memories||[]);
  $("#memoryStatus").textContent=(data.memories||[]).length+" memória(s) explícita(s) nesta sessão.";
}
async function refreshSessionData(healthData){
  if(healthData?.tasksReady){try{await refreshTasks()}catch(error){$("#taskStatus").textContent=error.message}}
  else $("#taskStatus").textContent="Tabela D1 de tarefas indisponível; nenhuma tarefa foi salva na nuvem.";
  if(healthData?.memoriesReady){try{await refreshMemories()}catch(error){$("#memoryStatus").textContent=error.message}}
  else $("#memoryStatus").textContent="Tabela D1 de memórias indisponível; nenhuma memória foi salva na nuvem.";
}
async function health(){try{const r=await fetch(API,{cache:"no-store"}),x=await r.json();$("#networkState").textContent=x.status==="online"?(x.aiConfigured?"AI LINK / ONLINE":"WORKER ONLINE / AI SEM CHAVE"):"LINK / ERROR";$("#roomConnection").textContent=x.status==="online"?(x.aiConfigured?"LINK / ONLINE":"AI / SEM CHAVE"):"LINK / OFFLINE";$("#roomAiState").textContent=x.aiConfigured?"GEMINI / ONLINE":"AI / OFFLINE";$("#roomMemoryState").textContent=x.databaseReady?"D1 / CLOUD":"LOCAL";$("#roomSessionState").textContent="ACTIVE";$("#roomCoreState").textContent=x.aiConfigured?"CONNECTED":"STANDBY";$("#webState").textContent=x.capabilities?.includes("internet_web_search")?"ONLINE":"OFF";$("#webConnectionState").textContent=x.capabilities?.includes("internet_web_search")?"online":"não conectado";$("#imageState").textContent=x.aiConfigured?"GEMINI":"OFF";$("#imageConnectionState").textContent=x.aiConfigured?"API configurada":"indisponível";$("#apiState").textContent=x.aiConfigured?"online":"SEM CHAVE";$("#mMemory").textContent=x.databaseReady?"D1":"LOCAL";$("#memoryState").textContent=x.databaseReady?"D1 conectado":"somente navegador";$("#memoryCore").textContent=x.databaseReady?"D1":"LOCAL";$("#net").textContent=x.aiConfigured?"ONLINE":"NO AI";$("#latency").textContent="—";await refreshSessionData(x)}catch{$("#networkState").textContent="LINK / OFFLINE";$("#apiState").textContent="offline";$("#net").textContent="OFF";$("#latency").textContent="—";$("#taskStatus").textContent="Worker indisponível; tarefas não sincronizadas." ;$("#memoryStatus").textContent="Worker indisponível; memórias não sincronizadas."}}
async function perms(){if(!navigator.mediaDevices?.getUserMedia){add("Este navegador não expõe sensores de mídia.");return false}try{stream=await navigator.mediaDevices.getUserMedia({audio:true,video:true});$("#mic").textContent="authorized";$("#cam").textContent="authorized";$("#mVoice").textContent="ON";$("#mVision").textContent="ON";$("#per").textContent="ACTIVE";$("#camera").srcObject=stream;return true}catch{$("#mic").textContent="blocked";$("#cam").textContent="blocked";add("Microfone/câmera não autorizados. Você pode liberar as permissões nas configurações do navegador.");return false}}
function renderActions(actions=[]){
  const rail=$("#actionRail"); if(!rail)return;
  rail.replaceChildren();
  const normalized=Array.isArray(actions)?actions.slice(0,5):[];
  normalized.forEach(action=>{
    const b=document.createElement("button"); b.className="action-chip";
    b.textContent=String(action.label||"AÇÃO").slice(0,40);
    b.onclick=async()=>{try{await (action.run||(()=>{}))();}catch{}};
    rail.appendChild(b);
  });
}
function contextActions(text){
  const value=String(text||"").toLowerCase(), actions=[];
  actions.push({label:"COPIAR RESPOSTA",run:async()=>{
    const last=[...msgs.querySelectorAll(".msg.bot")].at(-1)?.textContent||"";
    if(last) await navigator.clipboard?.writeText(last);
  }});
  if(/pesquis|internet|site|notícia|preço|agora|hoje/.test(value)) actions.push({label:"PESQUISAR NA WEB",run:async()=>send("Pesquise na Internet e traga fontes sobre: "+text)});
  if(/imagem|foto|câmera|visual/.test(value)) actions.push({label:"ATIVAR VISÃO",run:()=>$("#quickVision").click()});
  actions.push({label:"FALAR RESPOSTA",run:()=>speak([...msgs.querySelectorAll(".msg.bot")].at(-1)?.textContent||"")});
  return actions;
}
async function resilientHealth(){
  const started=performance.now();
  for(let attempt=0;attempt<3;attempt++){
    try{await health();lastHealth=Date.now();$("#autoLink").textContent="ONLINE";$("#autoRetry").textContent="AUTO";$("#autonomyState").textContent="ONLINE";$("#autonomyNote").textContent="Conexão verificada em "+Math.round(performance.now()-started)+" ms.";return true}
    catch{}
    await new Promise(resolve=>setTimeout(resolve,Math.min(4000,500*(2**attempt))));
  }
  $("#autoLink").textContent="RETRY";$("#autonomyState").textContent="RECOVERY";$("#autonomyNote").textContent="Link neural indisponível. Tentando recuperação automática…";
  return false;
}

async function autonomyControl(action="status",payload={}) {
  const url=API+"?action=autonomy&sessionId="+encodeURIComponent(session);
  const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...payload}),cache:"no-store"});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error||data.errorCode||"Autonomia indisponível.");
  return data;
}
function ensureAutonomyPanel(){
  if($("#jamesAutonomyPanel"))return;
  const host=$(".view.active")||document.body;
  const panel=document.createElement("section");
  panel.id="jamesAutonomyPanel";
  panel.className="hud-card";
  panel.innerHTML='<div class="section-kicker">ESTADO DOS SERVIÇOS</div><h3>SISTEMA OPERACIONAL JÂMES // NÚCLEO E MISSÕES</h3><div id="jamesAutonomyGrid" class="data-grid"></div><div id="jamesAutonomyReadout">Verificação aguardando.</div><div class="action-rail"><button id="jamesDiag">VERIFICAR CONEXÕES</button><button id="jamesModulesRefresh" type="button">ATUALIZAR MÓDULOS</button></div><div class="section-kicker">CATÁLOGO MODULAR / CAPACIDADES E PERMISSÕES</div><div id="jamesModuleSummary" class="data-status">Consultando capacidades reais…</div><div id="jamesModuleRegistry" class="data-grid" aria-live="polite"></div><div class="mission-console"><label for="jamesMissionObjective">OBJETIVO DA MISSÃO</label><textarea id="jamesMissionObjective" rows="3" maxlength="1500" placeholder="Descreva o resultado que deseja alcançar"></textarea><button id="jamesMissionRun">PLANEJAR E EXECUTAR</button><div id="jamesMissionResult" role="status">Aguardando objetivo.</div></div>';
  const target=$("#control")||host;
  target.appendChild(panel);
  $("#jamesDiag").onclick=async()=>{try{const d=await autonomyControl("diagnose");renderAutonomy(d.result||d)}catch(e){$("#jamesAutonomyReadout").textContent=e.message}};
  $("#jamesModulesRefresh").onclick=loadModuleRegistry;
  loadModuleRegistry();
  $("#jamesMissionRun").onclick=async()=>{
    const button=$("#jamesMissionRun"), objective=$("#jamesMissionObjective").value.trim(), output=$("#jamesMissionResult");
    if(!objective){output.textContent="Descreva o objetivo da missão.";return}
    button.disabled=true;button.textContent="EXECUTANDO…";output.textContent="Planejando etapas e verificando ferramentas disponíveis.";
    try{
      const response=await fetch(API+"?action=mission",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:session,objective,taskOnly:true}),cache:"no-store"});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.message||data.errorCode||"A missão não pôde ser concluída.");
      output.textContent="Missão "+data.missionId+" · "+data.status+" · "+(data.results||[]).length+" etapa(s) verificadas.\n"+(data.results||[]).map(item=>item.tool+"\n"+JSON.stringify(item.result??item.error,null,2)).join("\n\n");
    }catch(error){output.textContent="Missão não concluída: "+error.message}
    finally{button.disabled=false;button.textContent="PLANEJAR E EXECUTAR"}
  };
}
async function loadModuleRegistry(){
  const summary=$("#jamesModuleSummary"), grid=$("#jamesModuleRegistry");
  if(!grid)return;
  if(summary)summary.textContent="Consultando módulos e dependências…";
  try{
    const response=await fetch(API+"?action=modules",{cache:"no-store"});
    const packet=await response.json().catch(()=>({}));
    if(!response.ok||!packet.ok||!Array.isArray(packet.registry?.modules))throw new Error(packet.errorCode||"Registro de módulos indisponível.");
    const registry=packet.registry;
    if(summary)summary.textContent="Módulos: "+registry.summary.total+" · disponíveis: "+registry.summary.available+" · parciais: "+registry.summary.partial+" · bloqueados: "+registry.summary.blocked+" · planejados: "+(registry.summary.planned||0);
    grid.replaceChildren();
    const labels={available:"DISPONÍVEL",partial:"PARCIAL",blocked:"BLOQUEADO",planned:"PLANEJADO"};
    registry.modules.forEach(module=>{
      const row=document.createElement("article");
      row.className="data-row";
      const copy=document.createElement("div");
      const title=document.createElement("strong");
      title.textContent=module.name;
      const detail=document.createElement("small");
      detail.textContent=module.description+" · Permissões: "+(module.permissions||[]).join(", ");
      copy.append(title,detail);
      const state=document.createElement("b");
      state.textContent=labels[module.status]||"INDEFINIDO";
      state.dataset.state=module.status;
      row.append(copy,state);
      grid.appendChild(row);
    });
  }catch(error){
    if(summary)summary.textContent="Não foi possível verificar o catálogo: "+error.message;
  }
}
function renderAutonomy(data){
  const grid=$("#jamesAutonomyGrid"), checks=data?.checks||[];
  if(grid){grid.replaceChildren();checks.forEach(c=>{const row=document.createElement("div");row.className="data-row";row.innerHTML="<span>"+c.name+"</span><b>"+(c.ok?"ONLINE":"PENDENTE")+"</b>";grid.appendChild(row)})}
  if($("#jamesAutonomyReadout"))$("#jamesAutonomyReadout").textContent="Motor autônomo: "+(data?.capabilities?"ATIVO":"RECOVERY")+" · "+new Date().toLocaleTimeString("pt-BR");
}
function proactiveAnnounce(key,message){
  if(!on||!message||proactiveSeen[key])return false;
  proactiveSeen[key]=Date.now();
  const entries=Object.entries(proactiveSeen).sort((a,b)=>b[1]-a[1]).slice(0,80);
  proactiveSeen=Object.fromEntries(entries);
  try{localStorage.setItem(PROACTIVE_SEEN_KEY,JSON.stringify(proactiveSeen))}catch{}
  add("JÂMES · INICIATIVA\\n"+message,"bot");
  if("Notification"in window&&Notification.permission==="granted"){
    try{new Notification("Jâmes · alerta proativo",{body:message.slice(0,180),icon:"./assets/icon-192.png"})}catch{}
  }
  return true;
}
async function checkTaskDeadlines(){
  try{
    const response=await fetch(API+"?action=tasks&sessionId="+encodeURIComponent(session),{cache:"no-store"});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!Array.isArray(data.tasks))return;
    const now=Date.now();
    for(const task of data.tasks){
      if(task.status==="completed"||!task.due_at)continue;
      const due=Date.parse(task.due_at);
      if(!Number.isFinite(due))continue;
      const key="task-deadline-"+task.id+"-"+task.due_at;
      if(now>=due){
        proactiveAnnounce(key+"-overdue","A tarefa \""+task.title+"\" venceu. Quer que eu ajude a concluí-la agora?");
      }else if(due-now<=60*60*1000){
        proactiveAnnounce(key+"-soon","A tarefa \""+task.title+"\" vence em "+Math.max(1,Math.ceil((due-now)/60000))+" minuto(s). Recomendo reservar tempo para concluí-la.");
      }
    }
  }catch{}
}
async function proactivePulse(){
  if(!on||busy)return;
  const now=Date.now();
  if(now-lastProactiveCheck<5*60*1000)return;
  lastProactiveCheck=now;
  await checkTaskDeadlines();
  try{
    if(navigator.getBattery){
      const battery=await navigator.getBattery();
      const level=Math.round(battery.level*100);
      if(level<=20&&!battery.charging){
        proactiveAnnounce("battery-low-"+Math.floor(level/5),"A bateria deste aparelho está em "+level+"% e não está carregando. Sugiro conectar o carregador agora para evitar que o Jâmes fique indisponível.");
      }
    }
  }catch{}
  try{
    const response=await fetch(API+"?action=planetary-monitor&limit=30",{cache:"no-store"});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.ok)return;
    const completed=Date.parse((data.latestRun?.completed_at||"").replace(" ","T")+"Z");
    if(!Number.isFinite(completed)||Date.now()-completed>45*60*1000)return;
    for(const event of (data.events||[])){
      if(event.category!=="space_weather"||!["high","critical"].includes(event.severity))continue;
      const level=String(event.details?.message||event.title||"").match(/G([1-5])/i)?.[1]||"";
      proactiveAnnounce("space-weather-"+(event.event_key||event.title),"A NOAA SWPC publicou um alerta de clima espacial de nível "+(level?"G"+level:"alto/crítico")+". O evento pode afetar comunicações por rádio, navegação e sistemas tecnológicos sensíveis. Consulte a fonte oficial: "+(event.source_url||"https://www.swpc.noaa.gov/products/alerts-watches-and-warnings"));
    }
    const weather=(data.events||[]).find(item=>item.category==="local_weather"&&item.source==="Open-Meteo · Campo Alegre de Lourdes");
    if(!weather)return;
    const daily=weather.details?.daily||{},dates=daily.time||[];
    for(let i=0;i<Math.min(3,dates.length);i++){
      const rain=Number(daily.precipitation_probability_max?.[i]);
      const wind=Number(daily.wind_speed_10m_max?.[i]);
      const heat=Number(daily.temperature_2m_max?.[i]);
      const date=dates[i];
      const issues=[];
      if(Number.isFinite(rain)&&rain>=80)issues.push("probabilidade de chuva de "+rain+"%");
      if(Number.isFinite(wind)&&wind>=55)issues.push("vento previsto de "+wind+" km/h");
      if(Number.isFinite(heat)&&heat>=39)issues.push("temperatura máxima prevista de "+heat+" °C");
      if(!issues.length)continue;
      const readable=new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long"});
      proactiveAnnounce("weather-"+date+"-"+issues.join("|"),"A previsão para Campo Alegre de Lourdes em "+readable+" indica "+issues.join(", ")+". Recomendo se preparar com antecedência. São dados de previsão meteorológica, não uma medição local nem uma confirmação de ocorrência.");
    }
  }catch{}
  try{
    const d=await autonomyControl("status");
    const caps=d.capabilities||{};
    const active=Object.values(caps).reduce((n,v)=>n+(typeof v==="object"?Object.values(v).filter(Boolean).length:0),0);
    if($("#autonomyNote"))$("#autonomyNote").textContent="Ciclo de iniciativa executado · "+active+" capacidades reportadas · "+new Date().toLocaleTimeString("pt-BR");
  }catch{}
}
window.addEventListener("offline",()=>{if(on)proactiveAnnounce("network-offline-"+Math.floor(Date.now()/60000),"A conexão deste aparelho caiu. Vou preservar o que já está salvo localmente; recursos que dependem da Internet podem ficar indisponíveis.")});
window.addEventListener("online",()=>{if(on)proactiveAnnounce("network-online-"+Math.floor(Date.now()/60000),"A conexão com a Internet foi restabelecida. Os serviços online podem voltar a ser utilizados.")});
function fileToDataUrl(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,dataUrl:String(reader.result)});reader.onerror=()=>reject(new Error("Não foi possível ler a imagem."));reader.readAsDataURL(file)})}
async function collectDeviceContext(message){
  const normalized=String(message||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const asksDevice=/\b(aparelho|dispositivo|celular|telefone|smartphone|hardware|configuracoes do sistema|informacoes do sistema|dados do aparelho)\b/.test(normalized) ||
    (/\b(todas|todo|completo|completa)\b/.test(normalized) && /\b(informacoes|dados)\b/.test(normalized));
  if(!asksDevice)return null;
  const ua=String(navigator.userAgent||"");
  const model=ua.match(/\b(SM-[A-Z0-9]+)\b/i)?.[1]?.toUpperCase()||"";
  const androidVersion=ua.match(/Android\s([0-9.]+)/i)?.[1]||"";
  const browser=/EdgA?\//.test(ua)?"Microsoft Edge":/SamsungBrowser\//.test(ua)?"Samsung Internet":/Chrome\//.test(ua)?"Google Chrome":/Firefox\//.test(ua)?"Firefox":/Safari\//.test(ua)?"Safari":"Navegador não identificado";
  const versionMatch=ua.match(/(?:EdgA?|SamsungBrowser|Chrome|Firefox|Version)\/([0-9.]+)/);
  const permission=async name=>{try{return (await navigator.permissions?.query({name}))?.state||"indisponível"}catch{return "não consultável"}};
  const batteryPromise=(async()=>{try{if(!navigator.getBattery)return null;const b=await navigator.getBattery();return {percent:Math.round(b.level*100),charging:!!b.charging}}catch{return null}})();
  const mediaPromise=(async()=>{try{if(!navigator.mediaDevices?.enumerateDevices)return null;const list=await navigator.mediaDevices.enumerateDevices();return {cameras:list.filter(x=>x.kind==="videoinput").length,microphones:list.filter(x=>x.kind==="audioinput").length}}catch{return null}})();
  const [battery,media,cameraPermission,micPermission,locationPermission,notificationPermission,storage]=await Promise.all([
    batteryPromise,mediaPromise,permission("camera"),permission("microphone"),permission("geolocation"),permission("notifications"),
    (async()=>{try{return await navigator.storage?.estimate?.()||null}catch{return null}})()
  ]);
  const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection||null;
  const screenInfo={width:screen.width||null,height:screen.height||null,availableWidth:screen.availWidth||null,availableHeight:screen.availHeight||null,colorDepth:screen.colorDepth||null,pixelRatio:window.devicePixelRatio||1,viewportWidth:innerWidth||null,viewportHeight:innerHeight||null};
  const cleanBytes=n=>Number.isFinite(n)?Math.round(n/1048576*10)/10:null;
  return {
    platform:/Android/i.test(ua)?"android":"web",timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"",
    localNow:new Date().toISOString(),
    device:{
      manufacturer:model.startsWith("SM-")?"Samsung":"",
      model,androidVersion,apiLevel:null,
      browser,browserVersion:versionMatch?.[1]||"",
      userAgent:ua.slice(0,300),
      language:navigator.language||"",languages:Array.isArray(navigator.languages)?navigator.languages.slice(0,5):[],
      online:!!navigator.onLine,networkType:connection?.type||"",effectiveConnectionType:connection?.effectiveType||"",
      downlinkMbps:Number.isFinite(connection?.downlink)?connection.downlink:null,rttMs:Number.isFinite(connection?.rtt)?connection.rtt:null,
      saveData:typeof connection?.saveData==="boolean"?connection.saveData:null,
      batteryPercent:battery?.percent??null,charging:battery?.charging??null,
      cameraAvailable:media?media.cameras>0:null,microphoneAvailable:media?media.microphones>0:null,
      cameraCount:media?.cameras??null,microphoneCount:media?.microphones??null,
      cameraPermissionGranted:cameraPermission==="granted",cameraPermissionState:cameraPermission,
      microphonePermissionState:micPermission,locationPermissionGranted:locationPermission==="granted",
      locationPermissionState:locationPermission,notificationPermissionGranted:notificationPermission==="granted",
      notificationPermissionState:notificationPermission,
      bluetoothSupported:"bluetooth" in navigator,bluetoothEnabled:null,
      flashAvailable:"ImageCapture" in window,vibratorAvailable:typeof navigator.vibrate==="function",
      geolocationAvailable:!!navigator.geolocation,mediaDevicesApiAvailable:!!navigator.mediaDevices,
      sensors:{
        accelerometer:"Accelerometer" in window,gyroscope:"Gyroscope" in window,
        magnetometer:"Magnetometer" in window,ambientLight:"AmbientLightSensor" in window
      },
      display:screenInfo,hardwareConcurrency:navigator.hardwareConcurrency||null,
      deviceMemoryGb:Number.isFinite(navigator.deviceMemory)?navigator.deviceMemory:null,
      touchPoints:navigator.maxTouchPoints||0,storageQuotaMb:cleanBytes(storage?.quota),
      storageUsageMb:cleanBytes(storage?.usage)
    }
  };
}
async function localBatteryReply(message){
  const normalized=String(message||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const asksBattery=/\b(bateria|carga)\b/.test(normalized) &&
    /\b(qual|quanto|porcentagem|percentual|nivel|resta|estado|atual|agora)\b/.test(normalized);
  if(!asksBattery || typeof navigator.getBattery!=="function")return null;
  try{
    const battery=await Promise.race([
      navigator.getBattery(),
      new Promise((_,reject)=>setTimeout(()=>reject(new Error("battery-timeout")),450))
    ]);
    const percent=Math.round(battery.level*100);
    if(!Number.isFinite(percent)||percent<0||percent>100)return null;
    return "Senhor, a bateria deste aparelho está em "+percent+"%."+(battery.charging?" O aparelho está conectado à energia.":" O aparelho não está carregando.");
  }catch{return null}
}
async function send(t,files=[]){
  t=String(t||"").trim(); if((!t&&!files.length)||busy)return;
  const normalizedPushText=t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const pushTestIntent=files.length===0&&!imageMode&&/\b(notificacao|alerta)\b/.test(normalizedPushText)&&/\b(teste|testar)\b/.test(normalizedPushText);
  if(pushTestIntent){
    busy=true;
    const sendButton=$("#form button"),status=$("#jamesPushStatus");
    if(sendButton)sendButton.disabled=true;
    if(status)status.textContent="Preparando a notificação de teste do Android…";
    try{
      if(!window.JamesPush?.enable)throw new Error("O módulo de notificações ainda não carregou. Atualize a página.");
      const result=await window.JamesPush.enable();
      if(status)status.textContent=result.ok
        ?(result.testNotificationAccepted?"Teste enviado ao serviço de notificações do Android. Confira a barra de notificações.":"Celular registrado, mas o serviço não confirmou o envio do teste.")
        :"Não foi possível ativar: "+result.message;
      $("#liveText").textContent=result.ok?"Notificação de teste solicitada.":"Ativação de notificações não concluída.";
    }catch(error){
      if(status)status.textContent="Falha no teste: "+error.message;
      $("#liveText").textContent="Falha ao solicitar a notificação de teste.";
    }finally{
      busy=false;
      if(sendButton)sendButton.disabled=false;
    }
    return;
  }

  if(imageMode){await generateImage(t,files);return}
  if(files.length>3){add("Envie no máximo três imagens por vez.");return}
  if(files.some(file=>{const mime=file.type||"";const size=file.size||0;const image=["image/jpeg","image/png","image/webp"].includes(mime);const pdf=mime==="application/pdf";const textFile=/^(text\/|application\/(json|xml))/.test(mime)||/\.(txt|md|csv|json|html|css|js|ts|py|java|c|cpp|xml|yaml|yml|log)$/i.test(file.name||"");return !(image||pdf||textFile)||(image&&size>5*1024*1024)||(pdf&&size>10*1024*1024)||(textFile&&size>1024*1024)})){add("Arquivos aceitos: imagens até 5 MB, PDF até 10 MB e documentos de texto/código até 1 MB.");return}
  if(!t&&files.length)t="Analise as imagens e arquivos anexados. Descreva o conteúdo visual, os objetos, o contexto e qualquer texto legível.";
  let attachments=[];
  try{
    const prepared=await Promise.all(files.map(async file=>{
      const mime=file.type||"";
      if(mime==="application/pdf"||mime.startsWith("image/"))return file.dataUrl?{name:file.name||"arquivo",dataUrl:file.dataUrl}:fileToDataUrl(file);
      const content=(await file.text()).slice(0,30000);
      return {text:"\n\n[CONTEÚDO DO ARQUIVO: "+file.name+"]\n"+content};
    }));
    attachments=prepared.filter(item=>item.dataUrl);
    const fileText=prepared.filter(item=>item.text).map(item=>item.text).join("");
    if(fileText)t+=fileText;
  }catch(e){add(e.message);return}
  add(t+(files.length?" [Arquivos anexados: "+files.map(file=>file.name).join(", ")+"]":""),"user"); busy=true;
  const button=$("#form button"); button.disabled=true; button.innerHTML="RECEBENDO <span>◌</span>";
  setState("CORE / PROCESSING"); setAvatarMode("thinking","PROCESSANDO"); $("#liveText").textContent="Jâmes está preparando a resposta…";
  const started=performance.now();
  const history=chat.slice(0,-1).slice(-20).map(x=>({role:x.role,text:x.text}));
  const typing=document.createElement("div"); typing.className="msg bot typing"; typing.setAttribute("aria-label","Jâmes está respondendo"); msgs.appendChild(typing); msgs.scrollTop=msgs.scrollHeight;
  let bubble=null,fullText="",firstChunkAt=null,responseData={},speechBuffer="",serverTiming="",serverThinkingLevel="";
  try{
    const normalizedCameraRequest=t.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase();
    const mentionsCamera=/\\b(camera|cameras|webcam|webcams|cftv|monitoramento)\\b/.test(normalizedCameraRequest);
    const nearbyCameraIntent=/\\b(proxim[oa]s?|perto|proximidade|mais perto|mais proxima|mais proximo|nas proximidades|perto de mim|ao redor|aqui perto|seguranca|vigilancia)\\b/.test(normalizedCameraRequest);
    const liveCameraIntent=mentionsCamera&&(/\\b(ao vivo|tempo real|agora|transmissao|live)\\b/.test(normalizedCameraRequest)||nearbyCameraIntent);
    if(liveCameraIntent&&attachments.length===0){
      const placeQuery=t.replace(/^\\s*(j[aâ]mes[, ]*)?/i,"").replace(/\\b(busque|buscar|pesquise|pesquisar|abra|abrir|acesse|acessar|mostre|mostrar|encontre|encontrar|imagens?|fotos?|das?|dos?|de|do|da|camera|cameras|webcam|webcams|cftv|monitoramento|seguranca|segurancas|vigilancia|mais|proxim[oa]s?|perto|proximidade|ao vivo|tempo real|agora|transmissao|por favor|na|no|nas|nos|em|aqui)\\b/gi," ").replace(/[,.!?]+/g," ").replace(/\\s+/g," ").trim();
      const result=await openWebcamsPanel(placeQuery);
      typing.remove();
      if(result?.error)add("Não consegui abrir as câmeras públicas: "+result.error,"bot");
      else if(result?.count)add("Painel de câmeras aberto para "+result.place+". "+result.count+" fonte(s) pública(s) encontrada(s), "+result.liveCount+" com transmissão ao vivo. Os vídeos disponíveis já estão carregados no painel.","bot");
      else add("Painel aberto. Não encontrei webcams públicas cadastradas para esse endereço. Câmeras privadas do supermercado só podem ser acessadas com autorização e integração fornecida pelo responsável.","bot");
      $("#liveText").textContent="Busca de câmeras concluída.";
      return;
    }
    const commandText=t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const openCommand=attachments.length===0&&/^(?:james[, ]*)?(?:abra|abrir|acessar|acesse|mostre|mostrar|ir para|inicie|iniciar|ative|ativar)\s+(?:o |a |os |as )?(nucleo|chat|conversa|pesquisa(?: na web)?|web|gerador de imagem|criacao de imagem|imagem|arquivos|anexos|voz|microfone|camera|visao|webcams?|cameras publicas|seguranca|emergencia|dispositivos|sensores|memoria|tarefas|lembretes|espaco pessoal|configuracoes|contatos do ibama|contatos ambientais|contatos importantes|agenda de contatos)\b/.exec(commandText);
    if(openCommand){
      const target=openCommand[1];
      const routes=[
        [/^(nucleo|chat|conversa)$/, "chat"],
        [/^(pesquisa(?: na web)?|web)$/, "search"],
        [/^(gerador de imagem|criacao de imagem|imagem)$/, "image"],
        [/^(arquivos|anexos)$/, "attach"],
        [/^(voz|microfone)$/, "voice"],
        [/^(camera|visao)$/, "vision"],
        [/^(webcams?|cameras publicas)$/, "webcams"],
        [/^(seguranca|emergencia)$/, "safety"],
        [/^(dispositivos|sensores)$/, "device"],
        [/^memoria$/, "memory"],
        [/^(tarefas|lembretes)$/, "tasks"],
        [/^espaco pessoal$/, "space"],
        [/^configuracoes$/, "control"],
        [/^(contatos do ibama|contatos ambientais|contatos importantes|agenda de contatos)$/, "contacts"]
      ];
      const route=routes.find(([pattern])=>pattern.test(target))?.[1];
      if(route==="webcams")await openWebcamsPanel();
      else if(route==="contacts")contactsWindow?.showModal();
      else if(route==="safety"||route==="device"||route==="memory"||route==="tasks"||route==="space"||route==="control"||route==="chat"||route==="search"||route==="image"||route==="attach"||route==="voice"||route==="vision")window.JamesDesktop?.open(route);
      typing.remove();
      add("Comando executado: abrindo "+target+".","bot");
      $("#liveText").textContent="Comando de interface executado.";
      return;
    }
    const environmentalReportIntent=attachments.length===0&&/\b(denuncie|denunciar|denuncia|comunicar crime|registrar ocorrencia|faca uma denuncia|fazer uma denuncia)\b/.test(commandText)&&/\b(ambiental|ibama|inema|desmatamento|queimada|poluicao|trafico de animais|maus tratos|caca ilegal|pesca ilegal|crime contra animais|espingarda|arma de fogo|tiros)\b/.test(commandText);
    const callContactIntent=attachments.length===0&&/\b(ligue|ligar|telefone|telefonar|chame)\b/.test(commandText)&&/\b(ibama|inema)\b/.test(commandText);
    if(callContactIntent&&!environmentalReportIntent){
      typing.remove();contactsWindow?.showModal();
      add("Abrindo os contatos oficiais. Escolha o canal e toque em **LIGAR**; o Android abrirá o discador para você confirmar a chamada. Não consigo falar por você nem iniciar uma ligação silenciosa pelo navegador.","bot");
      $("#liveText").textContent="Diretório de contatos aberto.";
      return;
    }
    const imageCreationIntent=attachments.length===0&&/^(?:james[, ]*)?(?:crie|criar|gere|gerar|desenhe|desenhar|produza|produzir)\s+(?:uma? )?(?:imagem|ilustracao|arte|foto)\b/.test(commandText);
    if(imageCreationIntent){
      typing.remove();busy=false;
      await generateImage(t,files,true);
      return;
    }

    const ibamaContactsIntent=attachments.length===0&&/\b(contatos?|telefone|telefones|email|e-mail|endereco|falar|contatar|contato)\b/.test(commandText)&&/\b(ibama|inema|meio ambiente)\b/.test(commandText);
    if(ibamaContactsIntent){
      typing.remove();
      add("CONTATOS OFICIAIS · IBAMA / BAHIA\n\n**IBAMA — Linha Verde (denúncias e orientação)**\n0800 061 8080 · ligação gratuita · segunda a sexta, 7h às 19h.\n[Fala.BR — registrar denúncia ou comunicação sem identificação](https://falabr.cgu.gov.br/)\n\n**Superintendência do IBAMA na Bahia — Salvador**\nTelefone: (71) 3190-8635\nE-mail: supes.ba@ibama.gov.br\nEndereço: 1ª Avenida, 160, 1º andar, Centro Administrativo da Bahia, Salvador/BA.\nHorário: 8h às 12h e 13h às 17h.\n\n**Área técnica / fiscalização (Ditec / Dipam)**\nDitec: (71) 3190-1683, 3190-1752 ou 3190-1781 · ditec.ba@ibama.gov.br\nDipam: (71) 3190-1683, 3190-1690 ou 3190-1670 · difis.ba@ibama.gov.br\n\n**Resgate e triagem de animais silvestres**\nCetas Salvador: (71) 3190-8632 · cetas.ba@ibama.gov.br\nCetas Porto Seguro: (73) 3191-4448 · cetas.portoseguro.ba@ibama.gov.br\n\n**Órgão ambiental estadual — INEMA**\nDisque Denúncia: 0800 071 1400 · denuncia@inema.ba.gov.br. O governo estadual também divulgou canal temporário (71) 3510-0607; confirme disponibilidade antes de depender dele.\n\nOs contatos são canais oficiais publicados pelos órgãos; horários e disponibilidade podem mudar. Para emergência em andamento, use também o serviço público de emergência adequado.","bot");
      $("#liveText").textContent="Diretório oficial de contatos ambientais exibido.";
      return;
    }
    if(environmentalReportIntent){
      const mentionsFirearm=/\b(espingarda|arma de fogo|armado|disparos|tiros|porte ilegal)\b/.test(commandText);
      const localityMatch=t.match(/\b(?:na localidade|na comunidade|no povoado|no distrito|na fazenda|no sitio|no sítio|em)\s+([^,.;]+?)(?=\s+(?:feito|realizado|praticado)\s+por\b|[,.;]|$)/i);
      const locality=localityMatch?.[1]?.trim()||"Não informada — completar no formulário";
      const suspectMatch=t.match(/\b(?:feito|realizado|praticado)\s+por\s+([^,.;]+)/i);
      const reportedName=suspectMatch?.[1]?.trim();
      typing.remove();
      const reportText=[
        "COMUNICAÇÃO NÃO IDENTIFICADA — POSSÍVEL INFRAÇÃO AMBIENTAL",
        "",
        "Solicito a apuração de possível desmatamento na localidade informada abaixo.",
        "Localidade: "+locality,
        "Data ou período: Não informado — completar se souber",
        "Descrição dos fatos: "+t,
        reportedName?"Pessoa mencionada para averiguação: "+reportedName+" (a informação é uma suspeita a ser apurada, não uma afirmação de culpa).":"",
        "",
        "Peço que o órgão avalie os fatos e, se necessário, realize fiscalização no local.",
        "Não desejo incluir dados pessoais nesta comunicação."
      ].filter(Boolean).join("\n");
      reviewMessageDraft({label:"IBAMA — Fala.BR (comunicação sem identificação)",url:"https://falabr.cgu.gov.br/",text:reportText,anonymous:true});
      add("Preparei o texto para sua conferência. Você pode **Cancelar**, **Editar** ou **Enviar**. O botão Enviar abrirá o Fala.BR e copiará o texto; será necessário colá-lo e concluir o formulário oficial. "+(mentionsFirearm?"A informação sobre espingarda/arma deve ser comunicada separadamente ao Disque Denúncia 181; se houver perigo ou disparos em andamento, ligue 190. ":"")+"Não vou afirmar que foi enviado até existir confirmação do canal oficial.","bot");
      return;
    }
    const whatsappTestIntent=attachments.length===0&&/\bwhats?app\b/.test(commandText)&&/\b(mensagem|mande|envie|teste|testar)\b/.test(commandText)&&/\b(dois|duas|ambos|ambas|meus|minhas)\b/.test(commandText);
    if(whatsappTestIntent){
      typing.remove();
      reviewMessageDraft({label:"seus dois números de WhatsApp",url:null,text:"Olá! Esta é uma mensagem de teste enviada pelo Jâmes.",anonymous:false,whatsapp:true,recipientKeys:["whatsapp1","whatsapp2"]});
      add("Preparei a mensagem de teste para as duas contas. Antes do primeiro envio, cada conta precisa enviar uma mensagem ao número comercial do Jâmes para abrir a janela de atendimento de 24 horas. A chave de autorização e os dados da API precisam estar configurados no Worker.","bot");
      return;
    }
    const genericMessageIntent=attachments.length===0&&/\b(escreva|redija|prepare|elabore|crie|mande|envie)\b/.test(commandText)&&/\b(mensagem|email|e-mail|sms|texto)\b/.test(commandText)&&/\b(para|ao|à|pro|pra)\b/.test(commandText);
    const genericRecipientMatch=t.match(/\b(?:para|ao|à|pro|pra)\s+([^,.;]+)/i);
    const genericRecipient=genericRecipientMatch?.[1]?.trim()||"destinatário escolhido no compartilhamento";
    const localReply=attachments.length===0?await localBatteryReply(t):null;
    if(localReply){
      typing.remove();add(localReply,"bot");
      $("#latency").textContent="RESPOSTA LOCAL · "+Math.round(performance.now()-started)+"ms";
      $("#liveText").textContent="Telemetria local consultada.";
      return;
    }
    const reminderText=t.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase();
    const reminderIntent=attachments.length===0&&/\\b(me lembre|me lembra|lembre[- ]me|crie (?:um )?lembrete|agende (?:um )?lembrete|quero que voce me lembre|nao me deixe esquecer|registre uma tarefa)\\b/.test(reminderText);
    if(reminderIntent){
      const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
      const temporalContext="Referência temporal do aparelho: "+new Date().toLocaleString("pt-BR")+"; fuso: "+timezone+"; instante ISO: "+new Date().toISOString()+".";
      const objective="Registre exatamente uma tarefa/lembrete para o proprietário usando a ferramenta create_task. Pedido literal: "+t+". "+temporalContext+" Se o pedido trouxer data e horário explícitos, converta para dueAt ISO 8601 com o fuso local informado. Se faltar horário ou a data for ambígua, crie a tarefa sem prazo; não invente data nem horário. Não execute outras ações.";
      const missionResponse=await fetch(API+"?action=mission",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:session,objective}),cache:"no-store"});
      const missionData=await missionResponse.json().catch(()=>({}));
      const createdTask=(missionData.results||[]).find(item=>item.tool==="create_task"&&item.ok);
      typing.remove();
      if(!missionResponse.ok||!createdTask){
        add("Não consegui registrar o lembrete. "+(missionData.message||missionData.errorCode||"O núcleo de tarefas não confirmou a criação. Nenhum lembrete foi confirmado."),"bot");
        $("#liveText").textContent="Registro do lembrete não confirmado.";
        return;
      }
      const dueLabel=createdTask.dueAt?" para "+new Date(createdTask.dueAt).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}):" sem data e horário definidos";
      add("Lembrete registrado: "+(createdTask.title||t.replace(/^.*?\\b(?:de|para)\\s+/i,""))+dueLabel+"."+(createdTask.dueAt?" Vou avisar quando estiver próximo do prazo, conforme as permissões e o estado do aplicativo.":" Informe um dia e horário se quiser que eu programe um alerta de vencimento."),"bot");
      $("#latency").textContent="MISSÃO REGISTRADA · "+Math.round(performance.now()-started)+"ms";
      $("#liveText").textContent="Lembrete salvo na memória persistente.";
      if($("#taskList"))refreshTasks().catch(()=>{});
      return;
    }
    let r=null, lastError=null;
    // O Worker já faz failover entre modelos. Não repetir respostas HTTP 429/5xx
    // no navegador: isso acrescentava até 4,2 s antes de mostrar o erro/fallback.
    for(let attempt=0;attempt<2;attempt++){
      try{
        r=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:genericMessageIntent?t+"\n\nPrepare somente o texto final da mensagem para "+genericRecipient+". Não inclua explicações, cabeçalhos de assistente ou dados pessoais do remetente. Não invente fatos; use [informação não fornecida] quando necessário. O texto será revisado pelo usuário antes de qualquer compartilhamento.":t,sessionId:session,mode:"text",history,attachments,webSearch:webSearchMode,deviceContext:await collectDeviceContext(t),thinkingLevel:"high",customInstructions:localStorage.getItem("james_custom_instructions")||"",responseStyle:localStorage.getItem("james_response_style")||"balanced"}),cache:"no-store"});
        break;
      }catch(error){
        lastError=error;
        if(attempt===0) await new Promise(resolve=>setTimeout(resolve,300));
      }
    }
    if(!r) throw Error(lastError?.message||"Falha de conexão.");
    serverTiming=r.headers.get("Server-Timing")||"";
    serverThinkingLevel=r.headers.get("X-James-Thinking-Level")||"";
    const contentType=r.headers.get("content-type")||"";
    if(!r.ok||!contentType.includes("text/event-stream")){
      responseData=await r.json().catch(()=>({}));
      throw Error(responseData.reply||responseData.error||"Falha no núcleo (HTTP "+r.status+").");
    }
    if(!r.body) throw Error("O navegador não disponibilizou o fluxo de resposta.");
    const reader=r.body.getReader(),decoder=new TextDecoder();
    let buffer="";
    const consumeEvent=raw=>{
      const data=raw.split("\n").filter(line=>line.startsWith("data:")).map(line=>line.slice(5).trim()).join("\n");
      if(!data||data==="[DONE]")return;
      let packet;try{packet=JSON.parse(data)}catch{return}
      const parts=packet?.candidates?.[0]?.content?.parts||[];
      const piece=parts.map(part=>part?.text||"").join("");
      if(!piece)return;
      if(firstChunkAt===null){firstChunkAt=performance.now();pulseAvatarResponse();$("#latency").textContent="1º trecho "+Math.round(firstChunkAt-started)+"ms";$("#liveText").textContent="Resposta em andamento."}
      fullText+=piece;
      if(voiceMode){speechBuffer+=piece;const speech=extractSpeechChunks(speechBuffer);speechBuffer=speech.rest;speech.chunks.forEach(queueSpeech)}
      if(!bubble){typing.remove();bubble=document.createElement("div");bubble.className="msg bot";msgs.appendChild(bubble)}
      bubble.innerHTML=formatMessage(fullText);msgs.scrollTop=msgs.scrollHeight;
    };
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      buffer+=decoder.decode(value,{stream:true}).replace(/\r\n/g,"\n");
      const events=buffer.split("\n\n");buffer=events.pop()||"";
      for(const event of events)consumeEvent(event);
    }
    buffer+=decoder.decode();
    if(buffer.trim())consumeEvent(buffer);
    typing.remove();
    if(!fullText.trim()) throw Error("O fluxo terminou sem conteúdo de texto.");
    chat.push({role:"model",text:fullText});chat=chat.slice(-40);localStorage.setItem(CHAT_KEY,JSON.stringify(chat));
    const timingValue=name=>{const match=serverTiming.match(new RegExp("(?:^|,\\s*)"+name+";dur=([0-9.]+)"));return match?Math.round(Number(match[1])):null};
    const backendParts=[["conexão IA",timingValue("provider")],["pesquisa",timingValue("web")],["histórico",timingValue("history")]].filter(([,value])=>value!==null&&value>0).map(([name,value])=>name+" "+value+"ms");
    $("#latency").textContent="1º trecho "+Math.round(firstChunkAt-started)+"ms"+(backendParts.length?" · "+backendParts.join(" · "):"")+(serverThinkingLevel?" · raciocínio "+serverThinkingLevel.toUpperCase():"")+" · total "+Math.round(performance.now()-started)+"ms";
    $("#liveText").textContent="Resposta concluída.";if(!voiceMode&&!speechActive)setAvatarMode("idle","AGUARDANDO");
    renderActions(contextActions(t));
    if(genericMessageIntent)reviewMessageDraft({label:"Compartilhar com: "+genericRecipient,url:null,text:fullText.replace(/\\*\\*/g,""),anonymous:false});
    if(on&&speechBuffer.trim()){extractSpeechChunks(speechBuffer,true).chunks.forEach(queueSpeech);speechBuffer="";}else if(localStorage.getItem("james_speak_replies")==="true"){speak(fullText)}
  }catch(e){
    typing.remove();
    if(bubble&&fullText.trim()){
      chat.push({role:"model",text:fullText});chat=chat.slice(-40);localStorage.setItem(CHAT_KEY,JSON.stringify(chat));
    }
    const code=responseData.errorCode||responseData.code||"STREAM_OR_NETWORK_ERROR";
    add((fullText?"A conexão foi interrompida. Parte da resposta foi preservada. ":"")+"Falha no núcleo de IA: "+(e?.message||"erro de comunicação")+". Código: "+code+".","bot");
    $("#liveText").textContent="Falha no link neural.";
    $("#autonomyState").textContent="RECOVERING"; $("#autonomyNote").textContent="Falha detectada. O núcleo tentará recuperar a conexão automaticamente.";
  }finally{
    busy=false; button.disabled=false; button.innerHTML="ENVIAR <span>↗</span>";
    setState(on?"CORE / ONLINE":"CORE / STANDBY");window.JamesWorkspace?.persist();if(voiceMode){setAvatarMode("listening","OUVINDO");scheduleListening(850);}else if(!speechActive)setAvatarMode("idle","AGUARDANDO");
  }
}
async function turnOn(){on=true;ensureAutonomyPanel();startedAt=Date.now();$("#coreStatus").textContent="ONLINE";$("#coreMode").textContent="ACTIVE";$("#coreMessage").textContent="Interface neural iniciada. Sensores aguardando autorização.";setState("CORE / ONLINE");await resilientHealth();$("#liveText").textContent="Link neural estabelecido."; if(healthTimer)clearInterval(healthTimer); healthTimer=setInterval(()=>{if(on&&!busy){resilientHealth();proactivePulse()}},30000)}
function turnOff(){setAvatarMode("idle","REPOUSO");on=false; if(healthTimer)clearInterval(healthTimer); healthTimer=null;voiceMode=false;stopListening();$("#coreStatus").textContent="STANDBY";$("#coreMode").textContent="DORMANT";$("#coreMessage").textContent="O núcleo está em repouso. Ligue o sistema para iniciar a interface.";setState("CORE / STANDBY");$("#per").textContent="STANDBY";if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}$("#mVoice").textContent="OFF";$("#mVision").textContent="OFF";$("#liveText").textContent="Jâmes aguardando comando.";stopSpeech()}
const contactsWindow=$("#contactsWindow");
$("#openContactsWindow")?.addEventListener("click",()=>contactsWindow?.showModal());
$("#closeContactsWindow")?.addEventListener("click",()=>contactsWindow?.close());
contactsWindow?.addEventListener("click",event=>{if(event.target===contactsWindow)contactsWindow.close()});
const safetyLocationButton=$("#getSafetyLocation");
if(safetyLocationButton)safetyLocationButton.addEventListener("click",()=>{
  const status=$("#safetyLocationStatus");
  if(!navigator.geolocation){status.textContent="Este navegador não oferece localização.";return}
  safetyLocationButton.disabled=true;
  status.textContent="Solicitando sua autorização para obter a localização atual…";
  navigator.geolocation.getCurrentPosition(position=>{
    const latitude=position.coords.latitude.toFixed(6),longitude=position.coords.longitude.toFixed(6);
    const url="https://maps.google.com/?q="+encodeURIComponent(latitude+","+longitude);
    const link=document.createElement("a");
    link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="ABRIR LOCALIZAÇÃO NO MAPA";
    status.replaceChildren(document.createTextNode("Localização obtida. Compartilhe apenas com alguém de confiança: "),link);
    safetyLocationButton.disabled=false;
  },error=>{
    status.textContent=error.code===1?"Permissão negada. Nenhuma localização foi compartilhada.":error.code===3?"Tempo esgotado ao obter localização.":"Não foi possível obter a localização.";
    safetyLocationButton.disabled=false;
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
});
// O controle físico/visual de ligar-desligar foi removido; o assistente inicia com a interface.
$("#permBtn").onclick=perms;
$("#quickVision").onclick=async()=>{const video=$("#camera");if(!stream||!video.videoWidth||!video.videoHeight){add("Autorize os sensores e aguarde a câmera iniciar antes de capturar uma imagem.");return}const canvas=document.createElement("canvas");canvas.width=video.videoWidth;canvas.height=video.videoHeight;canvas.getContext("2d").drawImage(video,0,0,canvas.width,canvas.height);const dataUrl=canvas.toDataURL("image/jpeg",.82);$("#visualState").textContent="IMAGE CAPTURED";$("#visualStage").innerHTML='<div class="visual-orb"></div><span>IMAGE SENT FOR ANALYSIS</span>';$("#mVision").textContent="IMAGE";$("#per").textContent="IMAGE INPUT";await send("Analise o que aparece nesta imagem da câmera.",[{name:"captura-camera.jpg",dataUrl}]);};
function activateJamesTab(button){
  const targetId=button?.dataset?.tab;
  const target=targetId?document.getElementById(targetId):null;
  if(!target)return;
  document.querySelectorAll(".tab[data-tab]").forEach(item=>{
    const active=item===button;
    item.classList.toggle("active",active);
    item.setAttribute("aria-selected",String(active));
    item.setAttribute("tabindex",active?"0":"-1");
  });
  document.querySelectorAll("main.app .jh-prism > .view").forEach(view=>{
    const active=view===target;
    view.classList.toggle("active",active);
    view.hidden=!active;
    view.setAttribute("aria-hidden",String(!active));
  });
  target.style.removeProperty("display");
  if(targetId==="chat"){
    target.querySelector("#input")?.focus({preventScroll:true});
  }
}
document.querySelectorAll(".tab[data-tab]").forEach(button=>{
  button.setAttribute("role","tab");
  button.setAttribute("aria-controls",button.dataset.tab);
  button.setAttribute("aria-selected",String(button.classList.contains("active")));
  button.addEventListener("click",()=>activateJamesTab(button));
});
$("#taskForm").onsubmit=async e=>{e.preventDefault();const title=$("#taskTitle").value.trim(),rawDue=$("#taskDueAt")?.value; if(!title)return;const dueAt=rawDue?new Date(rawDue).toISOString():null;try{await controlRequest("tasks","POST",{title,dueAt});$("#taskTitle").value="";if($("#taskDueAt"))$("#taskDueAt").value="";await refreshTasks()}catch(error){$("#taskStatus").textContent=error.message}};
$("#memoryForm").onsubmit=async e=>{e.preventDefault();const key=$("#memoryKey").value.trim(),value=$("#memoryValue").value.trim();if(!key||!value)return;try{await controlRequest("memories","POST",{key,value});$("#memoryKey").value="";$("#memoryValue").value="";await refreshMemories()}catch(error){$("#memoryStatus").textContent=error.message}};
$("#form").onsubmit=e=>{e.preventDefault();const v=$("#input").value.trim();const files=[...$("#attachments").files];$("#input").value="";$("#attachments").value="";renderAttachmentPreviews();send(v,files)};
function renderAttachmentPreviews(){
  const input=$("#attachments"),tray=$("#imagePreviewTray"),files=[...input.files];
  if(!tray)return;
  tray.replaceChildren();tray.hidden=!files.length;
  $("#attachmentLabel").textContent=files.length?"＋ "+files.length+" ARQUIVO(S)":"＋ IMAGENS / ARQUIVOS";
  files.forEach((file,index)=>{
    const item=document.createElement("div");item.className="image-preview-item";
    if(file.type.startsWith("image/")){
      const image=document.createElement("img");image.alt="Prévia de "+file.name;image.src=URL.createObjectURL(file);image.onload=()=>URL.revokeObjectURL(image.src);item.appendChild(image);
    }else{
      const icon=document.createElement("span");icon.className="image-preview-file-icon";icon.textContent=file.type==="application/pdf"?"PDF":"DOC";item.appendChild(icon);
    }
    const meta=document.createElement("span");meta.className="image-preview-meta";
    const name=document.createElement("b");name.textContent=file.name;const size=document.createElement("small");size.textContent=(file.size/1024/1024).toFixed(2)+" MB";
    meta.append(name,size);item.appendChild(meta);
    const remove=document.createElement("button");remove.type="button";remove.className="image-preview-remove";remove.setAttribute("aria-label","Remover "+file.name);remove.textContent="×";
    remove.addEventListener("click",()=>{const transfer=new DataTransfer();[...input.files].forEach((entry,i)=>{if(i!==index)transfer.items.add(entry)});input.files=transfer.files;renderAttachmentPreviews()});
    item.appendChild(remove);tray.appendChild(item);
  });
}
$("#attachments").onchange=renderAttachmentPreviews;

function setRoomMode(mode,enabled){
  if(mode==="search"){
    webSearchMode=enabled??!webSearchMode;
    if(webSearchMode&&imageMode)setRoomMode("image",false);
    $("#webSearchToggle").setAttribute("aria-pressed",String(webSearchMode));
    $("#webSearchToggle").classList.toggle("active",webSearchMode);
    $("#webState").textContent=webSearchMode?"ARMED":($("#webState").textContent==="ONLINE"?"ONLINE":"OFF");
  }
  if(mode==="image"){
    imageMode=enabled??!imageMode;
    $("#imageModeToggle").setAttribute("aria-pressed",String(imageMode));
    $("#imageModeToggle").classList.toggle("active",imageMode);
    if(imageMode){setRoomMode("search",false);$("#input").placeholder="Descreva a imagem que deseja criar ou editar…";$("#liveText").textContent="Modo visual ativo: anexe uma referência para editar ou descreva uma imagem para criar."}
    else $("#input").placeholder="Mensagem para Jâmes…";
  }
}
$("#webSearchToggle").onclick=()=>setRoomMode("search");
$("#imageModeToggle").onclick=()=>setRoomMode("image");
function appendGeneratedImage(data,text){
  const wrap=document.createElement("div");wrap.className="msg bot image-result";
  if(text){const p=document.createElement("p");p.textContent=text;wrap.appendChild(p)}
  const img=document.createElement("img");img.alt="Imagem gerada pelo Jâmes";img.src="data:"+data.mimeType+";base64,"+data.data;wrap.appendChild(img);
  const link=document.createElement("a");link.href=img.src;link.download="james-imagem-gerada."+((data.mimeType||"image/png").includes("jpeg")?"jpg":"png");link.textContent="BAIXAR IMAGEM ↧";wrap.appendChild(link);
  msgs.appendChild(wrap);msgs.scrollTop=msgs.scrollHeight;
}
async function generateImage(prompt,files=[],alreadyAdded=false){
  prompt=String(prompt||"").trim();if(!prompt&&files.length)prompt="Crie uma versão visual aprimorada da imagem anexada, preservando o assunto principal.";if(!prompt){$("#input").focus();return}
  if(files.length>3){add("Envie no máximo três imagens por vez.");return}
  if(files.some(file=>{const mime=file.type||"";return !["image/jpeg","image/png","image/webp"].includes(mime)||file.size>5*1024*1024})){add("Use imagens JPG, PNG ou WebP de até 5 MB cada.");return}
  let attachments=[];
  try{attachments=await Promise.all(files.map(file=>fileToDataUrl(file)))}catch(error){add(error.message);return}
  add(prompt,"user");busy=true;
  const sendButton=$("#form button");sendButton.disabled=true;sendButton.textContent="GERANDO…";
  const waiting=document.createElement("div");waiting.className="msg bot typing";waiting.textContent="GERAÇÃO DE IMAGEM / PROCESSANDO";msgs.appendChild(waiting);msgs.scrollTop=msgs.scrollHeight;
  $("#liveText").textContent="Solicitação enviada ao modelo visual.";
  try{
    const response=await fetch(API+"?action=generate-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,attachments}),cache:"no-store"});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.ok||!data.image?.data)throw new Error(data.error||data.reply||data.errorCode||"O modelo visual não retornou uma imagem.");
    waiting.remove();
    const note=data.text||"Imagem gerada.";
    appendGeneratedImage(data.image,note);
    chat.push({role:"model",text:note||"Imagem gerada pelo Jâmes."});chat=chat.slice(-40);localStorage.setItem(CHAT_KEY,JSON.stringify(chat));
    $("#liveText").textContent="Imagem recebida.";
  }catch(error){waiting.remove();add("Não foi possível gerar a imagem: "+error.message);$("#liveText").textContent="Falha no serviço de imagem."}
  finally{busy=false;sendButton.disabled=false;sendButton.innerHTML="ENVIAR <span>↗</span>";window.JamesWorkspace?.persist();setRoomMode("image",false)}
}
document.querySelectorAll("[data-room-action]").forEach(button=>button.addEventListener("click",()=>{
  const name=button.dataset.roomAction;
  if(name==="control"){window.JamesDesktop?.open("lab");return}
  const tab=document.querySelector('.tab[data-tab="'+name+'"]');if(tab)tab.click();
}));

async function openWebcamsPanel(placeQuery=""){
  let panel=$("#jamesWebcamsPanel");
  if(!panel){
    panel=document.createElement("section");panel.id="jamesWebcamsPanel";panel.className="james-webcams-panel";
    panel.innerHTML='<div class="james-webcams-head"><div><span>JÂMES FIELD INTELLIGENCE / BA-01</span><h2>CENTRAL DE OBSERVAÇÃO REGIONAL</h2><p>Campo Alegre de Lourdes · Bahia · imagens públicas verificadas por fonte.</p></div><div class="james-webcams-head-actions"><button type="button" id="jamesWebcamsClose" aria-label="Fechar">×</button></div></div><div class="james-webcams-controls"><button type="button" id="jamesWebcamsLocate">⌖ PERTO DE MIM</button><label>RAIO<select id="jamesWebcamsRadius"><option value="10">10 km</option><option value="25" selected>25 km</option><option value="50">50 km</option><option value="100">100 km</option><option value="250">250 km</option></select></label></div><div class="james-planetary-sourcebar"><button type="button" id="jamesNasaSatellite">VISÃO DE SATÉLITE · NASA</button><a href="https://worldview.earthdata.nasa.gov/" target="_blank" rel="noopener">ABRIR NASA WORLDVIEW ↗</a></div><section id="jamesCampoAlegreVisual" class="james-local-visual-monitor"><div class="james-local-visual-head"><div><b>CAMPO ALEGRE DE LOURDES · SETOR NORTE DA AMÉRICA DO SUL</b><small>PAINEL PRINCIPAL · SATÉLITE GOES-19 / NOAA · CICLO DE IMAGENS DE 10 MIN</small></div><span class="james-field-live"><i></i> FONTE EXTERNA</span></div><div class="james-local-goes-frame"><iframe src="https://www.star.nesdis.noaa.gov/GOES/sector_band.php?band=GEOCOLOR&amp;length=12&amp;sat=G19&amp;sector=nsa" title="GOES-19 NOAA — imagens de satélite do norte da América do Sul" loading="eager" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div><div class="james-local-visual-head james-local-secondary-head"><div><b>MAPA METEOROLÓGICO LOCAL</b><small>CAMADAS DE NUVENS E PRECIPITAÇÃO · ZOOM EARTH</small></div><a href="https://zoom.earth/places/brazil/campo-alegre-de-lourdes/" target="_blank" rel="noopener">ABRIR MAPA ↗</a></div><div class="james-local-visual-frame"><iframe src="https://zoom.earth/places/brazil/campo-alegre-de-lourdes/" title="Zoom Earth — mapa meteorológico de Campo Alegre de Lourdes" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div><div class="james-local-visual-links"><a href="https://www.star.nesdis.noaa.gov/GOES/sector.php?sat=G19&amp;sector=nsa" target="_blank" rel="noopener">NOAA · IMAGENS REGIONAIS E HISTÓRICO ↗</a><a href="https://www.ba.gov.br/inema/tempo-e-clima/satelite-e-radar" target="_blank" rel="noopener">INEMA · SATÉLITE E RADAR DA BAHIA ↗</a><a href="https://www.cptec.inpe.br/dsat/" target="_blank" rel="noopener">INPE · IMAGENS GOES-19 ↗</a></div><p>O GOES-19 mostra nuvens e sistemas meteorológicos em escala regional, com imagens atualizadas aproximadamente a cada 10 minutos. Não mostra ruas, pessoas ou interiores. O mapa local é uma camada meteorológica, não uma câmera terrestre.</p><small id="jamesCampoAlegreVisualStatus">Preparando busca de câmeras públicas em até 250 km da sede municipal (-9,5165, -43,0105)…</small></section><section id="jamesNasaSatelliteView" class="james-nasa-satellite" hidden><div class="james-nasa-satellite-head"><b>OBSERVAÇÃO DA TERRA · NASA GIBS</b><span id="jamesNasaSatelliteDate"></span></div><img id="jamesNasaSatelliteImage" alt="Imagem global de satélite fornecida pela NASA" loading="lazy"><p>Imagem de observação terrestre, não vídeo ao vivo. A atualização depende da passagem do satélite e do processamento do produto.</p><a href="https://nasa-gibs.github.io/gibs-api-docs/" target="_blank" rel="noopener">Documentação NASA GIBS ↗</a><button type="button" id="jamesNasaAnalyze">ANALISAR IMAGEM COM IA</button><p id="jamesNasaAnalysisStatus" role="status">A análise é feita sob solicitação; não é uma detecção automática contínua.</p></section><section id="jamesPlanetaryMonitor" class="james-planetary-monitor"><div class="james-planetary-monitor-head"><b>MONITORAMENTO AUTOMÁTICO · 15 MIN</b><button type="button" id="jamesPlanetaryRefresh">ATUALIZAR</button></div><p id="jamesPlanetaryStatus" role="status">Aguardando consulta ao histórico do monitoramento.</p><div id="jamesPlanetaryEvents" class="james-planetary-events"></div><small>Fontes: NASA EONET, USGS, NOAA SWPC e Open-Meteo (condições de Campo Alegre de Lourdes). A coleta ocorre no Worker a cada 15 minutos, mesmo quando a interface está fechada. Dados de modelo meteorológico não equivalem a uma estação local.</small></section><div class="james-webcams-global"><label>CONTINENTE<select id="jamesWebcamsContinent"><option value="">Escolha um continente</option></select></label><label>PAÍS<select id="jamesWebcamsCountry"><option value="">Escolha um país</option></select></label><button type="button" id="jamesWebcamsGlobalSearch">BUSCAR NO MUNDO</button></div><details class="james-webcams-advanced"><summary>FILTROS AVANÇADOS · COORDENADAS E ÁREA</summary><div class="james-webcams-manual"><input id="jamesWebcamsCoords" inputmode="decimal" placeholder="Latitude, longitude (ex.: -23.55, -46.63)"><button type="button" id="jamesWebcamsSearch">BUSCAR COORDENADAS</button></div><div class="james-webcams-manual"><input id="jamesWebcamsBbox" inputmode="decimal" placeholder="Área: norte, leste, sul, oeste"><button type="button" id="jamesWebcamsAreaSearch">BUSCAR ÁREA</button></div></details><p id="jamesWebcamsStatus" role="status">Carregando catálogo geográfico…</p><div id="jamesWebcamsResults" class="james-webcams-results"></div><button type="button" id="jamesWebcamsMore" hidden>CARREGAR MAIS CÂMERAS</button><footer>Webcams provided by <a href="https://www.windy.com/" target="_blank" rel="noopener">windy.com</a> · Imagens e transmissões pertencem aos respectivos operadores. As consultas são renovadas a cada 8 minutos enquanto o painel fica aberto; fechar o painel interrompe a atualização automática.</footer>';
    document.body.appendChild(panel);
    // Reorganiza os módulos em uma central visual única: eventos, imagem principal e rede de câmeras.
    const commandLayout=document.createElement("div");commandLayout.className="james-command-layout";
    const leftRail=document.createElement("aside");leftRail.className="james-command-rail james-command-left";
    const mainStage=document.createElement("main");mainStage.className="james-command-stage";
    const rightRail=document.createElement("aside");rightRail.className="james-command-rail james-command-right";
    const commandStamp=document.createElement("div");commandStamp.className="james-command-stamp";
    commandStamp.innerHTML='<b>JÂMES / FIELD INTELLIGENCE</b><span>CAMPO ALEGRE DE LOURDES · BA</span><small>REDE DE OBSERVAÇÃO PÚBLICA · FONTES IDENTIFICADAS</small>';
    const cameraWall=document.createElement("section");cameraWall.className="james-command-camera-wall";
    cameraWall.innerHTML='<div class="james-command-module-head"><div><b>PAINEL DE TRANSMISSÕES PÚBLICAS</b><small>IMAGENS E VÍDEOS RETORNADOS PELO CATÁLOGO · SEM FEEDS SIMULADOS</small></div><span id="jamesCameraWallCount">AGUARDANDO BUSCA</span></div><div class="james-camera-wall-intro"><div class="james-camera-wall-orbit">◉</div><div><b>REDE DE OBSERVAÇÃO</b><p>As câmeras encontradas aparecem abaixo com imagem, localização, estado informado pelo provedor e acesso à fonte original. Uma miniatura não é necessariamente vídeo ao vivo.</p></div></div><div class="james-camera-wall-links"><a href="https://agenciasertao.com/tempo/cameras/bahia/" target="_blank" rel="noopener">REDE ESTADUAL · BAHIA ↗</a><a href="https://agenciasertao.com/tempo/?camada=cameras" target="_blank" rel="noopener">MAPA NACIONAL DE CÂMERAS ↗</a></div>';
    const sourcebar=panel.querySelector(".james-planetary-sourcebar"),visual=$("#jamesCampoAlegreVisual"),nasa=$("#jamesNasaSatelliteView"),planetary=$("#jamesPlanetaryMonitor");
    const globalFilters=panel.querySelector(".james-webcams-global"),advancedFilters=panel.querySelector(".james-webcams-advanced");
    const webcamStatus=$("#jamesWebcamsStatus"),webcamResults=$("#jamesWebcamsResults"),webcamMore=$("#jamesWebcamsMore"),webcamControls=panel.querySelector(".james-webcams-controls");
    if(sourcebar)leftRail.append(sourcebar);
    if(planetary)leftRail.append(planetary);
    if(nasa)leftRail.append(nasa);
    if(visual)mainStage.append(visual);
    mainStage.append(cameraWall);
    if(webcamControls)rightRail.append(webcamControls);
    if(globalFilters)rightRail.append(globalFilters);
    if(advancedFilters)rightRail.append(advancedFilters);
    if(webcamStatus)mainStage.append(webcamStatus);
    if(webcamResults)mainStage.append(webcamResults);
    if(webcamMore)mainStage.append(webcamMore);
    commandLayout.append(leftRail,mainStage,rightRail);
    const sourceFooter=panel.querySelector("footer");
    panel.append(commandStamp,commandLayout);
    if(sourceFooter)panel.append(sourceFooter);
    const goesFrame=visual?.querySelector(".james-local-goes-frame iframe");
    if(goesFrame){goesFrame.src="https://www.goes.noaa.gov/sector_band.php?band=GEOCOLOR&length=24&sat=G19&sector=nsa";goesFrame.title="NOAA GOES-19 — ciclo de quatro horas do setor norte da América do Sul";}
    const goesCaption=visual?.querySelector(".james-local-visual-head small");
    if(goesCaption)goesCaption.textContent="GOES-19 GEOCOLOR · LOOP DE 4 HORAS · 24 IMAGENS · ATUALIZAÇÃO A CADA 10 MIN";
    let activeQuery=null,nextOffset=null,metaLoaded=false;
    $("#jamesWebcamsClose").onclick=()=>{panel.classList.remove("open");clearInterval(panel._planetaryRefreshTimer);panel._planetaryRefreshTimer=null;clearInterval(panel._webcamRefreshTimer);panel._webcamRefreshTimer=null};
    const monitorStatus=$("#jamesPlanetaryStatus"),monitorHost=$("#jamesPlanetaryEvents");
    const loadPlanetaryMonitor=async()=>{
      monitorStatus.textContent="Consultando o último ciclo automático…";
      try{
        const response=await fetch(API+"?action=planetary-monitor&limit=30",{cache:"no-store"}),data=await response.json().catch(()=>({}));
        if(!response.ok||!data.ok)throw new Error(data.errorCode==="PLANETARY_MIGRATION_REQUIRED"?"O histórico ainda aguarda a migração do banco de dados.":data.errorCode||"Monitoramento indisponível.");
        const run=data.latestRun;
        monitorStatus.textContent=run?"Última coleta: "+new Date(run.completed_at+"Z").toLocaleString("pt-BR")+" · "+run.status.toUpperCase()+" · "+run.events_seen+" eventos registrados.":"A primeira coleta automática ainda não foi executada.";
        if(run?.sources?.length)monitorStatus.textContent+=" Fontes: "+run.sources.map(item=>item.name+(item.ok?" ✓":" indisponível")).join(" · ");
        monitorHost.replaceChildren();
        (data.events||[]).forEach(item=>{
          const card=document.createElement("article");card.className="james-planetary-event severity-"+item.severity;
          const meta=document.createElement("small");meta.textContent=item.source+" · "+String(item.severity||"info").toUpperCase();
          const title=document.createElement("b");title.textContent=item.title;
          const date=document.createElement("small");date.textContent="Detectado: "+new Date(item.last_seen_at+"Z").toLocaleString("pt-BR");
          card.append(meta,title,date);
          if(item.source_url){const link=document.createElement("a");link.href=item.source_url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="ABRIR FONTE ↗";card.appendChild(link)}
          monitorHost.appendChild(card);
        });
        if(!data.events?.length){const empty=document.createElement("p");empty.textContent="Nenhum evento aberto retornado pelas fontes nesta coleta.";monitorHost.appendChild(empty)}
      }catch(error){monitorStatus.textContent="Monitoramento: "+error.message}
    };
    panel._loadPlanetaryMonitor=loadPlanetaryMonitor;
    $("#jamesPlanetaryRefresh").onclick=loadPlanetaryMonitor;
    $("#jamesNasaAnalyze").onclick=async()=>{
      const button=$("#jamesNasaAnalyze"),status=$("#jamesNasaAnalysisStatus");
      const date=$("#jamesNasaSatelliteDate").textContent.match(/\d{4}-\d{2}-\d{2}/)?.[0]||new Date(Date.now()-86400000).toISOString().slice(0,10);
      button.disabled=true;button.textContent="ANALISANDO…";status.textContent="Obtendo imagem NASA e executando análise visual.";
      try{
        const response=await fetch(API+"?action=analyze-satellite",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({date}),cache:"no-store"});
        const data=await response.json().catch(()=>({}));
        if(!response.ok||!data.ok)throw new Error(data.error||data.errorCode||"Análise indisponível.");
        status.textContent="ANÁLISE · "+data.source+" · "+data.date+" · "+data.model+"\n\n"+data.analysis+"\n\n"+data.note;
      }catch(error){status.textContent="Análise não concluída: "+error.message}
      finally{button.disabled=false;button.textContent="ANALISAR IMAGEM COM IA"}
    };
    $("#jamesNasaSatellite").onclick=()=>{
      const view=$("#jamesNasaSatelliteView"),img=$("#jamesNasaSatelliteImage"),dateLabel=$("#jamesNasaSatelliteDate");
      view.hidden=!view.hidden;
      if(view.hidden)return;
      const date=new Date(Date.now()-86400000).toISOString().slice(0,10);
      dateLabel.textContent="DATA DO PRODUTO: "+date;
      const params=new URLSearchParams({SERVICE:"WMS",REQUEST:"GetMap",VERSION:"1.1.1",LAYERS:"MODIS_Terra_CorrectedReflectance_TrueColor",STYLES:"",SRS:"EPSG:4326",BBOX:"-180,-90,180,90",WIDTH:"1600",HEIGHT:"800",FORMAT:"image/jpeg",TIME:date});
      img.src="https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?"+params.toString();
      img.onerror=()=>{dateLabel.textContent="Imagem indisponível para "+date+". Consulte NASA Worldview para datas e camadas disponíveis.";};
    };
    const status=$("#jamesWebcamsStatus"),host=$("#jamesWebcamsResults"),more=$("#jamesWebcamsMore");
    const loadMeta=async()=>{
      if(metaLoaded)return;
      const response=await fetch(API+"?action=webcams-meta",{cache:"no-store"}),data=await response.json().catch(()=>({}));
      if(!response.ok||!data.ok)throw new Error(data.error||data.errorCode||"Catálogo geográfico indisponível.");
      const alphabetical=(items)=>[...(Array.isArray(items)?items:[])].sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"pt-BR",{sensitivity:"base"}));
      alphabetical(data.continents).forEach(item=>{const o=document.createElement("option");o.value=item.code;o.textContent=item.name;$("#jamesWebcamsContinent").appendChild(o)});
      alphabetical(data.countries).forEach(item=>{const o=document.createElement("option");o.value=item.code;o.textContent=item.name;$("#jamesWebcamsCountry").appendChild(o)});
      metaLoaded=true;
    };
    const render=cam=>{
      const card=document.createElement("article");card.className="james-webcam-card";
      const title=document.createElement("b");title.textContent=cam.title||cam.name||"Webcam pública";card.appendChild(title);
      const loc=cam.location||{},place=document.createElement("small");place.textContent=[loc.city,loc.region,loc.country].filter(Boolean).join(", ")||"Localização informada pelo provedor";card.appendChild(place);
      const current=cam.images?.current||{},sizes=cam.images?.sizes||{},candidate=current.preview||current.icon||current.thumbnail||sizes.thumbnail?.url||sizes.medium?.url||sizes.preview?.url||"",imageValue=typeof candidate==="string"?candidate:(candidate?.url||"");
      if(imageValue){const img=document.createElement("img");img.loading="lazy";img.src=imageValue;img.alt="Imagem pública de "+(cam.title||"webcam");img.referrerPolicy="no-referrer";card.appendChild(img)}
      const livePlayer=typeof cam.player?.live==="string"?cam.player.live:(cam.player?.live?.embed||cam.player?.live?.url||"");
      const live=Boolean(cam.player?.live),state=document.createElement("small");state.className="james-webcam-state";state.textContent=live?"TRANSMISSÃO AO VIVO DISPONÍVEL":(cam.status==="active"?"ATIVA · IMAGEM RECENTE":"IMAGEM / ESTADO DO PROVEDOR");card.appendChild(state);
      if(live&&livePlayer){const frame=document.createElement("iframe");frame.src=livePlayer;frame.title="Transmissão pública ao vivo: "+(cam.title||"webcam");frame.loading="lazy";frame.allow="autoplay; fullscreen; picture-in-picture";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";frame.className="james-webcam-live-player";card.appendChild(frame)}
      const link=cam.urls?.detail||"https://www.windy.com/webcams",open=document.createElement("a");open.href=link;open.target="_blank";open.rel="noopener";open.textContent=live?"ABRIR TRANSMISSÃO NA WINDY ↗":"ABRIR CÂMERA ↗";card.appendChild(open);host.appendChild(card);
    };
    const runSearch=async(params,append=false)=>{
      if(!append){activeQuery=params;nextOffset=0;host.replaceChildren()}
      status.textContent="Consultando a rede pública de webcams…";more.hidden=true;
      try{
        const query=new URLSearchParams({...activeQuery,limit:"50",offset:String(append?nextOffset||0:0)}),response=await fetch(API+"?action=webcams&"+query.toString(),{cache:"no-store"}),data=await response.json().catch(()=>({}));
        if(!response.ok||!data.ok)throw new Error(data.error||data.errorCode||"A consulta não foi concluída.");
        const cams=Array.isArray(data.webcams)?data.webcams:[];cams.forEach(render);nextOffset=data.nextOffset;if(cams.length&&!panel._webcamRefreshTimer)panel._webcamRefreshTimer=setInterval(()=>{if(panel.classList.contains("open")&&activeQuery)runSearch(activeQuery);},8*60*1000);
        status.textContent=(data.total||cams.length)+" câmera(s) retornadas pelo provedor. Exibindo "+cams.length+" nesta página. A atualização depende de cada operador.";
        const wallCount=$("#jamesCameraWallCount");if(wallCount)wallCount.textContent=cams.length+" FONTE(S) NESTA PÁGINA";
        const localStatus=$("#jamesCampoAlegreVisualStatus");if(localStatus&&activeQuery?.scope==="nearby")localStatus.textContent=cams.length?cams.length+" câmera(s) pública(s) retornadas pela Windy no raio selecionado. Confirme a localização e o estado de cada fonte.":"Nenhuma webcam pública foi retornada pela Windy neste raio. O feed GOES-19 continua disponível em escala regional.";
        more.hidden=nextOffset===null||nextOffset===undefined;
        if(!cams.length&&!append){const empty=document.createElement("p");empty.textContent="Nenhuma câmera encontrada nesse filtro. Experimente outro país ou continente.";host.appendChild(empty)}
      }catch(error){status.textContent=error.message;more.hidden=true;const localStatus=$("#jamesCampoAlegreVisualStatus");if(localStatus&&activeQuery?.scope==="nearby")localStatus.textContent="Busca de webcams locais indisponível: "+(error.message||"falha na consulta")+". O painel não recebeu imagens de câmeras nesta tentativa.";const help=document.createElement("p");help.className="james-webcam-diagnostic";help.textContent="Diagnóstico: "+(error.message||"falha na consulta")+". Nenhuma câmera foi simulada.";host.appendChild(help)}
    };
    panel._runNearbyWebcamSearch=(lat,lon)=>{const localStatus=$("#jamesCampoAlegreVisualStatus");if(localStatus)localStatus.textContent="Consultando webcams públicas próximas à localização autorizada…";return runSearch({scope:"nearby",lat:String(lat),lon:String(lon),radius:$("#jamesWebcamsRadius")?.value||"25"});};
    panel._runLocalWebcamSearch=()=>panel._runNearbyWebcamSearch("-9.5165","-43.0105");
    panel._runPlaceWebcamSearch=async place=>{
      const status=$("#jamesWebcamsStatus"),host=$("#jamesWebcamsResults"),more=$("#jamesWebcamsMore"),wallCount=$("#jamesCameraWallCount");
      host.replaceChildren();more.hidden=true;if(wallCount)wallCount.textContent="BUSCA POR LOCAL";
      status.textContent="Localizando "+place+" e procurando câmeras públicas próximas…";
      const localStatus=$("#jamesCampoAlegreVisualStatus");if(localStatus)localStatus.textContent="Pesquisa direcionada: "+place;
      try{
        const params=new URLSearchParams({scope:"place",place,limit:"50",offset:"0",radius:"5"});
        const response=await fetch(API+"?action=webcams-place&"+params.toString(),{cache:"no-store"});
        const data=await response.json().catch(()=>({}));
        if(!response.ok||!data.ok)throw new Error(data.error||data.errorCode||"Não foi possível localizar webcams nesse endereço.");
        const cams=Array.isArray(data.webcams)?data.webcams:[];cams.forEach(render);
        const liveCount=cams.filter(cam=>Boolean(cam.player?.live)).length;
        const resolved=data.place?.displayName||place;
        status.textContent=cams.length+" câmera(s) pública(s) em até "+(data.place?.radiusKm||5)+" km de "+resolved+". "+liveCount+" com transmissão ao vivo identificada.";
        if(wallCount)wallCount.textContent=cams.length+" CÂMERA(S) ENCONTRADA(S)";
        if(localStatus)localStatus.textContent=status.textContent;
        if(!cams.length){const empty=document.createElement("p");empty.textContent="Nenhuma webcam pública cadastrada foi encontrada nesse raio. Isso não significa que não existam câmeras privadas; elas não são acessíveis por este catálogo.";host.appendChild(empty)}
        if(cams.length&&!panel._webcamRefreshTimer)panel._webcamRefreshTimer=setInterval(()=>{if(panel.classList.contains("open"))panel._runPlaceWebcamSearch(place)},8*60*1000);
        return {count:cams.length,liveCount,place:resolved};
      }catch(error){
        status.textContent=error.message;const diagnostic=document.createElement("p");diagnostic.className="james-webcam-diagnostic";diagnostic.textContent="Busca ao vivo não concluída: "+error.message;host.appendChild(diagnostic);if(localStatus)localStatus.textContent=error.message;
        return {error:error.message,count:0,liveCount:0};
      }
    };

    more.onclick=()=>{if(nextOffset!==null)runSearch(activeQuery,true)};
    $("#jamesWebcamsLocate").onclick=()=>{
      if(!navigator.geolocation){status.textContent="Geolocalização indisponível neste navegador.";return}
      status.textContent="Solicitando permissão de localização…";
      navigator.geolocation.getCurrentPosition(pos=>runSearch({scope:"nearby",lat:String(pos.coords.latitude),lon:String(pos.coords.longitude),radius:$("#jamesWebcamsRadius").value}),err=>{status.textContent=err.code===1?"Permissão negada. Informe coordenadas manualmente.":"Localização indisponível. Informe coordenadas manualmente."},{enableHighAccuracy:false,timeout:12000,maximumAge:300000});
    };
    $("#jamesWebcamsSearch").onclick=()=>{
      const m=$("#jamesWebcamsCoords").value.trim().match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
      if(!m){status.textContent="Use latitude, longitude.";return}
      runSearch({scope:"nearby",lat:m[1],lon:m[2],radius:$("#jamesWebcamsRadius").value});
    };
    $("#jamesWebcamsGlobalSearch").onclick=()=>{
      const country=$("#jamesWebcamsCountry").value,continent=$("#jamesWebcamsContinent").value;
      if(!country&&!continent){status.textContent="Selecione um país ou continente.";return}
      runSearch({scope:"global",...(country?{country}:{continent})});
    };
    $("#jamesWebcamsAreaSearch").onclick=()=>{
      const parts=$("#jamesWebcamsBbox").value.trim().split(",").map(x=>x.trim());
      if(parts.length!==4||parts.some(x=>x===""||!Number.isFinite(Number(x)))){status.textContent="Informe norte, leste, sul, oeste.";return}
      runSearch({scope:"global",bbox:parts.join(",")});
    };
    loadMeta().then(()=>{status.textContent="Catálogo geográfico carregado. Escolha um país ou continente."}).catch(error=>{status.textContent=error.message});
  }
  panel.classList.add("open");
  panel._loadPlanetaryMonitor?.();
  let placeResult=null;
  if(placeQuery)placeResult=await panel._runPlaceWebcamSearch?.(placeQuery);
  else if(navigator.geolocation?.getCurrentPosition){
    const status=$("#jamesWebcamsStatus");if(status)status.textContent="Obtendo sua localização para procurar câmeras públicas próximas…";
    const position=await new Promise(resolve=>navigator.geolocation.getCurrentPosition(pos=>resolve({lat:pos.coords.latitude,lon:pos.coords.longitude}),()=>resolve(null),{enableHighAccuracy:false,timeout:8000,maximumAge:300000}));
    if(position)placeResult=await panel._runNearbyWebcamSearch?.(position.lat,position.lon);
    else {if(status)status.textContent="Localização não autorizada ou indisponível. Usando a região de referência configurada no Jâmes.";panel._runLocalWebcamSearch?.();}
  }else panel._runLocalWebcamSearch?.();
  if(!panel._planetaryRefreshTimer)panel._planetaryRefreshTimer=setInterval(()=>{if(panel.classList.contains("open"))panel._loadPlanetaryMonitor?.()},60000);
  return placeResult;
}
document.querySelectorAll("[data-room-tool]").forEach(button=>button.addEventListener("click",()=>{
  if(button.dataset.roomTool==="webcams"){openWebcamsPanel();return;}
  window.JamesDesktop?.open(button.dataset.roomTool);
}));
document.querySelectorAll("[data-open-lab]").forEach(button=>button.addEventListener("click",()=>{
  window.JamesDesktop?.open("lab");
}));
document.querySelectorAll(".room-mini-grid [data-seed]").forEach(button=>button.addEventListener("click",()=>{
  $("#input").value=button.dataset.seed||"";
  if(/pesquisa|web/i.test(button.dataset.seed||""))setRoomMode("search",true);
  $("#input").focus();
}));
$("#voiceChatButton").onclick=()=>$("#listen").click();
$("#settingsFromChat").onclick=()=>window.JamesDesktop?.open("control");
$("#settingsButton").onclick=()=>window.JamesDesktop?.open("control");

$("#input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("#form").requestSubmit()}});
$("#listen").onclick=()=>{if(!on){$("#liveText").textContent="Ligue o Jâmes primeiro.";return}if(voiceMode){voiceMode=false;stopListening();stopSpeech();$("#listen").querySelector("b").textContent="INICIAR CONVERSA";$("#voiceModeLabel").textContent="VOICE STANDBY";$("#mVoice").textContent="OFF";$("#liveText").textContent="Conversa por voz pausada.";$("#avatarState").textContent="EM ESPERA";return}const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){$("#liveText").textContent="Reconhecimento de voz indisponível neste navegador.";return}voiceMode=true;$("#listen").querySelector("b").textContent="ENCERRAR CONVERSA";$("#voiceModeLabel").textContent="INICIANDO VOZ";$("#mVoice").textContent="ON";$("#liveText").textContent="Conversa contínua ativada. Pode falar.";startListening()};
$("#newChat").onclick=()=>window.JamesWorkspace?.newConversation();
$("#clear").onclick=async()=>{if(!window.confirm("Apagar o histórico, as tarefas e as memórias desta sessão?"))return;let cloudMessage="O D1 não foi apagado.";try{const result=await controlRequest("clear","POST",{confirm:true});const partial=Object.values(result.cleared||{}).some(value=>value===null);cloudMessage=partial?"D1 parcialmente apagado; algumas tabelas ainda não existem.":"Dados desta sessão apagados do D1."}catch(error){cloudMessage="D1 não foi apagado: "+error.message}localStorage.removeItem(CHAT_KEY);chat=[];session="james_"+crypto.randomUUID();localStorage.setItem("james_session",session);renderChat();add("Sessão local apagada. "+cloudMessage);health()};
$$(".dial").forEach(b=>b.onclick=()=>{const a=b.dataset.action;const labels={zoom:"ZOOM MATRIX",scan:"HOLOGRAPHIC SCAN",rotate:"ORBIT ROTATION",focus:"NEURAL FOCUS"};$("#consoleReadout").textContent=labels[a]+" / ACTIVE";setState(labels[a]);setTimeout(()=>setState(on?"CORE / ONLINE":"CORE / STANDBY"),1200)});
setInterval(()=>{$("#clock").textContent=new Date().toLocaleTimeString("pt-BR");if(startedAt&&on){const s=Math.floor((Date.now()-startedAt)/1000);$("#uptime").textContent=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,"0")).join(":")}},1000);
// Stark Lab 5.1: comandos de engenharia, carteira de projetos local e modo imersivo.
const PROJECTS_KEY="james_stark_projects_v1";
function loadLabProjects(){try{return JSON.parse(localStorage.getItem(PROJECTS_KEY)||"[]")}catch{return []}}
function saveLabProjects(items){localStorage.setItem(PROJECTS_KEY,JSON.stringify(items.slice(0,40)))}
function ensureStarkStudio(){
  const lab=$("#starkLab");if(!lab||$("#starkStudio"))return;
  const studio=document.createElement("section");studio.id="starkStudio";studio.className="stark-studio";
  studio.innerHTML='<div class="studio-top"><div><span class="eyebrow">PROJECT ARCHIVE / PERSONAL R&D</span><h4>OFICINA DE PROJETOS</h4><p>Registre ideias, acompanhe etapas e retome qualquer construção neste dispositivo.</p></div><button id="immersiveMode" class="studio-action">◈ MODO IMERSIVO</button></div><form id="projectForm" class="project-form"><input id="projectName" maxlength="90" placeholder="Nome do projeto (ex.: Exoesqueleto Mk-I)" required><select id="projectType"><option>Engenharia</option><option>Hardware</option><option>Automação</option><option>Software</option><option>Pesquisa</option></select><textarea id="projectBrief" maxlength="1600" rows="2" placeholder="Objetivo, ideia ou próximo experimento..."></textarea><button type="submit">＋ REGISTRAR PROJETO</button></form><div class="project-archive-head"><b>ARQUIVO DE CONSTRUÇÕES</b><span id="projectCount">0 PROJETOS</span></div><div id="projectArchive" class="project-archive"></div><p class="studio-footnote">Os projetos ficam salvos neste navegador. A sincronização em nuvem será adicionada quando o armazenamento de projetos estiver disponível no Worker.</p>';
  const engine=document.createElement("section");engine.className="specialist-console";engine.innerHTML='<div class="studio-top"><div><span class="eyebrow">SPECIALIST RUNTIME / EXECUÇÃO REAL</span><h4>MOTORES DE CÁLCULO, FÍSICA E CAD</h4><p>Execute operações determinísticas no núcleo Jâmes. Os parâmetros devem estar em unidades SI, salvo indicação em contrário.</p></div></div><form id="specialistForm" class="project-form"><select id="specialistModule"><option value="physics-engineering">Física e engenharia · força</option><option value="mathematics">Matemática · equação quadrática</option><option value="physics-simulation">Simulação · movimento 1D</option><option value="robotics-simulation">Robótica · braço de dois elos</option><option value="electronics">Eletrônica · Lei de Ohm</option><option value="cad-3d">CAD 3D · bloco paramétrico</option></select><select id="specialistOperation"><option value="force">Força (F = m·a)</option><option value="quadratic">Equação quadrática</option><option value="motion_simulation">Simular movimento 1D</option><option value="ohms_law">Lei de Ohm</option><option value="box">Modelo CAD: bloco</option><option value="kinetic_energy">Energia cinética</option><option value="potential_energy">Energia potencial</option><option value="statistics">Estatística descritiva</option></select><textarea id="specialistParameters" rows="4" spellcheck="false">{ "massKg": 10, "accelerationMps2": 2 }</textarea><button type="submit">EXECUTAR MOTOR ESPECIALIZADO</button><pre id="specialistResult" aria-live="polite">Aguardando parâmetros e execução.</pre></form>';
  studio.appendChild(engine);
  const moduleSelect=studio.querySelector("#specialistModule"), operationSelect=studio.querySelector("#specialistOperation"), parameterInput=studio.querySelector("#specialistParameters");
  const operationDefaults={two_link_arm:'{ "link1Mm": 100, "link2Mm": 100, "joint1Deg": 0, "joint2Deg": 90 }',force:'{ "massKg": 10, "accelerationMps2": 2 }',quadratic:'{ "a": 1, "b": -3, "c": 2 }',motion_simulation:'{ "initialVelocityMps": 2, "accelerationMps2": 1, "durationS": 5, "steps": 11 }',ohms_law:'{ "voltageV": 12, "resistanceOhm": 6 }',box:'{ "widthMm": 100, "depthMm": 60, "heightMm": 20 }',kinetic_energy:'{ "massKg": 2, "velocityMps": 3 }',potential_energy:'{ "massKg": 2, "heightM": 5 }',statistics:'{ "values": [2, 4, 6, 8, 10] }'};
  const allowedByModule={"physics-engineering":["force","kinetic_energy","potential_energy","momentum","density","pressure","speed","acceleration"],mathematics:["quadratic","statistics"],"physics-simulation":["motion_simulation"],"robotics-simulation":["two_link_arm"],electronics:["ohms_law","electrical_power"],"cad-3d":["box"]};
  function syncSpecialistOptions(){const options=allowedByModule[moduleSelect.value]||[];operationSelect.replaceChildren(...options.map(value=>{const opt=document.createElement("option");opt.value=value;opt.textContent=value.replaceAll("_"," ");return opt}));parameterInput.value=operationDefaults[operationSelect.value]||"{}";}
  moduleSelect.addEventListener("change",syncSpecialistOptions);operationSelect.addEventListener("change",()=>parameterInput.value=operationDefaults[operationSelect.value]||"{}");
  syncSpecialistOptions();
  studio.querySelector("#specialistForm").onsubmit=async event=>{event.preventDefault();const output=studio.querySelector("#specialistResult");output.textContent="Executando…";try{const parameters=JSON.parse(parameterInput.value);const response=await fetch(API+"?action=specialist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({module:moduleSelect.value,operation:operationSelect.value,parameters})});const packet=await response.json();if(!response.ok||!packet.ok)throw new Error(packet.error||packet.errorCode||"Falha no motor especializado.");output.textContent=JSON.stringify(packet,null,2)}catch(error){output.textContent="ERRO: "+error.message}};
  lab.appendChild(studio);
  $("#projectForm").onsubmit=e=>{e.preventDefault();const name=$("#projectName").value.trim();if(!name)return;const items=loadLabProjects();items.unshift({id:crypto.randomUUID(),name,type:$("#projectType").value,brief:$("#projectBrief").value.trim(),stage:"Conceito",createdAt:new Date().toISOString()});saveLabProjects(items);$("#projectName").value="";$("#projectBrief").value="";renderLabProjects()};
  $("#immersiveMode").onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{$("#consoleReadout").textContent="MODO IMERSIVO NÃO DISPONÍVEL NESTE NAVEGADOR"}};
  renderLabProjects();
}
function renderLabProjects(){
  const host=$("#projectArchive");if(!host)return;const items=loadLabProjects();host.replaceChildren();$("#projectCount").textContent=items.length+" PROJETO(S)";
  if(!items.length){const empty=document.createElement("div");empty.className="project-empty";empty.textContent="Nenhuma construção registrada. Crie o primeiro projeto acima.";host.appendChild(empty);return}
  items.forEach(project=>{
    const card=document.createElement("article");card.className="project-entry";
    const info=document.createElement("div");info.className="project-entry-info";
    const title=document.createElement("b");title.textContent=project.name;
    const meta=document.createElement("small");meta.textContent=project.type+" · "+new Date(project.createdAt).toLocaleDateString("pt-BR");
    const brief=document.createElement("p");brief.textContent=project.brief||"Sem descrição adicional.";
    info.append(title,meta,brief);
    const controls=document.createElement("div");controls.className="project-entry-controls";
    const stage=document.createElement("select");["Conceito","Pesquisa","Projeto técnico","Protótipo","Testes","Concluído"].forEach(value=>{const option=document.createElement("option");option.value=value;option.textContent=value;option.selected=value===project.stage;stage.appendChild(option)});
    stage.onchange=()=>{const all=loadLabProjects();const item=all.find(x=>x.id===project.id);if(item){item.stage=stage.value;saveLabProjects(all);renderLabProjects()}};
    const resume=document.createElement("button");resume.textContent="RETOMAR COM JÂMES";resume.onclick=()=>{const prompt="Vamos retomar este projeto do meu Laboratório Jâmes. Nome: "+project.name+". Tipo: "+project.type+". Etapa atual: "+project.stage+". Contexto: "+(project.brief||"a definir")+". Faça um diagnóstico do que já existe e proponha o próximo passo concreto, com segurança, materiais, custos e testes quando aplicável.";const tab=$('.tab[data-tab="chat"]');if(tab)tab.click();$("#input").value=prompt;$("#input").focus()};
    const remove=document.createElement("button");remove.className="project-delete";remove.textContent="EXCLUIR";remove.onclick=()=>{if(!confirm("Excluir o registro deste projeto deste navegador?"))return;saveLabProjects(loadLabProjects().filter(x=>x.id!==project.id));renderLabProjects()};
    controls.append(stage,resume,remove);card.append(info,controls);host.appendChild(card);
  });
}
document.querySelectorAll(".lab-project").forEach(button=>button.addEventListener("click",()=>{
  const prompt=button.dataset.prompt||"";
  const chatTab=$(' .tab[data-tab="chat"]'.trim());
  if(chatTab)chatTab.click();
  $("#input").value=prompt;
  $("#input").focus();
  $("#liveText").textContent="Módulo de engenharia selecionado. Revise o comando e envie para iniciar o projeto.";
}));
ensureStarkStudio();
document.addEventListener("fullscreenchange",()=>{$("#immersiveMode").textContent=document.fullscreenElement?"◈ SAIR DO MODO IMERSIVO":"◈ MODO IMERSIVO"});

health();
/* Jâmes 5.2 — personal world navigation and gentle focus mode */
function openJTab(name,seed="",scrollTarget=""){
  const tab=document.querySelector('.tab[data-tab="'+name+'"]');
  if(tab)tab.click();
  if(name==="chat"&&seed){$("#input").value=seed;$("#input").focus()}
  if(scrollTarget){setTimeout(()=>document.querySelector(scrollTarget)?.scrollIntoView({behavior:"smooth",block:"start"}),120)}
}
document.querySelectorAll("[data-open-tab]").forEach(button=>button.addEventListener("click",()=>{
  openJTab(button.dataset.openTab,button.dataset.seed||"",button.dataset.scroll||"");
}));
function updateWelcome(){
  if($("#welcomeGreeting"))$("#welcomeGreeting").textContent="PROJETO INDEPENDENTE · INTELIGÊNCIA ARTIFICIAL";
  if($("#welcomeDate"))$("#welcomeDate").textContent="JÂMES / BUILD 05.3 · "+new Date().toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric"}).toUpperCase();
}
updateWelcome();
$("#pauseMode")?.addEventListener("click",()=>{
  const active=document.body.classList.toggle("gentle-mode");
  $("#pauseMode").textContent=active?"✦ SAIR DO MODO PAUSA":"☾ MODO PAUSA";
  $("#liveText").textContent=active?"Modo pausa ativado. Respire; o laboratório continua aqui quando quiser.":"Modo laboratório reativado.";
});

/* JÂMES 7.0 — local conversation archive and assistant preferences */
(()=>{
 const ARCHIVE_KEY="james_conversations_v1";
 const $=s=>document.querySelector(s);
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(ARCHIVE_KEY)||"[]");return Array.isArray(v)?v:[]}catch{return []}};
 const write=items=>localStorage.setItem(ARCHIVE_KEY,JSON.stringify(items.slice(0,12)));
 function persist(){
  const items=read(),first=chat.find(item=>item.role==="user"&&item.text);
  const title=(first?.text||"Nova conversa").replace(/\s+/g," ").slice(0,54);
  if(!chat.some(item=>String(item.text||"").trim())){render();return}
  const record={sessionId:session,title,messages:chat.slice(-30).map(item=>({role:item.role,text:String(item.text||"").slice(0,4000)})),updatedAt:new Date().toISOString()};
  write([record,...items.filter(item=>item.sessionId!==session)]);
  render();
 }
 function render(){
  const host=$("#chatHistoryList");if(!host)return;
  const query=($("#chatHistorySearch")?.value||"").trim().toLocaleLowerCase("pt-BR");
  const items=read().filter(item=>!query||item.title.toLocaleLowerCase("pt-BR").includes(query));
  host.replaceChildren();
  if(!items.length){const empty=document.createElement("div");empty.className="chat-history-empty";empty.textContent=query?"Nenhuma conversa encontrada.":"Suas conversas recentes aparecerão aqui.";host.append(empty);return}
  items.forEach(item=>{
   const row=document.createElement("div");row.className="chat-history-row";
   const button=document.createElement("button");button.type="button";button.className="chat-history-item"+(item.sessionId===session?" active":"");
   const label=document.createElement("span");label.textContent=item.title||"Nova conversa";
   const date=document.createElement("small");date.textContent=new Date(item.updatedAt).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});
   button.append(label,date);button.addEventListener("click",()=>open(item.sessionId));
   const remove=document.createElement("button");remove.type="button";remove.className="chat-history-delete";remove.textContent="×";remove.title="Excluir esta conversa";remove.setAttribute("aria-label","Excluir conversa: "+(item.title||"Nova conversa"));
   remove.addEventListener("click",event=>{event.stopPropagation();removeConversation(item.sessionId)});
   row.append(button,remove);host.append(row);
  });
 }
 function open(id){
  persist();
  const item=read().find(value=>value.sessionId===id);if(!item)return;
  session=item.sessionId;localStorage.setItem("james_session",session);
  chat=Array.isArray(item.messages)?item.messages:[];localStorage.setItem(CHAT_KEY,JSON.stringify(chat));
  renderChat();render();health();
 }
 function resetActiveConversation(){
  session="james_"+crypto.randomUUID();localStorage.setItem("james_session",session);
  chat=[];localStorage.setItem(CHAT_KEY,"[]");renderChat();render();health();
 }
 function removeConversation(id){
  if(id!==session)persist();
  write(read().filter(item=>item.sessionId!==id));
  if(id===session)resetActiveConversation();else render();
 }
 function clearConversations(){
  if(!read().length)return;
  if(!window.confirm("Excluir todas as conversas salvas neste aparelho? Esta ação não pode ser desfeita."))return;
  write([]);resetActiveConversation();
 }
 function fresh(){
  persist();
  session="james_"+crypto.randomUUID();localStorage.setItem("james_session",session);
  chat=[];localStorage.setItem(CHAT_KEY,"[]");renderChat();persist();health();
 }
 $("#chatNewConversation")?.addEventListener("click",fresh);
 $("#chatClearConversations")?.addEventListener("click",clearConversations);
 $("#chatHistorySearch")?.addEventListener("input",render);
 $("#responseStyle").value=localStorage.getItem("james_response_style")||"balanced";
 $("#customInstructions").value=localStorage.getItem("james_custom_instructions")||"";
 $("#speakReplies").checked=localStorage.getItem("james_speak_replies")==="true";
 $("#reducedMotion").checked=localStorage.getItem("james_reduced_motion")==="true";
 document.body.classList.toggle("james-reduced-motion",$("#reducedMotion").checked);
 $("#saveAssistantSettings")?.addEventListener("click",()=>{
  localStorage.setItem("james_response_style",$("#responseStyle").value);
  localStorage.setItem("james_custom_instructions",$("#customInstructions").value.trim().slice(0,2000));
  localStorage.setItem("james_speak_replies",String($("#speakReplies").checked));
  localStorage.setItem("james_reduced_motion",String($("#reducedMotion").checked));
  document.body.classList.toggle("james-reduced-motion",$("#reducedMotion").checked);
  $("#assistantSettingsStatus").textContent="Preferências salvas neste dispositivo.";
 });
 async function transferRequest(payload){
  const response=await fetch(API+"?action=device-transfer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store"});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.errorCode||"Não foi possível parear o dispositivo (HTTP "+response.status+").");
  return data;
 }
 $("#deviceShareSession")?.addEventListener("click",async()=>{
  const status=$("#deviceTransferStatus"),button=$("#deviceShareSession");
  button.disabled=true;status.textContent="Gerando código seguro...";
  try{
   const data=await transferRequest({operation:"create",sessionId:session});
   $("#deviceTransferCode").value=data.transferCode;
   try{await navigator.clipboard.writeText(data.transferCode);status.textContent="Código gerado e copiado. Cole-o no outro aparelho em até 10 minutos. Ele só funciona uma vez."}
   catch{status.textContent="Código gerado. Copie-o e digite no outro aparelho em até 10 minutos. Ele só funciona uma vez."}
  }catch(error){status.textContent="Falha: "+error.message}
  finally{button.disabled=false}
 });
 $("#deviceJoinSession")?.addEventListener("click",async()=>{
  const status=$("#deviceTransferStatus"),button=$("#deviceJoinSession"),code=$("#deviceTransferCode").value.trim();
  if(!code){status.textContent="Cole primeiro o código gerado no outro aparelho.";return}
  if(!window.confirm("Conectar este aparelho à conversa e às memórias do outro dispositivo? O histórico local atual será substituído nesta sessão."))return;
  button.disabled=true;status.textContent="Validando o código e conectando...";
  try{
   const data=await transferRequest({operation:"consume",transferCode:code});
   if(!data.sessionId)throw new Error("O servidor não retornou uma sessão válida.");
   session=data.sessionId;localStorage.setItem("james_session",session);
   const cloud=await controlRequest("history");
   chat=(cloud.messages||[]).map(item=>({role:item.role==="model"?"model":"user",text:String(item.content||"")}));
   localStorage.setItem(CHAT_KEY,JSON.stringify(chat));
   $("#deviceTransferCode").value="";
   renderChat();persist();render();health();
   status.textContent="Dispositivo conectado. Conversas, memórias e tarefas desta sessão agora usam o mesmo núcleo compartilhado.";
  }catch(error){status.textContent="Falha no pareamento: "+error.message}
  finally{button.disabled=false}
 });
 async function deviceAccessRequest(payload){
  const response=await fetch(API+"?action=device-access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store"});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||data.errorCode||"Acesso entre dispositivos indisponível (HTTP "+response.status+").");
  return data;
 }
 $("#deviceCreateRecovery")?.addEventListener("click",async()=>{
  const button=$("#deviceCreateRecovery"),status=$("#deviceRecoveryStatus"),pin=$("#deviceSetupPin").value,password=$("#deviceSetupPassword").value;
  if(!/^\d{7}$/.test(pin)||password.length<8){status.textContent="Informe o PIN de 7 algarismos e uma senha com pelo menos 8 caracteres.";return}
  button.disabled=true;status.textContent="Protegendo suas credenciais...";
  try{
   await deviceAccessRequest({operation:"set_credentials",sessionId:session,pin,password});
   $("#deviceSetupPin").value="";$("#deviceSetupPassword").value="";
   status.textContent="Credenciais de acesso e recuperação cadastradas. Guarde-as na memória; o Jâmes não armazena os valores em texto aberto.";
  }catch(error){status.textContent="Falha: "+error.message}
  finally{button.disabled=false}
 });
 $("#deviceRecoverSession")?.addEventListener("click",async()=>{
  const button=$("#deviceRecoverSession"),status=$("#deviceRecoveryStatus"),pin=$("#deviceRecoveryPin").value,password=$("#deviceRecoveryPassword").value;
  if(!/^\d{7}$/.test(pin)||!password){status.textContent="Digite o PIN e a senha cadastrados.";return}
  button.disabled=true;status.textContent="Validando acesso e restaurando sua sessão...";
  try{
   const data=await deviceAccessRequest({operation:"recover_credentials",pin,password});
   if(!data.sessionId)throw new Error("O servidor não retornou uma sessão válida.");
   session=data.sessionId;localStorage.setItem("james_session",session);
   const cloud=await controlRequest("history");
   chat=(cloud.messages||[]).map(item=>({role:item.role==="model"?"model":"user",text:String(item.content||"")}));
   localStorage.setItem(CHAT_KEY,JSON.stringify(chat));renderChat();persist();render();health();
   status.textContent="Acesso recuperado. Este aparelho está conectado à mesma sessão do Jâmes.";
   $("#deviceRecoveryPin").value="";$("#deviceRecoveryPassword").value="";
  }catch(error){status.textContent="Falha na recuperação: "+error.message}
  finally{button.disabled=false}
 });
 let deferredInstallPrompt=null;
 window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();deferredInstallPrompt=event});
 $("#deviceInstallApp")?.addEventListener("click",async()=>{
  const status=$("#deviceInstallStatus");
  if(deferredInstallPrompt){
   deferredInstallPrompt.prompt();
   const choice=await deferredInstallPrompt.userChoice;
   status.textContent=choice.outcome==="accepted"?"Instalação aceita pelo aparelho.":"Instalação não concluída.";
   deferredInstallPrompt=null;
  }else if(window.matchMedia("(display-mode: standalone)").matches){
   status.textContent="Jâmes já está instalado neste aparelho.";
  }else if(/iphone|ipad|ipod/i.test(navigator.userAgent)){
   status.textContent="No Safari: toque em Compartilhar e depois em Adicionar à Tela de Início.";
  }else{
   status.textContent="Use o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial, se disponível.";
  }
 });
 window.addEventListener("appinstalled",()=>{const status=$("#deviceInstallStatus");if(status)status.textContent="Jâmes instalado neste aparelho."});
 window.JamesWorkspace={newConversation:fresh,openConversation:open,persist,render};
 let queued=false;
 const observer=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;if(!busy)persist()})});
 observer.observe(msgs,{childList:true,subtree:true,characterData:true});
 if(chat.length)persist();else render();
 const launchTab=new URLSearchParams(location.search).get("tab");
 if(launchTab==="chat")document.querySelector('.tab[data-tab="chat"]')?.click();
 if(launchTab==="access")setTimeout(()=>$("#settingsButton")?.click(),0);
})();
