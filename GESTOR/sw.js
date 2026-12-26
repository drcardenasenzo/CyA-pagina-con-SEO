// Solo la interfaz y los iconos del gestor. No se interceptan otras rutas.
const cacheName="cya-gestor-shell-v52";
const files=["index.html","honorarios.js?v=hc16","honorarios-pdf.js?v=hc17r1","calculadora.js?v=hc17r1","borradores.js?v=br1r1","calculadora.css?v=hc16","cloud.js?v=ar1","manifest.webmanifest?v=ca13","icon-192.png?v=ca13","icon-512.png?v=ca13","icon-maskable.png?v=ca13","favicon-32.png?v=ca13","favicon-64.png?v=ca13","apple-touch-icon.png?v=ca13","montana-bacf7da47a.png"]
  .concat(["turnera.js?v=tu30","turnera-modelo.js?v=tu30","turnera.css?v=tu30","arca-pdf.js?v=arcf1","arca.js?v=arcf1","facturacion.js?v=arcf1","facturacion.css?v=arcf1","notificaciones.js?v=nt5turnos","notificaciones.css?v=nt4"])
  .concat(["vendor/purify-3.5.2.min.js","correo-modelo.js?v=co4","correo.js?v=co5","correo.css?v=co5"])
  .concat(["correo/puente-01.png","correo/avenida-01.png","correo/portico-01.png"])
  .concat(["inicio.js?v=in4"])
  .map(path=>new URL(path,self.registration.scope).href);
self.addEventListener("install",event=>{
  // Instalar el conjunto completo antes de servir la nueva versión.
  event.waitUntil(caches.open(cacheName)
    .then(cache=>cache.addAll(files.map(url=>new Request(url,{cache:"reload"}))))
    .then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all([self.clients.claim(),
    ...names.filter(name=>/^cya-gestor-shell-v[0-9]+$/.test(name)&&name!==cacheName)
      .map(name=>caches.delete(name))])));
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  const url=request.url===self.registration.scope?files[0]:request.url;
  if(request.method!=="GET"||!files.includes(url))return;
  const cached=caches.open(cacheName).then(cache=>cache.match(url)).catch(()=>null);
  const page=url===files[0];
  // Controlar las actualizaciones del HTML en segundo plano. Los recursos
  // versionados se renuevan con la instalación, sin demorar cada apertura.
  const network=cached.then(async hit=>{
    if(hit&&!page)return;
    const response=await fetch(request,{cache:"no-cache"});
    if(response.ok&&!response.redirected&&response.type==="basic"&&
       (!page||response.headers.get("content-type")?.includes("text/html"))){
      try{
        const cache=await caches.open(cacheName);
        await cache.put(url,response.clone());
      }catch{}
    }
    return response;
  });
  event.waitUntil(network.catch(()=>{}));
  event.respondWith(cached.then(hit=>hit||network));
});
