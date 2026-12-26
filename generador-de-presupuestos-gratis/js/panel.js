'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const num=new Intl.NumberFormat('es-AR');
  const notice=$('notice'),login=$('login'),exit=$('exit'),retry=$('retry');
  const dashboard=$('dashboard'),gate=$('gate'),live=$('live'),refresh=$('refresh');
  const key='presupuestos-cya:panel:v1';
  const exitKey=key+':closed';
  let auth,db,stop,timeout,reconnect,generation=0,closing=false,last=null,authReady=false;
  let loginRequested=false;
  if(location.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
    gate.hidden=false;notice.textContent='Abrí el panel desde su dirección HTTPS.';return;
  }

  // Solo una lectura autorizada del servidor genera la vista previa de este navegador.
  // Nunca usar esta copia para pedir acceso a Firebase o escribir en los contadores.
  function read(){
    try{return JSON.parse(localStorage.getItem(key))}catch{return null}
  }
  function save(value){
    try{
      if(value)localStorage.setItem(key,JSON.stringify(value));
      else localStorage.removeItem(key);
    }catch{} // Sin almacenamiento se sigue usando la sesión en memoria.
  }
  // La salida se conserva aparte de los totales. Una respuesta atrasada de
  // otra pestaña no puede deshacerla. Solo un nuevo ingreso la levanta.
  function blocked(){
    try{return localStorage.getItem(exitKey)==='1'||read()?.closing===true}
    catch{return false}
  }
  function lockView(){
    save(null);
    try{localStorage.setItem(exitKey,'1')}catch{save({closing:true})}
  }
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  function valid(value){
    return !value?.closing&&typeof value?.uid==='string'&&value.uid.length>0&&count(value.installed)&&
      count(value.issued)&&count(value.at)&&value.at>0&&value.at<=Date.now();
  }
  function cancel(){
    generation++;
    clearTimeout(timeout);clearTimeout(reconnect);
    stop?.();stop=null;
    retry.hidden=refresh.hidden=true;
  }
  function clearView(){
    last=null;
    dashboard.hidden=exit.hidden=true;
    $('installed').textContent=$('count').textContent='—';
    live.hidden=true;live.textContent='';
    gate.hidden=false;
  }
  function status(text){
    const label=last?live:notice;
    label.textContent=text;label.hidden=!text;
  }
  function show(value,previous=false){
    last=value;
    $('installed').textContent=num.format(value.installed);
    $('count').textContent=num.format(value.issued);
    gate.hidden=true;dashboard.hidden=exit.hidden=false;
    retry.hidden=refresh.hidden=true;
    status(previous?'Última actualización · '+new Date(value.at).toLocaleString('es-AR',{
      day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
    }):'');
  }
  function unavailable(){
    // Otra pestaña puede haber confirmado una lectura mientras ésta estaba suspendida.
    const saved=read();
    if(last&&!closing&&!blocked()&&valid(saved)&&saved.uid===last.uid&&saved.at>=last.at)show(saved,true);
    const reason=navigator.onLine===false?'Sin conexión.':'No se pudo actualizar.';
    status(last?reason+' Se muestran los últimos totales guardados.':
      'No se pudo conectar con las estadísticas. Revisá tu conexión.');
    (last?refresh:retry).hidden=false;
  }
  function startupError(){
    cancel();
    login.hidden=$('intro').hidden=true;
    status(last?'No se pudo actualizar. Se muestran los últimos totales guardados.':
      'No se pudo iniciar el panel. Volvé a intentarlo.');
    (last?refresh:retry).hidden=false;
    refresh.onclick=retry.onclick=()=>location.reload();
  }
  function signedOut(){
    cancel();clearView();save(null);
    login.hidden=login.disabled=$('intro').hidden=false;
    if(!closing)status('');
    else if(notice.textContent==='Cerrando sesión…')status('Sesión cerrada.');
    closing=false;
  }
  async function logout(message){
    closing=true;loginRequested=false;
    cancel();clearView();lockView();
    login.hidden=$('intro').hidden=true;login.disabled=true;
    status(message);
    // Si el usuario salió antes de cargar el SDK, completar la salida al iniciarse.
    if(!authReady){
      status('Cerrando sesión…');
      timeout=setTimeout(startupError,10000);
      return;
    }
    try{
      await Cloud.signOut(auth);
      if(closing&&!auth.currentUser)signedOut();
    }catch{
      exit.hidden=false;
      status('No se pudo cerrar la sesión. Volvé a intentarlo.');
    }
  }
  function watch(user){
    authReady=true;
    cancel();
    if(!user){signedOut();return}
    if(closing||(!loginRequested&&blocked())){logout('Sesión cerrada.');return}
    if(!user.emailVerified||!user.providerData?.some(x=>x.providerId==='google.com')){
      logout('Esta cuenta no tiene acceso al panel.');return;
    }
    // Abrir o cancelar la ventana de Google no deshace una salida anterior.
    // Esperar a que Firebase confirme la cuenta antes de permitir nuevas lecturas.
    if(loginRequested){
      loginRequested=false;
      save(null);
      try{localStorage.removeItem(exitKey)}catch{}
      if(blocked()){logout('No se pudo restaurar la sesión. Volvé a ingresar.');return}
    }
    if(last&&last.uid!==user.uid){clearView();save(null)}
    login.disabled=login.hidden=$('intro').hidden=true;
    exit.hidden=false;
    if(!last)status('Verificando acceso…');
    else show(last,true);
    const current=generation;
    const active=()=>current===generation&&!closing&&!blocked()&&auth.currentUser?.uid===user.uid;
    function failed(e){
      if(!active())return;
      if(['permission-denied','unauthenticated'].includes(e.code)){
        logout('Esta cuenta no tiene acceso al panel.');return;
      }
      // Un listener que terminó con error no recibe más eventos. Reanudarlo sin salir.
      cancel();unavailable();
      reconnect=setTimeout(()=>watch(auth.currentUser),15000);
    }
    timeout=setTimeout(()=>{if(active())unavailable()},10000);
    try{
      stop=Cloud.onSnapshot(Cloud.doc(db,'stats','totals'),{includeMetadataChanges:true},snap=>{
        if(!active())return;
        if(snap.metadata.fromCache){
          // La caché de Firestore no prueba que la cuenta actual tenga acceso.
          if(navigator.onLine===false)unavailable();
          else if(last&&live.hidden){show(last,true);timeout=setTimeout(()=>{if(active())unavailable()},10000)}
          return;
        }
        const totals=snap.data()??{installed:0,issued:0};
        if(!count(totals.installed)||!count(totals.issued)){failed({code:'invalid-data'});return}
        clearTimeout(timeout);
        show({uid:user.uid,installed:totals.installed,issued:totals.issued,at:Date.now()});
        save(last);
      },failed);
    }catch(e){failed(e)}
  }
  function retryNow(){
    if(!auth?.currentUser||closing)location.reload();
    else watch(auth.currentUser);
  }
  function start(){
    try{
      const app=Cloud.initializeApp(firebaseOptions,'panel');
      auth=Cloud.initializeAuth(app,{
        persistence:[Cloud.browserLocalPersistence,Cloud.indexedDBLocalPersistence]
      });
      db=Cloud.getFirestore(app);
      Cloud.onAuthStateChanged(auth,watch,startupError);
    }catch{startupError()}
  }
  exit.onclick=()=>logout('Sesión cerrada.');
  refresh.onclick=retry.onclick=retryNow;
  login.onclick=async()=>{
    if(login.disabled)return;
    login.disabled=true;loginRequested=true;status('');
    try{
      const provider=new Cloud.GoogleAuthProvider();
      provider.setCustomParameters({prompt:'select_account'});
      await Cloud.signInWithPopup(auth,provider,Cloud.browserPopupRedirectResolver);
    }catch(e){
      loginRequested=false;
      status(({
        'auth/popup-closed-by-user':'Se cerró la ventana de Google.',
        'auth/unauthorized-domain':'El dominio no está autorizado para iniciar sesión.',
        'auth/popup-blocked':'Permití las ventanas emergentes para este sitio e intentá nuevamente.'
      })[e.code]||'No se pudo iniciar sesión. Comprobá tu conexión y volvé a intentar.');
    }finally{login.disabled=!!auth.currentUser}
  };
  window.addEventListener('storage',event=>{
    if(event.key!==key&&event.key!==exitKey&&event.key!==null)return;
    if(blocked()){
      if(closing)return;
      if(authReady&&!auth.currentUser){signedOut();return}
      logout('Sesión cerrada.');
      return;
    }
    const saved=read();
    if(!last)return;
    if(saved?.uid===last.uid){
      if(!refresh.hidden)unavailable();
      else if(!live.hidden&&valid(saved)&&saved.at>last.at)show(saved,true);
      return;
    }
    // Cerrar la vista también en las otras pestañas, sin esperar a la red.
    cancel();clearView();login.hidden=$('intro').hidden=true;
    if(authReady&&!auth.currentUser)signedOut();
    else timeout=setTimeout(()=>location.reload(),5000);
  });
  window.addEventListener('online',()=>{
    if(!refresh.hidden||!retry.hidden)retryNow();
  });
  window.addEventListener('offline',()=>{if(last)unavailable()});
  let hiddenAt;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)hiddenAt=Date.now();
    else if(last&&auth?.currentUser&&Date.now()-hiddenAt>60000)watch(auth.currentUser);
  });
  window.addEventListener('pagehide',e=>{
    if(e.persisted){cancel();clearView();gate.hidden=true}
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});

  // Este script se ejecuta antes de Firebase. La sesión real se comprueba en paralelo.
  const saved=read();
  if(!blocked()&&valid(saved))show(saved,true);
  else clearView();
  timeout=setTimeout(unavailable,10000);
  document.addEventListener('DOMContentLoaded',start,{once:true});
})();
