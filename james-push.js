(()=>{
  const API=localStorage.getItem("james_api")||"https://james-ai.systemjames01.workers.dev";
  const button=document.getElementById("jamesPushEnable"),status=document.getElementById("jamesPushStatus");
  const decodeKey=value=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
  async function enable(){
    if(button){button.disabled=true;button.textContent="CONECTANDO…"}
    if(status)status.textContent="Solicitando permissão de notificações…";
    try{
      if(!("serviceWorker"in navigator)||!("PushManager"in window)||!("Notification"in window))throw new Error("Este navegador não oferece suporte a notificações push. Use Chrome no Android.");
      let permission=Notification.permission;
      if(permission==="default")permission=await Notification.requestPermission();
      if(permission!=="granted")throw new Error("Permissão não concedida. Libere as notificações do Jâmes nas configurações do Chrome/Android.");
      if(status)status.textContent="Permissão concedida. Registrando este celular…";
      const registration=await navigator.serviceWorker.register("./sw.js");
      await navigator.serviceWorker.ready;
      const configResponse=await fetch(API+"?action=push-config",{cache:"no-store"});
      const config=await configResponse.json().catch(()=>({}));
      if(!configResponse.ok||!config.publicKey)throw new Error(config.errorCode||"O servidor não disponibilizou a chave pública de notificações.");
      let subscription=await registration.pushManager.getSubscription();
      if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(config.publicKey)});
      const response=await fetch(API+"?action=push-subscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(subscription.toJSON()),cache:"no-store"});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!result.subscribed)throw new Error(result.error||result.errorCode||"Não foi possível registrar o dispositivo.");
      const message=result.testNotificationAccepted?"Permissão concedida e teste enviado ao serviço de notificações. Confira a barra de notificações do Android.":"Celular registrado. O servidor não confirmou a aceitação do alerta de teste.";
      if(status)status.textContent=message;
      if(button){button.textContent="NOTIFICAÇÕES ATIVADAS";button.disabled=false}
      return {ok:true,testNotificationAccepted:result.testNotificationAccepted===true,message};
    }catch(error){
      const message=error.message||"erro desconhecido";
      if(status)status.textContent="Ativação não concluída: "+message;
      if(button){button.disabled=false;button.textContent="ATIVAR ALERTAS NESTE CELULAR"}
      return {ok:false,message};
    }
  }
  if(button)button.addEventListener("click",()=>{enable()});
  if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});
  window.JamesPush={enable};
})();