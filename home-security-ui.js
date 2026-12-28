/* Jâmes Residential Security Panel — owner key stays in page memory only. */
(()=> {
 "use strict";
 const $=s=>document.querySelector(s);
 const root=$("#homeSecurityPanel");
 if(!root)return;
 const API="https://james-ai.systemjames01.workers.dev/?action=home";
 let ownerKey="";
 let sites=[];
 const status=$("#homeSecurityStatus");
 const list=$("#homeSecuritySites");
 const siteSelect=$("#homeDeviceSite");
 const authHeaders=()=>({"Authorization":"Bearer "+ownerKey,"Content-Type":"application/json"});
 async function call(method="GET",body=null,siteId=""){
  const url=API+(siteId?"&siteId="+encodeURIComponent(siteId):"");
  const response=await fetch(url,{method,headers:authHeaders(),...(body?{body:JSON.stringify(body)}:{}) ,cache:"no-store"});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.message||data.errorCode||"Falha na comunicação com o registro residencial.");
  return data;
 }
 function setStatus(message,kind="info"){status.textContent=message;status.dataset.state=kind}
 function renderSites(){
  list.replaceChildren();
  siteSelect.replaceChildren();
  if(!sites.length){
   const empty=document.createElement("p");empty.className="home-empty";empty.textContent="Nenhum local cadastrado.";list.append(empty);
   const option=document.createElement("option");option.value="";option.textContent="Cadastre um local primeiro";siteSelect.append(option);return;
  }
  sites.forEach(site=>{
   const row=document.createElement("article");row.className="home-site-row";
   const name=document.createElement("b");name.textContent=site.name;
   const meta=document.createElement("small");meta.textContent=(site.site_type||"residence")+" · "+site.id;
   row.append(name,meta);
   (site.devices||[]).forEach(device=>{
    const item=document.createElement("small");
    item.textContent=device.name+" · "+device.device_type+" · "+(device.trust_state||"pending_pairing");
    row.append(item);
   });
   (site.incidents||[]).forEach(incident=>{
    const alert=document.createElement("div");
    alert.className="home-security-incident";
    alert.dataset.severity=incident.severity;
    const heading=document.createElement("b");
    heading.textContent=(incident.severity==="critical"?"ALERTA CRÍTICO":"ATENÇÃO")+" · "+incident.summary;
    const detail=document.createElement("small");
    detail.textContent=incident.status+" · "+incident.created_at;
    alert.append(heading,detail);
    row.append(alert);
   });
   list.append(row);
   const option=document.createElement("option");option.value=site.id;option.textContent=site.name;siteSelect.append(option);
  });
 }
 async function refresh(){
  const data=await call();
  sites=await Promise.all((data.sites||[]).map(async site=>{
   try{const details=await call("GET",null,site.id);return {...site,devices:details.devices||[],incidents:details.incidents||[]}}
   catch{return {...site,devices:[]}}
  }));
  renderSites();
  setStatus(sites.length+" local(is) carregado(s). Inventário protegido e conectado.","success");
 }
 $("#homeSecurityConnect").addEventListener("click",async()=>{
  const value=$("#homeOwnerKey").value.trim();
  if(value.length<32){setStatus("A chave do proprietário precisa ter pelo menos 32 caracteres.","warning");return}
  ownerKey=value;
  try{await refresh();$("#homeOwnerKey").value="";$("#homeOwnerKey").placeholder="Chave ativa somente nesta página";$("#homeSecurityDisconnect").hidden=false}
  catch(error){ownerKey="";setStatus(error.message,"error")}
 });
 $("#homeSecurityDisconnect").addEventListener("click",()=>{
  ownerKey="";sites=[];renderSites();$("#homeOwnerKey").value="";$("#homeOwnerKey").placeholder="Cole a chave privada do proprietário";$("#homeSecurityDisconnect").hidden=true;setStatus("Sessão residencial encerrada. Chave descartada da memória da página.");
 });
 $("#homeCreateSite").addEventListener("click",async()=>{
  if(!ownerKey){setStatus("Conecte o acesso do proprietário primeiro.","warning");return}
  const name=$("#homeSiteName").value.trim();if(!name){setStatus("Informe o nome do local.","warning");return}
  try{await call("POST",{operation:"createSite",name,siteType:$("#homeSiteType").value});$("#homeSiteName").value="";await refresh()}
  catch(error){setStatus(error.message,"error")}
 });
 $("#homeCreateDevice").addEventListener("click",async()=>{
  if(!ownerKey){setStatus("Conecte o acesso do proprietário primeiro.","warning");return}
  const siteId=siteSelect.value,name=$("#homeDeviceName").value.trim(),deviceType=$("#homeDeviceType").value;
  if(!siteId||!name){setStatus("Escolha um local e informe o nome do dispositivo.","warning");return}
  try{await call("POST",{operation:"createDevice",siteId,name,deviceType});$("#homeDeviceName").value="";setStatus("Dispositivo registrado como pendente de pareamento. Ainda não está conectado nem monitorando.","success")}
  catch(error){setStatus(error.message,"error")}
 });
 $("#homeSecurityPanel").addEventListener("click",async e=>{
  if(e.target.closest("[data-home-refresh]")){if(!ownerKey){setStatus("Conecte o acesso do proprietário primeiro.","warning");return}try{await refresh()}catch(error){setStatus(error.message,"error")}}
 });
})();
