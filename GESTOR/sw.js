// Solo la interfaz y los iconos del gestor. No se interceptan otras rutas.
const cacheName="cya-gestor-shell-v9";
const files=["index.html","cloud.js?v=905cd300d188","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable.png","montana-bacf7da47a.png"]
  .map(path=>new URL(path,self.registration.scope).href);
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)));
});
self.addEventListener("activate",event=>{
  event.waitUntil(Promise.all([self.clients.claim(),caches.delete("cya-gestor-shell-v5"),caches.delete("cya-gestor-shell-v6"),caches.delete("cya-gestor-shell-v7"),caches.delete("cya-gestor-shell-v8")]));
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
