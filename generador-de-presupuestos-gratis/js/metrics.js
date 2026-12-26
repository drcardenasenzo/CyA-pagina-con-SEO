'use strict';
const Metrics=(()=>{
  const enabled=location.protocol==='https:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const store=StorageDB;
  let ready=false,installed=false,busy=false,again=false,timer;

  // Únicamente sumas. Sin sesión de visitante, identificadores, fechas ni campos del formulario.
  async function increment(kind){
    if(kind!=='installed'&&kind!=='issued')throw new Error('Contador inválido.');
    const name='projects/'+firebaseOptions.projectId+'/databases/(default)/documents';
    const updateTransforms=['installed','issued'].map(fieldPath=>({
      fieldPath,increment:{integerValue:fieldPath===kind?'1':'0'}
    }));
    const response=await fetch('https://firestore.googleapis.com/v1/'+name+':commit?fields=commitTime',{
      method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({writes:[{update:{name:name+'/stats/totals',fields:{}},
        updateMask:{fieldPaths:[]},updateTransforms}]})
    });
    if(!response.ok)throw new Error('No se pudo actualizar el contador.');
  }
  function schedule(delay=500){
    if(!enabled||!ready)return;
    clearTimeout(timer);timer=setTimeout(sync,delay);
  }
  async function drain(){
    while(navigator.onLine){
      const claim=navigator.locks?{kind:await store.nextMetric()}:await store.reserveMetric();
      if(claim?.wait){schedule(claim.wait);return}
      if(!claim?.kind)return;
      const {kind,until}=claim;
      // La pestaña pudo quedar suspendida mientras IndexedDB confirmaba la reserva.
      if(until&&Date.now()>=until)continue;
      try{await increment(kind)}
      catch(error){
        if(until)await store.releaseMetric(until);
        throw error;
      }
      await store.delivered(kind,until);
    }
  }
  async function sync(){
    if(!navigator.onLine)return;
    if(busy){again=true;return}
    busy=true;
    try{
      // El mismo origen puede estar abierto en varias pestañas y en la app instalada.
      if(navigator.locks)await navigator.locks.request(store.base+':metrics',drain);
      else await drain();
    }catch{schedule(60000)}
    finally{busy=false;if(again){again=false;schedule()}}
  }
  async function prepare(){
    if(!enabled)return;
    try{
      const installedAtStart=installed||standalone();
      await store.prepareMetrics(installedAtStart);
      if(installed&&!installedAtStart)await store.prepareMetrics(true);
      ready=true;
      schedule();
    }catch{setTimeout(prepare,60000)}
  }
  if(enabled){
    window.addEventListener('appinstalled',()=>{
      installed=true;
      if(ready)prepare();
    });
    window.addEventListener('online',()=>schedule());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
  }
  return {prepare,enabled,schedule,standalone};
})();
