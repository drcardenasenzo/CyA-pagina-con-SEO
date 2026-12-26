'use strict';
// Solo archivos de interfaz del panel. Firebase y los datos privados nunca pasan por esta caché.
const root=self.registration.scope;
const prefix='panel-presupuestos:'+root+':';
const release='20261226-2';
const version=prefix+release;
const home=root+'?v='+release;
const shared='/generador-de-presupuestos-gratis/';
const files=new Set([
  home,'install.js?v=20261226-1','manifest.webmanifest','mark.svg',
  'icon-180.png','icon-192.png','icon-512.png','maskable.png',
  shared+'assets/app.css?v=20261223-1',shared+'assets/panel.css?v=20261226-1',
  shared+'assets/inter.woff2',shared+'assets/mark.svg',shared+'assets/firebase.js?v=20261214-1',
  shared+'js/panel-config.js?v=20261214-1',shared+'js/panel.js?v='+release
].map(file=>new URL(file,root).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll([...files].map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith(prefix)&&name!==version)await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const navigation=request.mode==='navigate';
  let url=request.url;
  if(navigation){
    const page=new URL(url);
    page.search='';page.hash='';
    if(page.href!==root&&page.href!==root+'index.html')return;
    url=home;
  }else if(url===home||!files.has(url))return;
  event.respondWith((async()=>{
    try{
      const cached=await caches.match(url,{cacheName:version});
      if(cached)return cached;
    }catch{}
    try{
      const response=await fetch(request);
      if(!navigation||response.status<500)return response;
    }catch(error){if(!navigation)throw error}
    return new Response(`<!doctype html>
<html lang="es-AR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>Estadísticas de presupuestos</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;color:#191a1d;background:#f6f7f8;text-align:center;margin:0;padding:18vh 22px}
h1{font-size:26px;letter-spacing:-.04em}p{color:#595c63}a{display:inline-block;background:#191a1d;color:white;text-decoration:none;border-radius:11px;padding:12px 20px;font-weight:600}
</style>
<h1>Sin conexión</h1><p>Conectate a internet para consultar las estadísticas.</p>
<a href="./">Reintentar</a></html>`,{
    headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}
  });
  })());
});
