'use strict';
(()=>{
  const standalone=window.matchMedia('(display-mode: standalone)');
  const runningAsApp=()=>standalone.matches||navigator.standalone===true;
  let offer=null,installed=false;

  // Chrome puede ofrecer la instalación antes de que termine de cargar Firebase.
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();
    offer=event;
    installed=false;
    updateButton();
  });
  window.addEventListener('appinstalled',()=>{
    installed=true;
    offer=null;
    updateButton();
  });
  function updateButton(){
    const button=document.getElementById('install');
    if(button)button.hidden=installed||runningAsApp();
  }
  function steps(){
    const ua=navigator.userAgent;
    if(/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)){
      return 'Abrí este panel en Safari. Tocá Compartir, elegí «Agregar a inicio» y confirmá con «Agregar».';
    }
    if(/Android/i.test(ua)){
      return 'En Chrome, abrí el menú de los tres puntos y elegí «Agregar a la pantalla principal» o «Instalar aplicación».';
    }
    if(/Safari/i.test(ua)&&!/Chrome|Chromium|Edg/i.test(ua)){
      return 'En Safari, elegí «Agregar al Dock» en el menú Archivo y confirmá con «Agregar».';
    }
    return 'En Chrome o Edge, usá el ícono de instalación de la barra de direcciones o la opción «Instalar» del menú del navegador.';
  }
  document.addEventListener('DOMContentLoaded',()=>{
    // Si no se descargó el controlador del panel, evitar una pantalla vacía.
    const gate=document.getElementById('gate');
    if(gate?.hidden&&document.getElementById('dashboard').hidden){
      gate.hidden=false;
      document.getElementById('login').hidden=document.getElementById('intro').hidden=true;
      document.getElementById('notice').textContent='No se pudo iniciar el panel.';
      const retry=document.getElementById('retry');
      retry.hidden=false;retry.onclick=()=>location.reload();
    }
    const button=document.getElementById('install');
    const help=document.getElementById('installHelp');
    updateButton();
    standalone.addEventListener?.('change',updateButton);
    button.addEventListener('click',async()=>{
      if(offer){
        const request=offer;
        offer=null;
        button.disabled=true;
        try{
          await request.prompt();
          await request.userChoice;
          return;
        }catch{
          // Si el navegador retiró la oferta, quedan los pasos manuales.
        }finally{button.disabled=false}
      }
      document.getElementById('installSteps').textContent=steps();
      help.showModal();
    });
    if('serviceWorker' in navigator&&window.isSecureContext){
      navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
        .catch(()=>{ /* El acceso web sigue disponible sin el modo de aplicación. */ });
    }
  });
})();
