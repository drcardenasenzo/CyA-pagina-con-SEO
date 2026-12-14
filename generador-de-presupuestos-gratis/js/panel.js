'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const num=new Intl.NumberFormat('es-AR');
  const notice=$('notice'),login=$('login'),exit=$('exit'),retry=$('retry');
  if(location.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
    notice.textContent='Abrí el panel desde su dirección HTTPS.';return;
  }
  const app=Cloud.initializeApp(firebaseOptions,'panel');
  // Usar el mismo almacenamiento desde el inicio para sincronizar también el cierre entre pestañas.
  const auth=Cloud.initializeAuth(app,{
    persistence:[Cloud.browserLocalPersistence,Cloud.indexedDBLocalPersistence],
    popupRedirectResolver:Cloud.browserPopupRedirectResolver
  });
  const db=Cloud.getFirestore(app);
  let stop,generation=0;
  function reset(){
    generation++;
    stop?.();stop=null;
    $('dashboard').hidden=true;$('gate').hidden=false;exit.hidden=true;
    $('installed').textContent=$('count').textContent='—';
    $('live').hidden=true;retry.hidden=true;
  }
  async function logout(message){
    reset();
    login.disabled=true;
    notice.textContent=message;
    try{
      await Cloud.signOut(auth);
    }catch{
      exit.hidden=false;
      notice.textContent='No se pudo cerrar la sesión. Volvé a intentarlo.';
    }
  }
  function watch(user){
    reset();
    login.disabled=!!user;
    login.hidden=$('intro').hidden=!!user;
    if(!user)return;
    exit.hidden=false;
    const current=generation;
    const active=()=>current===generation&&auth.currentUser?.uid===user.uid;
    function failed(e){
      if(!active())return;
      if(e.code==='permission-denied'||e.code==='unauthenticated'){
        logout('Esta cuenta no tiene acceso al panel.');return;
      }
      // Una falla de red no revoca una sesión autorizada.
      reset();exit.hidden=false;retry.hidden=false;
      notice.textContent='No se pudo conectar con las estadísticas. Revisá tu conexión.';
    }
    if(!user.emailVerified||!user.providerData.some(x=>x.providerId==='google.com')){
      failed({code:'permission-denied'});return;
    }
    notice.textContent='Verificando acceso…';
    // La sesión se recuerda, pero cada apertura exige una lectura autorizada por Firestore.
    stop=Cloud.onSnapshot(Cloud.doc(db,'stats','totals'),{includeMetadataChanges:true},snap=>{
      if(!active())return;
      if(snap.metadata.fromCache){
        if($('dashboard').hidden)notice.textContent='Esperando conexión para verificar el acceso…';
        else{
          $('live').textContent='Sin conexión. Los totales se actualizarán al volver a conectarte.';
          $('live').hidden=false;
        }
        return;
      }
      const totals=snap.data();
      $('installed').textContent=num.format(totals?.installed??0);
      $('count').textContent=num.format(totals?.issued??0);
      notice.textContent='';
      $('gate').hidden=true;$('dashboard').hidden=false;$('live').hidden=true;
    },failed);
  }
  exit.onclick=()=>logout('Sesión cerrada.');
  retry.onclick=()=>watch(auth.currentUser);
  login.onclick=async()=>{
    login.disabled=true;notice.textContent='';
    try{
      const provider=new Cloud.GoogleAuthProvider();
      provider.setCustomParameters({prompt:'select_account'});
      await Cloud.signInWithPopup(auth,provider);
    }catch(e){
      notice.textContent=({
        'auth/popup-closed-by-user':'Se cerró la ventana de Google.',
        'auth/unauthorized-domain':'El dominio no está autorizado para iniciar sesión.',
        'auth/popup-blocked':'Permití las ventanas emergentes para este sitio e intentá nuevamente.'
      })[e.code]||'No se pudo iniciar sesión. Comprobá tu conexión y volvé a intentar.';
    }finally{login.disabled=!!auth.currentUser}
  };
  Cloud.onAuthStateChanged(auth,watch,()=>{
    notice.textContent='Para iniciar sesión usá un navegador que permita guardar la sesión.';
  });
})();
