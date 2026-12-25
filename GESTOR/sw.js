// Solo la interfaz y los iconos del gestor. No se interceptan otras rutas.
const cacheName="cya-gestor-shell-v35";
const files=["index.html","honorarios.js?v=hc16","honorarios-pdf.js?v=hc17r1","calculadora.js?v=hc17r1","borradores.js?v=br1r1","calculadora.css?v=hc16","cloud.js?v=co1","manifest.webmanifest?v=ca13","icon-192.png?v=ca13","icon-512.png?v=ca13","icon-maskable.png?v=ca13","favicon-32.png?v=ca13","favicon-64.png?v=ca13","apple-touch-icon.png?v=ca13","montana-bacf7da47a.png"]
  .concat(["turnera.js?v=tu24","turnera-modelo.js?v=tu23","turnera.css?v=tu23","facturacion.js?v=fa3","facturacion.css?v=fa2","notificaciones.js?v=nt3correo","notificaciones.css?v=nt1"])
  .concat(["vendor/purify-3.5.2.min.js","correo-modelo.js?v=co3","correo.js?v=co3","correo.css?v=co3"])
  .concat(["correo/puente-01.png","correo/avenida-01.png","correo/portico-01.png"])
  .concat(["inicio.js?v=in2"])
  .map(path=>new URL(path,self.registration.scope).href);
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)));
});
self.addEventListener("activate",event=>{
  event.waitUntil(Promise.all([self.clients.claim(),...[5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34].map(v=>caches.delete("cya-gestor-shell-v"+v))]));
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  const url=request.url===self.registration.scope?files[0]:request.url;
  if(request.method!=="GET"||!files.includes(url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const response=await fetch(request);
      if(response.ok&&!response.redirected&&response.type==="basic"){
        try{await cache.put(url,response.clone())}catch{}
      }
      return response;
    }catch(error){
      const cached=await cache.match(url);
      if(cached)return cached;
      throw error;
    }
  })());
});
