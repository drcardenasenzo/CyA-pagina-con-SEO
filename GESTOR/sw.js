// Solo la interfaz y los iconos del gestor. No se interceptan otras rutas.
const cacheName="cya-gestor-shell-v81";
const files=["index.html","honorarios.js?v=hc16","honorarios-pdf.js?v=hc17r1","calculadora.js?v=hc17r1","borradores.js?v=br1r1","calculadora.css?v=hc16","cloud.js?v=ar2","manifest.webmanifest?v=ca13","icon-192.png?v=ca13","icon-512.png?v=ca13","icon-maskable.png?v=ca13","favicon-32.png?v=ca13","favicon-64.png?v=ca13","apple-touch-icon.png?v=ca13"]
  .concat(["deslizar.js?v=ds1","turnera-informes.js?v=tu48","turnera-paginas.json?v=tu48","turnera.js?v=tu48","turnera-modelo.js?v=tu45","turnera.css?v=tu45","turnera-informes.css?v=tu48","arca-pdf.js?v=arcf1","arca.js?v=arcf1","facturacion.js?v=arcf1","facturacion.css?v=arcf1","notificaciones.js?v=nt7cupones","notificaciones.css?v=nt4"])
  .concat(["vendor/purify-3.5.2.min.js","correo-modelo.js?v=co4","correo.js?v=co6","correo.css?v=co5"])
  .concat(["correo/puente-01.png","correo/avenida-01.png","correo/portico-01.png"])
  .concat(["inicio.js?v=in4"])
  .concat(["links.css?v=ln3","links.js?v=ln3"])
  .map(path=>new URL(path,self.registration.scope).href);
// La imagen opcional solo se descarga cuando se elige ese fondo.
const landscape=new URL("montana-bacf7da47a.png",self.registration.scope).href;
async function readPage(response){
  if(!response||response.status!==200||response.redirected||response.type!=="basic"||
     !response.headers.get("content-type")?.includes("text/html"))return "";
  // Una conexión puede cortarse después de recibir las cabeceras.
  const html=await response.text();
  return html.includes('id="app-container"')&&html.includes("</html>")?html:"";
}
async function installShell(){
  const cache=await caches.open(cacheName);
  await cache.addAll(files.map(url=>new Request(url,{cache:url.includes("?v=")?"default":"reload"})));
  // Mantener el fondo disponible sin red si estaba en la instalación anterior.
  try{
    const previous=await caches.match(landscape);
    if(previous?.ok&&previous.type==="basic")await cache.put(landscape,previous);
  }catch{}
  // Un portal de acceso o una copia anterior del HTML no deben desplazar
  // la última instalación completa durante un cambio de versión.
  const html=await readPage(await cache.match(files[0]));
  const scripts=files.filter(url=>/\/(?:cloud\.js|deslizar\.js|turnera(-modelo|-informes)?\.js|links\.(?:js|css))\?/.test(url));
  if(!html||!scripts.every(url=>html.includes(url.slice(self.registration.scope.length)))){
    throw Error("La interfaz y los archivos del Gestor no coinciden.");
  }
  await self.skipWaiting();
}
self.addEventListener("install",event=>event.waitUntil(installShell()));
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all([self.clients.claim(),
    ...names.filter(name=>/^cya-gestor-shell-v[0-9]+$/.test(name)&&name!==cacheName)
      .map(name=>caches.delete(name))])));
});
// El HTML elige qué versión de la Turnera se carga. Con conexión hay que
// leerlo antes de mostrar el gestor, sin recargar pestañas que están en uso.
async function openPage(request,cached){
  const controller=new AbortController();
  const online=fetch(request,{cache:"no-cache",signal:controller.signal}).then(async response=>{
    return await readPage(response.clone())?response:null;
  }).catch(()=>null);
  const hit=await cached;
  if(!hit)return (await online)||Response.error();
  let timer;
  try{
    const timeout=new Promise(resolve=>{
      timer=setTimeout(()=>{controller.abort();resolve(null)},2500);
    });
    // Conservar la copia instalada con sus scripts y estilos hasta que se
    // haya instalado el siguiente conjunto completo.
    return (await Promise.race([online,timeout]))||hit;
  }finally{clearTimeout(timer)}
}
self.addEventListener("fetch",event=>{
  const request=event.request,scope=self.registration.scope;
  const url=request.url===scope||request.url===scope+"?actualizar=1"?files[0]:request.url;
  if(request.method!=="GET"||url!==landscape&&!files.includes(url))return;
  const cached=caches.open(cacheName).then(cache=>cache.match(url)).catch(()=>null);
  if(url===files[0]){
    event.respondWith(openPage(request,cached));
    return;
  }
  event.respondWith(cached.then(async hit=>{
    if(hit)return hit;
    const response=await fetch(request,{cache:"no-cache"});
    if(response.ok&&!response.redirected&&response.type==="basic"){
      try{
        const cache=await caches.open(cacheName);
        await cache.put(url,response.clone());
      }catch{}
    }
    return response;
  }));
});
