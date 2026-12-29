(()=>{
  const API=localStorage.getItem("james_api")||"https://james-ai.systemjames01.workers.dev";
  const button=document.getElementById("jamesPushEnable"),status=document.getElementById("jamesPushStatus");
  if(!button||!status)return;
  const decodeKey=value=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
  async function enable(){
    button.disabled=true;status.textContent="Preparando o canal seguro de notificações…";
    try{
      if(!("serviceWorker"in navigator)||!("PushManager"in window)||!("Notification"in window))throw new Error("Este navegador não oferece suporte a notificações push. Use Chrome no Android.");
      const configResponse=await fetch(API+"?action=push-config",{cache:"no-store"});
      const config=await configResponse.json().catch(()=>({}));
      if(!configResponse.ok||!config.publicKey)throw new Error(config.errorCode||"O servidor não disponibilizou a chave pública de notificações.");
      let permission=Notification.permission;
      if(permission==="default")permission=await Notification.requestPermission();
      if(permission!=="granted")throw new Error("A permissão de notificações não foi concedida nas configurações do Android.");
      const registration=await navigator.serviceWorker.register("./sw.js");
      await navigator.serviceWorker.ready;
      let subscription=await registration.pushManager.getSubscription();
      if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(config.publicKey)});
      const response=await fetch(API+"?action=push-subscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(subscription.toJSON()),cache:"no-store"});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!result.subscribed)throw new Error(result.error||result.errorCode||"Não foi possível registrar o dispositivo.");
      status.textContent=result.testNotificationAccepted?"Notificações ativadas. Um alerta de teste foi aceito pelo serviço de push.":"Dispositivo registrado; confirmação de entrega do teste pendente.";
      button.textContent="NOTIFICAÇÕES ATIVADAS";
    }catch(error){status.textContent="Ativação não concluída: "+(error.message||"erro desconhecido");button.disabled=false}
  }
  button.addEventListener("click",enable);
  if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});
})();
