"use strict";
// La suscripción es del equipo y la selección de tipos, de la cuenta.
// Ninguna se guarda en los presupuestos, la agenda ni el libro de clientes.
(function(){
  // Uri.Builder de Android codifica la barra del fragmento al reabrir la app.
  const readLaunch=()=>location.hash.replace(/%2f/i,"/").match(/^#android(-sin-avisos)?(?:\/(avisos|enlaces|facturacion|correo|search-console))?$/);
  const launch=readLaunch();
  const embedded=document.referrer.startsWith("android-app://ar.com.cardenasyasociados.gestor/")||
    document.referrer==="android-app://ar.com.cardenasyasociados.gestor";
  const marker="cya-gestor-android-v1",storage="cya-gestor-avisos-v1";
  let app=!!launch||embedded,blocked=!!launch?.[1];
  try{
    if(launch)sessionStorage.setItem(marker,blocked?"blocked":"app");
    else if(sessionStorage.getItem(marker)){
      app=true;blocked=sessionStorage.getItem(marker)==="blocked";
    }
  }catch{}
  if(launch)try{history.replaceState(history.state,"",location.pathname+location.search+(launch[2]?"#"+launch[2]:""))}catch{}
  const android=/Android/i.test(navigator.userAgent+" "+(navigator.userAgentData?.platform||""));
  const supported=()=>window.isSecureContext&&"serviceWorker" in navigator&&"PushManager" in window&&
    "Notification" in window&&typeof Notification.requestPermission==="function";
  const wait=(task,ms)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error("No se pudo establecer la conexión. Volvé a intentar.")),ms);
    Promise.resolve(task).then(resolve,reject).finally(()=>clearTimeout(timer));
  });
  const raw=value=>Uint8Array.from(atob(value.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
  const sameKey=(sub,key)=>!sub?.options?.applicationServerKey||(
    sub.options.applicationServerKey.byteLength===key.length&&new Uint8Array(sub.options.applicationServerKey).every((x,i)=>x===key[i]));
  function preference(){
    try{const info=JSON.parse(localStorage.getItem(storage));if(/^[a-f0-9]{32}$/.test(info?.device))return info}catch{}
    return {mode:"new",device:null};
  }
  function remember(value){
    localStorage.setItem(storage,JSON.stringify(value));
    if(preference().device!==value.device)throw Error("Activá el almacenamiento en este dispositivo.");
  }
  const freshId=()=>crypto.randomUUID().replaceAll("-","");
  async function download(call){
    const {data,sha256,version}=await call();
    const body=raw(data);
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",body)),b=>b.toString(16).padStart(2,"0")).join("");
    if(version!==1||digest!==sha256||!body.length)throw Error("No se pudo comprobar el instalador. Volvé a descargarlo.");
    const href=URL.createObjectURL(new Blob([body],{type:"application/vnd.android.package-archive"}));
    const link=document.createElement("a");
    link.href=href;link.download="Gestor-CyA-1.0.apk";link.hidden=true;
    document.body.appendChild(link);
    try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(href),60000)}
  }
  function mountChoices(el,request,toast){
    const dialog=el("push-choices"),button=el("push-choose");
    if(!dialog?.querySelectorAll||!button)return;
    const options=el("push-options"),summary=el("push-summary"),status=el("push-options-status");
    const save=el("push-save"),reload=el("push-reload"),exit=el("push-exit"),cancel=el("push-cancel");
    const inputs=Array.from(dialog.querySelectorAll('input[type="checkbox"]'));
    const presets=Array.from(dialog.querySelectorAll("[data-preset]"));
    const keys=inputs.map(i=>i.value);
    const groups={all:keys,problems:inputs.filter(i=>i.closest("#push-problems")).map(i=>i.value),reservations:["confirm"]};
    const matches=(a,b)=>a.length===b.length&&a.every(key=>b.includes(key));
    const selected=()=>inputs.filter(i=>i.checked).map(i=>i.value);
    const activePreset=types=>presets.find(p=>matches(types,groups[p.dataset.preset]));
    const query=body=>request(body,AbortSignal.timeout(15000));
    let saved=null,editing=null,busy=false,epoch=0,previewing=false,lastRead=0;
    function sync(value){
      if(!Number.isSafeInteger(value?.revision)||value.revision<0||!Array.isArray(value.types)||
         !value.types.length||new Set(value.types).size!==value.types.length||!value.types.every(t=>keys.includes(t)))return false;
      if(saved&&value.revision<saved.revision)return false;
      saved=value;lastRead=Date.now();
      const preset=activePreset(value.types);
      summary.textContent=preset?.textContent||("A medida · "+value.types.length);
      return true;
    }
    function message(text="",error=false){
      status.textContent=text;status.hidden=!text;
      status.classList.toggle("push-error",error);
    }
    function update(){
      const values=selected(),preset=activePreset(values);
      for(const p of presets)p.setAttribute("aria-pressed",String(p===preset));
      save.disabled=busy||!editing||!values.length||matches(values,editing.types);
    }
    function fill(types){
      for(const input of inputs)input.checked=types.includes(input.value);
      message();update();
    }
    function lock(waiting,saving=false){
      busy=waiting;
      dialog.setAttribute("aria-busy",String(waiting));
      exit.disabled=cancel.disabled=saving;
      options.inert=waiting||!reload.hidden;
      save.textContent=saving?"Guardando…":"Guardar";
      save.hidden=!reload.hidden;
      update();
    }
    function display(){
      editing=saved;
      options.hidden=false;
      fill(editing.types);
      lock(false);
    }
    async function load(){
      const id=++epoch;
      reload.hidden=true;options.hidden=true;editing=null;
      message("Cargando tu selección…");lock(true);
      try{
        const value=await query({op:"preferences"});
        if(!dialog.open||epoch!==id)return;
        if(!sync(value))throw Error();
        display();
      }catch{
        if(!dialog.open||epoch!==id)return;
        message("No se pudo cargar tu selección. Revisá tu conexión.",true);
        reload.hidden=false;lock(false);
      }
    }
    button.hidden=false;
    button.onclick=()=>{
      if(dialog.open)return;
      reload.hidden=true;dialog.showModal();
      dialog.querySelector(".push-scroll").scrollTop=0;
      if(saved&&Date.now()-lastRead<15000)display();
      else load();
    };
    reload.onclick=load;
    exit.onclick=cancel.onclick=()=>{if(!cancel.disabled)dialog.close()};
    dialog.addEventListener("cancel",event=>{if(cancel.disabled)event.preventDefault()});
    dialog.addEventListener("close",()=>{
      if(dialog.open)return;
      epoch++;editing=null;previewing=false;
      options.hidden=reload.hidden=true;message();lock(false);
    });
    for(const preset of presets)preset.onclick=()=>fill(groups[preset.dataset.preset]);
    options.onchange=()=>{
      const any=selected().length>0;
      message(any?"":"Elegí al menos un tipo de aviso.",!any);
      update();
    };
    save.onclick=async()=>{
      if(busy||save.disabled||!editing)return;
      const id=++epoch,types=selected();
      message();lock(true,true);
      try{
        const reply=await query({op:"savePreferences",types,revision:editing.revision});
        if(!dialog.open||epoch!==id)return;
        if(!sync(reply)||!matches(reply.types,types))throw Error();
        lock(false);dialog.close();toast("Selección de avisos guardada.");
      }catch(error){
        if(!dialog.open||epoch!==id)return;
        lastRead=0;
        if(error.status===409){
          reload.hidden=false;
          message("Tu selección cambió en otro dispositivo. Volvé a cargarla antes de editar.",true);
        }else message("No se pudo confirmar el cambio. Volvé a intentarlo.",true);
        lock(false);
      }
    };
    return {sync,
      async preview(){
        if(dialog.open||previewing||Date.now()-lastRead<60000)return;
        const id=epoch;previewing=true;
        try{
          const data=await query({op:"preferences"});
          if(epoch===id)sync(data);
        }catch{}finally{if(epoch===id)previewing=false}
      },
      reset(){
        epoch++;saved=editing=null;lastRead=0;previewing=false;
        summary.textContent="";
        if(dialog.open)dialog.close();
        options.hidden=reload.hidden=true;fill([]);lock(false);
      }
    };
  }
  function mount({el,request,toast,open,install}){
    const box=el("push-device"),toggle=el("push-toggle"),test=el("push-test");
    const feedback=el("push-feedback"),retry=el("push-retry"),settings=el("push-settings");
    const fallback="Recibí notificaciones aunque el Gestor esté cerrado.";
    const choices=mountChoices(el,request,toast);
    let running=false,busy=false,enabled=false,generation=0,task=null,scope=null;
    let pending=location.hash==="#avisos";
    const api=(op,device,more={})=>request({op,device,...more},AbortSignal.timeout(15000));
    function report(text="",bad=false){
      feedback.hidden=!text;feedback.textContent=text;
      feedback.classList.toggle("push-error",bad);
    }
    function state(label,description,on=false,can=true){
      el("push-state").textContent=label;
      el("push-description").textContent=description;
      enabled=on;
      toggle.setAttribute("aria-checked",String(on));
      toggle.title=on?"Desactivar avisos":"Activar avisos";
      toggle.hidden=!can;
      test.hidden=!on;
      box.classList.toggle("push-enabled",on);
      retry.hidden=true;
    }
    function render(){
      box.hidden=settings.hidden=!running;
      el("push-android").hidden=app||/iPhone|iPad|iPod/.test(navigator.userAgent);
      if(!supported()){
        state("No disponibles en este navegador",android?"Abrí la app de Android con Chrome actualizado.":"Usá un navegador compatible con avisos o la app para Android.",false,false);
        return;
      }
      if(blocked||Notification.permission==="denied"){
        state("Permiso desactivado",blocked?"En Ajustes de Android, abrí Aplicaciones, Gestor CyA y Notificaciones. Permití los avisos y volvé a abrir la app.":"Permití las notificaciones de este sitio en el navegador y volvé a abrir el Gestor.",false,false);
        retry.hidden=false;
        return;
      }
      if(enabled)state("Activos en este dispositivo","Los avisos no muestran datos de los clientes.",true);
      else state("Desactivados en este dispositivo",fallback);
    }
    async function registration(){
      if(!scope){
        const result=await wait(navigator.serviceWorker.ready,14000);
        if(result.scope!==new URL("./",location.href).href||!result.pushManager)throw Error("Actualizá el Gestor para recibir avisos.");
        scope=result;
      }
      return scope;
    }
    async function remove(sub){
      if(sub)await sub.unsubscribe();
      if(scope?.getNotifications){
        const list=await scope.getNotifications().catch(()=>[]);
        for(const item of list)if(item.data?.gestor)item.close();
      }
    }
    function run(job,opening=false){
      if(busy||!running)return task;
      const epoch=generation;
      const live=()=>running&&generation===epoch;
      busy=toggle.disabled=test.disabled=retry.disabled=true;
      box.setAttribute("aria-busy","true");
      report();
      task=(async()=>{
        try{await job(live)}
        catch(e){
          if(!live())return;
          const denied=blocked||!supported()||Notification.permission==="denied";
          if(e.name==="NotAllowedError"||denied){enabled=false;render()}
          else{
            const text=e.name==="Error"&&e.message&&!/fetch|network|load failed/i.test(e.message)?e.message:"Revisá tu conexión e intentá de nuevo.";
            report(text,true);retry.hidden=false;
            if(opening&&app)toast("Revisá los avisos de la Turnera en Configuración.");
          }
        }finally{
          if(live()){
            busy=toggle.disabled=test.disabled=retry.disabled=false;
            box.setAttribute("aria-busy","false");
          }
        }
      })();
      return task;
    }

    async function clear(pref){
      const server=api("disable",pref.device);
      const local=(async()=>{
        if("serviceWorker" in navigator){
          const reg=scope||await navigator.serviceWorker.getRegistration("./");
          if(!reg?.pushManager)return false;
          scope=reg;
          await remove(await reg.pushManager.getSubscription());
          return !(await reg.pushManager.getSubscription());
        }
        return false;
      })();
      const [a,b]=await Promise.allSettled([server,local]);
      if(a.status!=="fulfilled"&&!(b.status==="fulfilled"&&b.value))throw Error("No se pudo confirmar la baja. Volvé a intentar.");
    }
    async function disable(live){
      const pref=preference();
      if(pref.device){
        await clear(pref);
        remember({mode:"off",device:pref.device});
      }
      if(!live())return;
      enabled=false;render();report("Los avisos se desactivaron en este dispositivo.");
    }
    async function enable(live,manual,renew=false){
      if(!supported()||blocked){render();return}
      // El diálogo web solo se solicita mediante el botón, nunca al cargar la página.
      const permission=manual&&Notification.permission==="default"?await Notification.requestPermission():Notification.permission;
      if(!live())return;
      if(permission!=="granted"){
        enabled=false;render();
        if(permission==="default")report("Para recibir avisos, elegí Permitir.");
        return;
      }
      const pref=preference(),device=pref.device||freshId();
      if(!pref.device)remember({mode:"new",device});
      const manager=(await registration()).pushManager;
      if(!live())return;
      const [info,previous]=await Promise.all([api("status",device),manager.getSubscription()]);
      if(!live())return;
      choices?.sync(info.preferences);
      const applicationServerKey=raw(info.publicKey);
      let sub=previous;
      // El proveedor puede dar de baja el destino mientras Chrome conserva
      // la suscripción. No volver a registrar una dirección ya retirada.
      if(sub&&(renew||(!info.enabled&&pref.mode==="on")||!sameKey(sub,applicationServerKey)||sub.expirationTime&&sub.expirationTime<=Date.now())){
        await remove(sub);sub=null;
      }
      if(!live())return;
      if(!sub)sub=await manager.subscribe({userVisibleOnly:true,applicationServerKey});
      if(!live()){await remove(sub);return}
      if(!info.enabled||sub!==previous||manual||pref.mode!=="on"||!(pref.checked>Date.now()-86400000)){
        await api("enable",device,{subscription:sub.toJSON(),publicKey:info.publicKey});
      }
      if(!live()){await remove(sub);return}
      remember({mode:"on",device,checked:info.enabled&&!manual&&sub===previous&&pref.checked>Date.now()-86400000?pref.checked:Date.now()});
      enabled=true;
      render();
      if(manual)report("Avisos activados. Podés probarlos ahora.");
      else if(pref.mode!=="on")toast("Avisos de la Turnera activados en este dispositivo.");
    }
    function reconcile(opening=false){
      if(!running||busy)return;
      const pref=preference();
      render();
      if(!supported())return;
      if(blocked||Notification.permission!=="granted"){
        if(pref.mode==="on")run(disable);
        else if(opening&&app&&!blocked&&pref.mode==="new")toast("Activá los avisos de la Turnera desde Configuración.");
        return;
      }
      const nativeGrant=app&&android&&(embedded||matchMedia("(display-mode: standalone)").matches);
      if(pref.mode==="on"||pref.mode==="new"&&nativeGrant)run(live=>enable(live,false),opening);
    }
    toggle.onclick=()=>run(live=>enabled?disable(live):enable(live,true));
    retry.onclick=()=>{
      report();
      if(blocked&&supported()&&Notification.permission==="granted"){
        blocked=false;
        try{sessionStorage.setItem(marker,"app")}catch{}
      }
      reconcile();
    };
    test.onclick=()=>run(async live=>{
      const pref=preference();
      if(pref.mode!=="on")return;
      for(let attempt=0;attempt<2&&live();attempt++){
        try{
          const result=await api("test",pref.device);
          if(live()&&result.accepted)report("Prueba enviada. Buscá el aviso de Gestor CyA en este dispositivo.");
          return;
        }catch(error){
          if(error.status!==409||!live())throw error;
          if(preference().mode!=="on"||preference().device!==pref.device)return;
          // Solo se reintenta si la baja es definitiva. Un error de red
          // podría corresponder a una prueba que ya se envió.
          if(!attempt){
            enabled=false;render();report("Renovando la conexión de este dispositivo…");
            await enable(live,false,true);
            if(!enabled)return;
            continue;
          }
          const manager=(await registration()).pushManager;
          await remove(await manager.getSubscription());
          if(!live())return;
          remember({mode:"off",device:pref.device});
          enabled=false;render();
          return report("La conexión venció. Volvé a activar los avisos en este equipo.",true);
        }
      }
    });
    settings.onclick=()=>{el("device-settings").close();open()};
    el("push-android").onclick=install;
    function openInbox(){
      if(!running){pending=true;return}
      if(location.hash==="#avisos")history.replaceState(history.state,"",location.pathname+location.search);
      open();
    }
    navigator.serviceWorker?.addEventListener?.("message",event=>{
      if(event.data?.type!=="cya-abrir-avisos"||event.origin!==location.origin)return;
      openInbox();
    });
    // Cuando Android reutiliza la actividad, Chrome solo cambia el fragmento.
    window.addEventListener("hashchange",()=>{
      const route=readLaunch();
      if(app&&route){
        const changed=blocked!==!!route[1];
        blocked=!!route[1];
        try{sessionStorage.setItem(marker,blocked?"blocked":"app")}catch{}
        history.replaceState(history.state,"",location.pathname+location.search+(route[2]?"#"+route[2]:""));
        if(changed)reconcile();
      }
      if(location.hash==="#avisos")openInbox();
    });
    window.addEventListener("storage",event=>{
      if(event.key!==storage||!running)return;
      enabled=preference().mode==="on"&&supported()&&Notification.permission==="granted"&&!blocked;
      render();
    });
    let lastCheck=0;
    document.addEventListener("visibilitychange",()=>{
      if(!running||document.hidden||Date.now()-lastCheck<60000)return;
      lastCheck=Date.now();
      reconcile();
    });
    return {
      start(){
        running=true;generation++;enabled=false;
        lastCheck=Date.now();reconcile(true);
      },
      consume(){
        if(!pending)return false;
        pending=false;
        if(location.hash==="#avisos")history.replaceState(history.state,"",location.pathname+location.search);
        return true;
      },
      show(){if(running&&!busy){render();choices?.preview()}},
      reset(){
        generation++;running=busy=enabled=false;
        choices?.reset();
        toggle.disabled=test.disabled=retry.disabled=false;
        box.hidden=settings.hidden=true;
        report();
      },
      async logout(){
        const pref=preference();
        if(!pref.device||pref.mode==="off")return;
        try{remember({mode:"off",device:pref.device})}catch{}
        await wait(clear(pref),4500).catch(()=>{});
      }
    };
  }
  window.CyAAvisos={mount,download,app,android};
})();
