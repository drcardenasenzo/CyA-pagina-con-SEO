'use strict';
// Mismo alcance en la raíz y dentro de una subcarpeta del hosting.
const prefix='presupuestos:'+self.registration.scope+':';
const cacheName=prefix+'2026-12-14.10';
const files=['./','index.html','manifest.webmanifest',
  'assets/app.css','assets/inter.woff2','assets/mark.svg','assets/icon-180.png','assets/icon-192.png',
  'assets/icon-512.png','assets/maskable.png','assets/estudio.webp','assets/icons.js','assets/pdf.min.js',
  'assets/fonts.js','js/config.js','js/core.js','js/numbers.js','js/document.js','js/storage.js','js/metrics.js','js/choices.js','js/app.js'];
const allowed=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll(files.map(f=>{
      const url=new URL(f,self.registration.scope);
      if(f.startsWith('js/')||f.startsWith('assets/'))url.search=self.location.search;
      return new Request(url,{cache:'reload'});
    }));
    // La próxima apertura usará la versión nueva incluso si había otra pestaña abierta.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  const search=url.search;
  url.search='';url.hash='';
  if(!allowed.has(url.href))return;
  // Una versión nueva debe poder cargar su HTML y registrar su propio worker.
  if(search&&search!==self.location.search&&event.request.mode!=='navigate')return;
  event.respondWith((async()=>{
    if(event.request.mode==='navigate'){
      try{
        const response=await fetch(event.request,{cache:'no-cache'});
        if(response.ok)return response;
      }catch{}
    }
    const cache=await caches.open(cacheName);
    return (await cache.match(url.href,{ignoreSearch:true}))||fetch(event.request);
  })());
});
