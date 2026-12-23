'use strict';
// El panel solo necesita una pantalla de reconexión. Nunca se guardan datos ni respuestas de Firebase.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.mode!=='navigate'||request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
  event.respondWith(fetch(request,{cache:'no-cache'}).catch(()=>new Response(`<!doctype html>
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
  })));
});
