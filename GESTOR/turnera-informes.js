'use strict';
// Interfaz privada. La pantalla y las dos exportaciones usan una misma
// respuesta agrupada, sin leer fichas, importes ni datos de contacto.
window.CyAInformes=(()=>{
 const labels=['Abrieron el enlace','Consulta','Modalidad','Fecha y hora','Datos personales','Pago o confirmación','Reserva confirmada'];
 const channels=['web','instagram','whatsapp','google','facebook'];
 const num=n=>n.toLocaleString('es-AR');
 const rate=(a,b)=>b?a/b:null;
 const pct=n=>n==null?'—':(100*n).toLocaleString('es-AR',{maximumFractionDigits:1})+' %';
 const date=s=>s.split('-').reverse().join('/');
 const compact=s=>date(s).slice(0,5);
 const at=ms=>new Date(ms-10800000).toISOString().slice(0,16);
 const hour=ms=>at(ms).slice(11);
 const period=(a,b)=>a===b?date(a):date(a)+' al '+date(b);
 const sort=(a,b)=>b.visits-a.visits||b.orders-a.orders||a.label.localeCompare(b.label,'es');
 const source=d=>'Datos desde el '+date(d.since)+' a las '+hour(d.started)+' h';
 const total=(list,k)=>list.reduce((a,b)=>a+b[k],0);
 const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const validKey=k=>typeof k==='string'&&/^p[a-z0-9]{7}$/.test(k);
 // Sólo el Gestor busca títulos y rutas. El informe trae códigos y totales.
 function pageCatalog(rows){
   const items=new Map();
   for(const [key,path,label,ref=''] of rows){
     if(!validKey(key)||items.has(key)||!/^\/(?:[a-z0-9-]+\/)*$/.test(path)||typeof label!=='string'||
       !label||label.length>300||ref&&!/^[A-Z]+-\d{3,5}$/.test(ref))throw Error('Índice inválido');
     items.set(key,{key,path,label,ref,search:fold(label+' '+path+' '+ref+' '+ref.replace('-',''))});
   }
   if(!items.size)throw Error('Índice vacío');
   return items;
 }
 function summarize(r,index=new Map()){
   const {daily}=r;
   const stages=labels.map((_,i)=>daily.reduce((sum,d)=>sum+d.stages[i],0));
   const visits=stages[0],won=stages[6],orders=total(daily,'orders');
   const branches=new Map();
   const topics=r.topics.slice().sort(sort);
   for(const t of topics){
     if(!branches.has(t.branch))branches.set(t.branch,{label:t.branch,visits:0,orders:0});
     const group=branches.get(t.branch);group.visits+=t.visits;group.orders+=t.orders;
   }
   const steps=labels.map((label,i)=>({label,n:stages[i],rate:rate(stages[i],visits),
     drop:i<6?stages[i]-stages[i+1]:null}));
   const clicks=total(daily,'clicks'),unlinked=total(daily,'unlinked'),free=total(daily,'free');
   const sources=(r.sources||[]).map(s=>({...s,rate:rate(s.won,s.visits)}));
   if(total(sources,'visits')!==visits||total(sources,'won')!==won||total(sources,'orders')!==orders||
      !channels.every(key=>sources.some(s=>s.key===key))||sources.some(s=>s.won>s.orders||s.won>s.visits))
      throw Error('No se pudo verificar el origen de las visitas. Volvé a consultar.');
   if(steps.some(s=>s.drop<0||!Number.isSafeInteger(s.n))||won>orders||free>orders||unlinked>orders||
     total(topics,'orders')!==orders||total(r.modes,'orders')!==orders||total(r.actions,'clicks')!==clicks)
       throw Error('No coinciden los totales. Volvé a consultar el período.');
   const web=sources.find(s=>s.key==='web'),wa=sources.find(s=>s.key==='whatsapp');
   const byPage=(items,medium)=>items.map(({key,visits,won,orders})=>{
     const page=index.get(key);
     if((key!==''&&!validKey(key))||(!key&&medium==='whatsapp')||
       [visits,won,orders].some(v=>!Number.isSafeInteger(v)||v<0)||won>visits||won>orders)
       throw Error('Revisá las cifras por página.');
     return {key,medium,visits,won,orders,label:page?.label||(key?'Página '+key:'Página sin identificar'),
       path:page?.path||'',ref:page?.ref||'',rate:rate(won,visits)};
   }).sort(sort);
   const pages=byPage(r.pages??(web.visits||web.orders?[{...web,key:''}]:[]),'web');
   const chatPages=byPage(r.chatPages||[],'whatsapp');
   if(['visits','orders','won'].some(k=>total(pages,k)!==web[k]||total(chatPages,k)>wa[k]))
     throw Error('No coinciden los totales por página. Volvé a consultar.');
   const grouping=new Map();
   for(const p of [...pages,...chatPages]){
     if(!grouping.has(p.key))grouping.set(p.key,{...p,visits:0,orders:0,won:0});
     const row=grouping.get(p.key);
     row.visits+=p.visits;row.orders+=p.orders;row.won+=p.won;row.rate=rate(row.won,row.visits);
   }
   const combined=[...grouping.values()].sort(sort);
   return {...r,visits,won,orders,clicks,unlinked,free,conversion:rate(won,visits),steps,topics,sources,pages,chatPages,combined,
     branches:[...branches.values()].sort(sort),modes:r.modes.slice().sort(sort),
     actions:r.actions.slice().sort((a,b)=>b.clicks-a.clicks),
     range:period(r.from,r.to),generated:date(at(r.asOf).slice(0,10))+' · '+hour(r.asOf)+' h'};
 }
 const cards=d=>[['Visitas',num(d.visits)],['Clics',num(d.clicks)],['Turnos confirmados',num(d.orders)],['Conversión',pct(d.conversion)]];
 function barsFor(daily,max){
   const size=Math.max(1,Math.ceil(daily.length/max));
   const bins=[];
   for(let i=0;i<daily.length;i+=size){
     const chunk=daily.slice(i,i+size);
     bins.push({label:chunk.length===1?compact(chunk[0].day):compact(chunk[0].day)+' al '+compact(chunk.at(-1).day),
       visits:chunk.reduce((a,b)=>a+b.stages[0],0),orders:total(chunk,'orders')});
   }
   return bins;
 }
 const create=({M,light,services,active,modal,dismiss,toast,esc,icon,getURL,signal})=>{
   const $=s=>light.querySelector(s);
   const today=()=>M.now().slice(0,10);
   let preset='30',from=M.plus(today(),-29),to=today(),view='branches',data=null,error='',loading=false;
   let job=null,download='',expand=new Set();
   let originView='media',slice='combined',catalog=null,pageLink='whatsapp',pageLimit=12;
   async function loadCatalog(){
     if(catalog)return catalog;
     const r=await fetch('./turnera-paginas.json?v=tu48',{credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});
     if(!r.ok)throw Error('No se pudo abrir el índice.');
     catalog=pageCatalog(await r.json());
     return catalog;
   }
   const button=(a,label,cls='soft',more='')=>`<button type="button" data-m="${a}" class="${cls}" ${more}>${label}</button>`;
   const moreButton=(k,n)=>n>6?button('more',expand.has(k)?'Mostrar menos':'Ver todos ('+num(n)+')','text stat-more',
      'data-group="'+k+'" aria-expanded="'+expand.has(k)+'"'):'';
   const none=label=>'<p class="stat-empty">'+label+'</p>';
   const meter=n=>`<span class="stat-meter" aria-hidden="true"><i style="width:${(100*(n||0)).toFixed(3)}%"></i></span>`;
   function top(){
     return `<div class="stat-head"><div><h2 tabindex="-1" id="stat-title">Estadísticas</h2>
       ${button('dates',icon('calendar',16)+'<span>'+period(from,to)+'</span>'+icon('down',15),'text stat-dates','aria-haspopup="dialog" aria-label="Cambiar período, '+period(from,to)+'"')}</div>
       <div class="stat-tools">
        ${button('reload',icon('reload',18),'tool','aria-label="Actualizar estadísticas" title="Actualizar estadísticas"'+(loading?' disabled':''))}
        ${['excel','pdf'].map(k=>button(k,icon(k,17)+(download===k?'Preparando…':k==='excel'?'Excel':'PDF'),'soft',
          'aria-label="Exportar a '+(k==='excel'?'Excel':'PDF')+'"'+(download||!data?.daily.length||loading?' disabled':''))).join('')}
       </div></div>`;
   }
   function origins(d){
     const web=originView==='pages',scope=d.chatPages.length?slice:'combined';
     const rows=d.sources.filter(s=>s.visits||s.orders||channels.slice(0,3).includes(s.key));
     const pages=d[scope],expanded=expand.has('origins');
     const items=web?(expand.has('pages')?pages:pages.slice(0,6)):expanded?d.sources:rows;
     const max=Math.max(1,...items.map(s=>s.visits));
     const head=button(web?'page-links':'links',icon('link',16)+(web?'Enlaces por página':'Enlaces por medio'),'soft','aria-haspopup="dialog"');
     const toggle=(m,key,label,on)=>button(m,label,'','data-group="'+key+'" aria-pressed="'+on+'"');
     const filters=web&&d.chatPages.length?`<div class="stat-page-filters" role="group" aria-label="Filtrar páginas por medio">${[['combined','Todas'],['pages','Desde la web'],['chatPages','Por WhatsApp']].map(([k,l])=>toggle('scope',k,l,scope===k)).join('')}</div>`:'';
     const showMore=web?(!items.length?none('Aún no hay visitas de estas páginas en el período elegido.'):moreButton('pages',pages.length)):
       d.sources.length>rows.length?button('more',expanded?'Mostrar menos':'Ver todos los medios','text stat-more','data-group="origins" aria-expanded="'+expanded+'"'):'';
     const note=web?'Se cuenta la página de entrada, aunque se reserve otro tema. «Por WhatsApp» incluye solo los enlaces que llevan una página indicada. Estos turnos ya figuran en Medios.':
       'El enlace de cada medio permite contar sus reservas aunque el navegador oculte el origen. Si se reenvía, conserva el medio original.';
     return `<section class="card stat-origins"><div class="stat-origins-head"><h3>Origen de las visitas</h3>
       <div class="seg stat-origins-views" role="group" aria-label="Desglosar el origen">${toggle('origin','media','Medios',!web)}${toggle('origin','pages','Páginas web',web)}</div>${head}</div>
       ${filters}
       <div class="stat-list" role="table" aria-label="Visitas y turnos por ${web?'página':'medio'}">
       <div role="row" class="stat-line head"><span role="columnheader">${web?'Página':'Medio'}</span><span role="columnheader">Visitas</span><span role="columnheader">Turnos</span><span role="columnheader">Conversión</span></div>
       ${items.map(s=>`<div role="row" class="stat-line"><div role="cell">${esc(s.label)}${s.path?'<small class="stat-route">'+esc(s.path)+'</small>':''}${s.key==='unlinked'?'':meter(s.visits/max)}</div><span role="cell">${s.key==='unlinked'?'—':num(s.visits)}</span><b role="cell">${num(s.orders)}</b><span role="cell">${pct(s.rate)}</span></div>`).join('')}
       </div>${showMore}
       ${web&&!catalog&&pages.some(p=>p.key)?'<p class="info">No se pudieron cargar los títulos. Actualizá el informe para volver a intentarlo.</p>':''}
       <p class="stat-caption">${note}</p></section>`;
   }
   function showLinks(){
     if(!data)return;
     const list=channels.map(key=>{
       const label=esc(data.sources.find(s=>s.key===key).label);
       const url=getURL()+'?origen='+key;
       return `<div class="stat-link"><div><strong>${label}</strong><span>${esc(url.slice(url.indexOf('?')))}</span></div>
        ${button('copy',icon('copy',16)+'Copiar','soft','data-group="'+key+'" aria-label="Copiar enlace para '+label+'"')}
        <input type="text" readonly hidden aria-label="Enlace para ${label}" value="${esc(url)}"></div>`;
     }).join('');
     modal('Enlaces por medio','<p class="info">Usá el enlace que corresponde a cada medio. Todos abren la misma turnera.</p><div class="stat-link-list">'+list+
       '</div><p class="info" role="status" id="stat-copy-status">El botón de enlace de la barra superior sigue copiando el enlace general.</p>','stat-link-sheet');
   }
   const pageURL=(medium,key)=>getURL()+'?origen='+medium+'&pagina='+key;
   function showPageMatches(reset){
     const box=$('#stat-pages'),search=$('#stat-find-page');
     if(!box||!catalog||!search)return;
     if(reset){pageLimit=12;box.scrollTop=0}
     let q=search.value.trim();
     if(/^https?:\/\//i.test(q)){
       try{const u=new URL(q);q=['cardenasyasociados.com.ar','www.cardenasyasociados.com.ar'].includes(u.hostname)?u.pathname:'sitioexterno'}catch{}
     }
     const terms=fold(q).split(' ').filter(Boolean),entries=[...catalog.values()];
     const results=q.startsWith('/')?entries.filter(s=>s.path===q||s.path===q+'/'):entries.filter(s=>terms.every(t=>s.search.includes(t)));
     const count=results.length;
     $('#stat-count').textContent=count?num(count)+(count===1?' página':' páginas'):'Sin coincidencias';
     box.innerHTML=results.slice(0,pageLimit).map(s=>`<div class="stat-link">
       <div><strong>${esc(s.label)}</strong><span>${s.ref?esc(s.ref)+' · ':''}${esc(s.path)}</span></div>
       ${button('copy-page',icon('copy',16)+'Copiar','soft','data-group="'+s.key+'" aria-label="Copiar enlace de '+esc(s.label)+'"')}
       <input type="text" readonly hidden aria-label="Enlace de ${esc(s.label)}" value="${esc(pageURL(pageLink,s.key))}"></div>`).join('')+
       (count>pageLimit?button('more-links','Mostrar más','text stat-more'):count?'':none('Probá con el título, la ruta o el código de la nota.'));
   }
   function updatePageLinks(){
     const chat=pageLink==='whatsapp';
     for(const b of light.querySelectorAll('[data-m=page-medium]'))b.setAttribute('aria-pressed',String(b.dataset.group===pageLink));
     $('#stat-page-note').textContent=chat?'Elegí la página desde la que te escribieron. El enlace conserva WhatsApp como medio.':'Usá cada enlace en su página del sitio. Copiarlo no modifica la web.';
     $('#stat-copy-status').textContent='Si se reenvía, conserva el medio y la página elegidos.';
     showPageMatches(true);
   }
   async function showPageLinks(){
     if(!data)return;
     modal('Enlaces por página','<p class="info" role="status" id="stat-loading-pages">Cargando páginas…</p>','stat-page-sheet');
     const pending=$('#stat-loading-pages');
     try{await loadCatalog()}catch{
       if(pending.isConnected)pending.innerHTML='No se pudo cargar el listado. '+button('page-links','Reintentar','text');
       return;
     }
     if(!pending.isConnected||!active()||!data)return;
     modal('Enlaces por página',`<div class="seg" role="group" aria-label="Medio del enlace">
       ${button('page-medium','WhatsApp','','data-group="whatsapp"')}${button('page-medium','Web del estudio','','data-group="web"')}</div>
       <p class="info" id="stat-page-note"></p>
       <label class="search">${icon('search',18)}<input type="search" id="stat-find-page" placeholder="Título, enlace o código" aria-label="Buscar página" autocomplete="off" maxlength="320"></label>
       <span id="stat-count" role="status"></span><div class="stat-link-list" id="stat-pages"></div>
       <p class="info" role="status" id="stat-copy-status"></p>`,'stat-page-sheet');
     updatePageLinks();
   }
   light.addEventListener('input',e=>{if(e.target.id==='stat-find-page'&&active())showPageMatches(true)},{signal});
   async function copy(btn,key,isPage=false){
     if(isPage?!catalog?.has(key):!channels.includes(key))return;
     const field=btn.parentElement.querySelector('input'),msg=$('#stat-copy-status');
     if(!field||!msg||field.value!==(isPage?pageURL(pageLink,key):getURL()+'?origen='+key))return;
     const label=btn.parentElement.querySelector('strong').textContent;
     try{
       await navigator.clipboard.writeText(field.value);
       if(!btn.isConnected||!active())return;
       for(const other of light.querySelectorAll('.stat-link button')){
         other.innerHTML=other===btn?icon('tick',16)+'Copiado':icon('copy',16)+'Copiar';
       }
       msg.textContent=isPage?'Enlace copiado para '+(pageLink==='web'?'la web':'WhatsApp')+'.':'Enlace para '+label+' copiado.';
     }catch{
       if(!btn.isConnected||!active())return;
       field.hidden=false;field.focus();field.select();
       msg.textContent='Seleccioná y copiá el enlace en el campo.';
     }
   }
   function funnel(d){
     const worst=d.steps.filter(s=>s.drop>0).sort((a,b)=>b.drop-a.drop)[0];
     return `<section class="card stat-funnel"><h3>Recorrido de las visitas</h3>
       <div class="stat-stage head"><span>Etapa</span><span>Visitas</span><span>Del total</span><span>Sin avanzar</span></div>
       ${d.steps.map(s=>`<div class="stat-stage"><div><span>${s.label}</span>${meter(s.rate)}</div><b>${num(s.n)}</b><span>${pct(s.rate)}</span><span>${s.drop==null?'—':num(s.drop)}</span></div>`).join('')}
       <p class="stat-caption">${worst?'El mayor descenso se da después de «'+worst.label+'» ('+num(worst.drop)+(worst.drop===1?' visita).':' visitas).'):
         d.visits?'Todas las visitas llegaron a confirmar.':'Los pasos se completarán con las primeras visitas.'}</p></section>`;
   }
   function table(d,k){
     const clicks=k==='actions',list=d[k].filter(t=>t.visits||t.orders||t.clicks);
     const shown=expand.has(k)?list:list.slice(0,6);
     const header=clicks?'Acción':{branches:'Rama',topics:'Tema',modes:'Modalidad'}[k];
     const first=clicks?'clicks':'visits',second=clicks?'visits':'orders';
     const max=Math.max(1,...list.map(t=>t[first]));
     return `<div class="stat-list" role="table" aria-label="${header}">
       <div role="row" class="stat-line head"><span role="columnheader">${header}</span><span role="columnheader">${clicks?'Clics':'Visitas'}</span><span role="columnheader">${clicks?'Visitas':'Turnos'}</span></div>
       ${shown.map(t=>`<div role="row" class="stat-line"><div role="cell">${esc(t.label)}${meter(t[first]/max)}</div><b role="cell">${num(t[first])}</b><span role="cell">${num(t[second])}</span></div>`).join('')}</div>
       ${!list.length?none(clicks?'Todavía no se registraron clics.':'Sin selecciones en este período.'):moreButton(k,list.length)}`;
   }
   function interest(d){
     return `<section class="card stat-interest"><h3>Qué consultaron</h3>
       <div role="group" class="seg" aria-label="Agrupar consultas">${[['branches','Ramas'],['topics','Temas'],['modes','Modalidades']].map(([k,label])=>
          button('view',label,'','data-group="'+k+'" aria-pressed="'+(view===k)+'"')).join('')}</div>
       ${table(d,view)}
       <p class="stat-caption">Cada visita cuenta en su última selección. Los turnos se agrupan según la reserva confirmada.</p></section>`;
   }
   function trend(d){
     const bars=barsFor(d.daily,30);
     const max=Math.max(1,...bars.map(b=>Math.max(b.visits,b.orders)));
     const title=b=>b.label+' · '+num(b.visits)+(b.visits===1?' visita':' visitas')+' · '+num(b.orders)+(b.orders===1?' turno':' turnos');
     const note=bars.length?'Último período · '+title(bars.at(-1)):'';
     const rows=expand.has('days')?d.daily.slice().reverse().map(t=>`<div role="row" class="stat-line"><span role="cell">${date(t.day)}</span><b role="cell">${num(t.stages[0])}</b><span role="cell">${num(t.orders)}</span></div>`).join(''):'';
     return `<section class="card stat-trend"><h3>Actividad por fecha</h3>
       <div class="stat-key"><span>Visitas</span><span>Turnos</span></div>
       ${!d.visits&&!d.orders?none('Sin actividad en las fechas elegidas.'):`<div class="stat-plot">${bars.map((b,i)=>
         button('bar','<i style="height:'+b.visits/max*100+'%"></i><i style="height:'+b.orders/max*100+'%"></i>','stat-bar',
         'data-group="'+i+'" aria-label="'+title(b)+'" title="'+title(b)+'" aria-pressed="'+(i===bars.length-1)+'"')).join('')}</div>
       <div class="stat-axis"><span>${compact(d.daily[0].day)}</span>${bars.length>1?'<span>'+compact(d.daily.at(-1).day)+'</span>':''}</div>
       <p id="stat-readout" aria-live="polite">${note}</p>`}
       ${button('more',rows?'Ocultar detalle diario':'Ver detalle diario','text stat-more','data-group="days" aria-expanded="'+!!rows+'"')}
       ${rows?'<div class="stat-days" role="table" aria-label="Detalle diario" tabindex="0"><div role="row" class="stat-line head"><span role="columnheader">Fecha</span><span role="columnheader">Visitas</span><span role="columnheader">Turnos</span></div>'+rows+'</div>':''}</section>`;
   }
   function body(d){
     if(!d.daily.length)return '<section class="card stat-zero"><h3>Período anterior a la medición</h3><p>'+source(d)+'. Elegí un período posterior.</p></section>';
     return `<div class="stat-summary card">${cards(d).map(([title,n])=>'<div><span>'+title+'</span><b>'+n+'</b></div>').join('')}</div>
       <div class="stat-stamp"><span>${source(d)} · Hora argentina</span><span>Actualizado el ${d.generated}</span></div>
       ${!d.visits&&!d.orders?'<p role="status" class="stat-zero">Aún no hay actividad registrada en este período.</p>':''}
       ${origins(d)}
       <div class="stat-panels"><div>${funnel(d)}${trend(d)}</div>
       <div>${interest(d)}<section class="card stat-actions"><h3>Clics por acción</h3>${table(d,'actions')}
       <p class="stat-caption">Un mismo visitante puede pulsar varias veces el mismo botón.</p></section></div></div>
       <details class="stat-notes"><summary>Cómo se cuentan los resultados ${icon('down',16)}</summary>
       <p>Una visita representa un recorrido en una pestaña. Las recargas cercanas y los pasos repetidos se cuentan una vez. Una persona puede iniciar varias visitas. Se excluyen las vistas del Gestor, los accesos directos a reprogramación y los regresos del pago.</p>
       <p>Las visitas se agrupan por fecha de apertura. «Sin avanzar» indica cuántas aún no llegaron al paso siguiente. La conversión es el porcentaje de visitas que alcanzaron una confirmación.</p>
       <p>Cada reserva confirmada por el servidor cuenta una sola vez, aunque después se reprograme o cancele. Hubo ${num(d.orders-d.free)} con cargo y ${num(d.free)} sin cargo. ${d.unlinked?num(d.unlinked)+' sin visita asociada se contabilizan por fecha de reserva y se excluyen del cálculo de conversión.':''}</p>
       <p>El medio se determina al entrar. Se usa primero el enlace específico y, si falta, el sitio que informa el navegador. «Sin identificar» reúne accesos directos, visitas anteriores sin medio y visitas sin un origen reconocible. «Otros sitios» agrupa el resto de las webs. «Sin visita asociada» incluye confirmaciones sin un recorrido medible.</p>
       <p>En Páginas web se usa la página indicada en el enlace o la página pública del estudio que informa el navegador. Si solo se conoce el dominio, figura «Página sin identificar». Por WhatsApp se cuenta únicamente la página indicada al copiar el enlace. La página puede diferir del tema elegido y se conserva si se reenvía el enlace.</p>
       <p>Los bloqueos de privacidad o los problemas de conexión pueden reducir el recuento de visitas y clics. La medición abarca las acciones principales del formulario.</p></details>`;
   }
   function render(){
     return `<div class="stats" aria-labelledby="stat-title">${top()}<div class="stat-body" aria-busy="${loading}">${error?
       '<div class="card stat-zero"><p role="alert">'+esc(error)+'</p>'+button('reload','Reintentar')+'</div>':data?body(data):
       '<p class="card stat-zero" role="status">Consultando estadísticas…</p>'}</div></div>`;
   }
   const redraw=focus=>{
     const el=$('.stats');
     if(!active()||!el)return;
     el.outerHTML=render();
     if(focus)$(focus)?.focus({preventScroll:true});
   };
   function hide(){
     job?.abort();job=null;data=null;loading=false;download='';error='';expand.clear();
   }
   async function reload(){
     if(!active())return;
     job?.abort();const ticket=job=new AbortController();
     if(preset){to=today();from=M.plus(to,1-Number(preset))}
     loading=true;error='';data=null;download='';redraw();
     try{
       const r=await services.online('estadisticas',{from,to},ticket.signal);
       if(ticket!==job||!active())return;
       if(r.from!==from||r.to!==to)throw Error('El período cambió. Volvé a consultar.');
       if([...(r.pages||[]),...(r.chatPages||[])].some(p=>p.key)){
         try{await loadCatalog()}catch{} // El resto del informe no depende de este listado.
         if(ticket!==job||!active())return;
       }
       data=summarize(r,catalog||new Map());
     }catch(e){
       if(ticket===job&&active())error=e.message||'No se pudieron consultar las estadísticas.';
     }finally{if(ticket===job&&active()){loading=false;redraw()}}
   }
   function choosePeriod(){
     const max=today();
     modal('Período',`<div class="stat-presets">${[['1','Hoy'],['7','Últimos 7 días'],['30','Últimos 30 días'],['90','Últimos 90 días']].map(([k,l])=>button('period',l,'soft','data-group="'+k+'" aria-pressed="'+(k===preset)+'"')).join('')}</div>
       <div class="stat-range">${[['from','Desde',from],['to','Hasta',to]].map(([k,l,v])=>'<label class="field"><span>'+l+'</span><input id="stats-'+k+'" type="date" min="2020-01-01" max="'+max+'" required value="'+v+'"></label>').join('')}</div>
       <p id="stat-dates-error" role="alert" class="info">Hasta 366 días, en hora argentina.</p>${button('apply','Ver período','primary wide')}`,'stat-picker');
   }
   async function save(k){
     const copy=data;
     if(!copy||!copy.daily.length||loading||download)return;
     download=k;redraw();
     try{
       await services.exportFile(k,()=>{
         if(!active()||data!==copy||signal.aborted)return;
         if(k==='pdf')pdf(copy,window.jspdf.jsPDF);
         else excel(copy,window.XLSX);
       });
     }catch{if(active()&&data===copy)toast('No se pudo generar el archivo. Volvé a intentarlo.')}
     finally{if(copy===data&&active()){download='';redraw('[data-m="'+k+'"]')}}
   }
   light.addEventListener('click',event=>{
     const btn=event.target.closest('[data-m]');if(!btn||!active()||btn.disabled)return;
     const {m,group:k}=btn.dataset;
     if(m==='links')return showLinks();
     if(m==='copy')return copy(btn,k);
     if(m==='page-links')return showPageLinks();
     if(m==='page-medium'){pageLink=k;return updatePageLinks()}
     if(m==='more-links'){pageLimit+=24;return showPageMatches(false)}
     if(m==='copy-page')return copy(btn,k,true);
     if(m==='dates')return choosePeriod();
     if(m==='period'||m==='apply'){
       if(m==='apply'){
         const a=$('#stats-from'),b=$('#stats-to');
         if(!a.checkValidity()||!b.checkValidity()||a.value>b.value||M.plus(a.value,365)<b.value){
           const err=$('#stat-dates-error');err.textContent='Revisá ambas fechas. El período admite hasta 366 días y termina como máximo hoy.';err.className='error';return;
         }
         from=a.value;to=b.value;preset='';
       }else preset=k;
       dismiss();expand.clear();services.scrollTop();return reload();
     }
     if(m==='reload')return reload();
     if(m==='pdf'||m==='excel')return save(m);
     if(m==='bar'){
       for(const b of light.querySelectorAll('.stat-bar'))b.setAttribute('aria-pressed',String(b===btn));
       $('#stat-readout').textContent=btn.title;return;
     }
     if(m==='origin')originView=k;
     else if(m==='scope'){slice=k;expand.delete('pages')}
     else if(m==='view')view=k;
     else if(m==='more')expand.has(k)?expand.delete(k):expand.add(k);
     else return;
     redraw('[data-m="'+m+'"][data-group="'+k+'"]');
   },{signal});
   return {render,reload,hide};
 };

 const filename=(d,ext)=>'Turnera-'+d.from+'-al-'+d.to+'.'+ext;
 function excel(d,X){
   const book=X.utils.book_new(),end=d.daily.length+1;
   const number='#,##0',percent='0.0%';
   const value=(v,f,z=number)=>({v:v??'n.a.',t:v==null?'s':'n',f,z});
   const quotient=(n,b,v)=>value(v,'IF('+b+'=0,"n.a.",'+n+'/'+b+')',percent);
   const sum=(col,v)=>value(v,'SUM(Diario!'+col+'2:'+col+end+')');
   function add(name,rows,widths,filter=true){
     const sheet=X.utils.aoa_to_sheet(rows);
     sheet['!cols']=widths.map(wch=>({wch}));
     sheet['!rows']=rows.map((_,i)=>({hpt:filter&&i===0?24:17}));
     if(filter)sheet['!autofilter']={ref:X.utils.encode_range({r:0,c:0},{r:rows.length-1,c:widths.length-1})};
     for(const [key,cell] of Object.entries(sheet)){
       if(!key.startsWith('!')&&cell.t==='n'&&!cell.z)cell.z=number;
     }
     X.utils.book_append_sheet(book,sheet,name);
   }
   const summary=[
     [],[null,'Cárdenas y Asociados'],[null,'Estadísticas de la turnera'],[],
     [null,'Indicador','Resultado',null,'Período',d.range],
     [null,'Visitas',sum('B',d.visits),null,'Medición desde',date(d.since)+' a las '+hour(d.started)+' h'],
     [null,'Clics',sum('C',d.clicks),null,'Actualizado',d.generated.replace(' · ',' a las ')],
     [null,'Turnos confirmados',sum('D',d.orders),null,'Zona horaria','Buenos Aires'],
     [null,'Visitas con reserva',sum('E',d.won),null,'Fuente','Turnera del estudio'],
     [null,'Conversión',quotient('C9','C6',d.conversion)],
     [null,'Turnos con cargo',value(d.orders-d.free,'C8-C12')],
     [null,'Turnos sin cargo',sum('F',d.free)],
     [null,'Turnos sin visita asociada',sum('G',d.unlinked)],
     [],[],[null,'Etapa','Visitas','Del total','Sin avanzar'],
     ...d.steps.map((s,i)=>{
       const r=i+17,col=['B','H','I','J','K','L','E'][i];
       return [null,s.label,i===0||i===6?value(s.n,i?'C9':'C6'):sum(col,s.n),quotient('C'+r,'$C$6',s.rate),
          i<6?value(s.drop,'C'+r+'-C'+(r+1)):null];
     }),
     [],[null,'Criterios de medición'],
     [null,'Una visita corresponde a un recorrido en una pestaña. Los clics pueden repetirse.'],
     [null,'La conversión mide las visitas que llegaron a una confirmación sobre las visitas registradas.'],
     [null,'Cada visita se atribuye al día en que comenzó y a su último tema elegido.'],
     [null,'Un turno sin visita asociada se asigna al día de la reserva y se excluye de la conversión.'],
     [null,'Los cambios de fecha y las cancelaciones posteriores conservan el registro de la confirmación.'],
     [null,'Origen usa el enlace de entrada o el sitio que informa el navegador. Un reenvío conserva el medio del enlace.'],
     [null,'Sin identificar incluye los accesos directos y las visitas cuyo medio se desconoce.'],
     [null,'Páginas desglosa las entradas web y los enlaces de WhatsApp con página indicada. Ya se cuentan en Origen.'],
     [null,'La página corresponde al enlace o al sitio de procedencia y puede diferir del tema elegido.']
   ];
   add('Resumen',summary,[3,34,16,15,24,36],false);
   const dayNumber=s=>Date.parse(s+'T00:00:00Z')/86400000+25569;
   add('Diario',[['Fecha','Visitas','Clics','Confirmados','Visitas con reserva','Sin cargo','Sin visita asociada','Consulta','Modalidad','Fecha y hora','Datos personales','Pago o confirmación','Conversión'],
     ...d.daily.map((t,i)=>[{t:'n',v:dayNumber(t.day),z:'dd/mm/yyyy'},t.stages[0],t.clicks,t.orders,t.stages[6],t.free,t.unlinked,
       ...t.stages.slice(1,6),quotient('E'+(i+2),'B'+(i+2),rate(t.stages[6],t.stages[0]))])],
     [17,14,13,18,23,15,23,15,16,19,22,25,16]);
   add('Ramas',[['Rama','Visitas','Turnos confirmados'],...d.branches.map((r,i)=>{
     const l=d.topics.length+1;
     const by=(col,n)=>value(n,'SUMIF(Temas!$B$2:$B$'+l+',A'+(i+2)+',Temas!$'+col+'$2:$'+col+'$'+l+')');
     return [r.label,by('C',r.visits),by('D',r.orders)];
   })],[43,16,25]);
   add('Temas',[['Tema','Rama','Visitas','Turnos confirmados'],...d.topics.map(t=>[t.label,t.branch,t.visits,t.orders])],[57,43,16,25]);
   add('Modalidades',[['Modalidad','Visitas','Turnos confirmados'],...d.modes.map(t=>[t.label,t.visits,t.orders])],[30,16,25]);
   add('Clics',[['Acción','Clics','Visitas que la usaron'],...d.actions.map(t=>[t.label,t.clicks,t.visits])],[40,16,28]);
   add('Origen',[['Medio','Visitas','Turnos confirmados','Visitas con reserva','Conversión'],
     ...d.sources.map((s,i)=>[s.label,s.visits,s.orders,s.won,quotient('D'+(i+2),'B'+(i+2),s.rate)])],
     [31,17,25,24,18]);
   // Una fila por página, con el total y las dos vías de entrada en columnas.
   // Las fórmulas usan las visitas que convirtieron, no la cantidad de turnos.
   const web=new Map(d.pages.map(s=>[s.key,s])),wa=new Map(d.chatPages.map(s=>[s.key,s]));
   add('Páginas',[['Página de origen','Visitas','Turnos confirmados','Visitas con reserva','Conversión','Visitas web','Turnos web','Visitas web con reserva','Visitas por WhatsApp','Turnos por WhatsApp','Visitas de WhatsApp con reserva','Referencia','Ruta en la web'],
     ...d.combined.map((s,i)=>{
        const a=web.get(s.key),b=wa.get(s.key),r=i+2;
        return [s.label,value(s.visits,'F'+r+'+I'+r),value(s.orders,'G'+r+'+J'+r),value(s.won,'H'+r+'+K'+r),quotient('D'+r,'B'+r,s.rate),
          a?.visits||0,a?.orders||0,a?.won||0,b?.visits||0,b?.orders||0,b?.won||0,s.ref,s.path];
     })],[76,14,25,24,18,17,17,28,25,26,38,21,104]);
   book.Props={Title:'Estadísticas de la turnera',Author:'Cárdenas y Asociados'};
   X.writeFile(book,filename(d,'xlsx'),{compression:true});
 }

 function pdf(d,PDF){
   const doc=new PDF({unit:'mm',format:'a4',orientation:'portrait',compress:true,putOnlyUsedFonts:true});
   doc.setProperties({title:'Estadísticas de la turnera',author:'Cárdenas y Asociados',subject:d.range});
   const L=17,R=193;
   const text=(x,y,s,size=10,bold=false,grey=29,align='left',max=180)=>{
     const value=String(s).replace(/\u202f|\u00a0/g,' ');
     doc.setFont('helvetica',bold?'bold':'normal').setFontSize(size).setTextColor(grey);
     const width=doc.getTextWidth(value);
     if(width>max)doc.setFontSize(Math.max(7,size*max/width));
     doc.text(value,x,y,{align});
   };
   const right=(x,y,s,size=10,b=false,c=29,max=58)=>text(x,y,s,size,b,c,'right',max);
   const line=(y,c=222,x=L,w=R)=>doc.setLineWidth(.19).setDrawColor(c).line(x,y,w,y);
   const block=(x,y,w,h,c)=>{if(w>0&&h>0)doc.setFillColor(c).rect(x,y,w,h,'F')};
   const bar=(x,y,w,r)=>{block(x,y,w,1.15,234);if(r>0)block(x,y,Math.min(w,Math.max(.3,w*r)),1.15,50)};
   const page=(title,extra=false)=>{
     if(extra)doc.addPage();
     doc.setFillColor(27).roundedRect(L,13,11,11,2.8,2.8,'F');
     text(L+5.5,19.7,'CyA',9.4,true,255,'center');
     text(32,19.7,'Cárdenas y Asociados',10,true);
     right(R,19.6,'TURNERA    /    ESTADÍSTICAS',8,true,98);
     line(29,50);
     text(L,42,title,21,true);
     right(R,41.4,d.range,10,false,78);
   };
   const head=(y,title,c1='Visitas',c2='Turnos')=>{
     text(L,y,title,12,true);
     right(161,y,c1,8.6,true,92);
     right(R,y,c2,8.6,true,92);
     line(y+3.5,126);
   };
   page('Reservas y visitas');
   cards(d).forEach(([title,n],i)=>{
     const x=L+45*i;
     text(x,56,title,9,false,90);
     text(x,66.4,n,20,true,26,'left',40);
   });
   text(L,76,num(d.orders-d.free)+' con cargo   /   '+num(d.free)+' sin cargo   /   '+num(d.unlinked)+' sin visita asociada',9,false,82);
   line(81);
   text(L,93,'Recorrido de las visitas',12,true);
   right(132,93,'Visitas',8.6,true,92);
   right(160,93,'Del total',8.6,true,92);
   right(R,93,'Sin avanzar',8.6,true,92);line(96.5,126);
   d.steps.forEach((s,i)=>{
     const y=105+10.1*i;
     text(L,y,s.label,10,i===6);
     bar(66,y-1.8,44,s.rate);
     right(132,y,num(s.n),10,true,26,20);
     right(160,y,pct(s.rate),10,false,70,23);
     right(R,y,s.drop==null?'—':num(s.drop),10,false,70,26);
     line(y+3.8);
   });
   text(L,178,'La conversión indica qué porcentaje de las visitas llegó a confirmar al menos una reserva.',9,false,87);
   text(L,183,'Cada etapa cuenta una vez por visita. «Sin avanzar» incluye a quienes siguen completando la reserva.',9,false,87);
   const bins=barsFor(d.daily,31),max=Math.max(1,...bins.map(b=>Math.max(b.visits,b.orders)));
   text(L,197,'Actividad por fecha',12,true);
   block(143,194.3,3,3,191);text(148,197,'Visitas',9,false,75);
   block(171,194.3,3,3,31);text(176,197,'Turnos',9,false,75);
   if(d.visits||d.orders){
     const w=166/bins.length;
     [0,.5,1].forEach(f=>line(237-31*f,226,27,R));
     right(24,207.5,num(max),8,false,94,10);right(24,238.3,'0',8,false,94);
     bins.forEach((b,i)=>{
       const x=27+w*(i+.5),width=Math.min(13,w*.68);
       for(const [n,c,r] of [[b.visits,191,1],[b.orders,31,.68]]){
         const h=n?Math.max(.55,31*n/max):0;
         block(x-width*r/2,237-h,width*r,h,c);
       }
     });
     const picks=new Set([0,Math.floor((bins.length-1)/2),bins.length-1]);
     for(const i of picks){
       const x=27+w*(i+.5);
       text(Math.max(40,Math.min(181,x)),244,bins[i].label,8,false,87,'center',32);
     }
   }else{
     line(207);text(105,224,'No se registró actividad durante el período medido.',10,false,100,'center');line(237);
   }
   text(L,256,source(d)+'. Horarios de Buenos Aires.',9,false,80);
   text(L,262,'Las visitas se atribuyen a la fecha de apertura. Una persona puede iniciar varias visitas.',9,false,80);
   text(L,268,'Los turnos sin visita se asignan a la fecha de reserva y se excluyen de la conversión.',9,false,80);
   const sections=d.branches.map(branch=>[branch,...d.topics.filter(t=>t.branch===branch.label&&t.label!==branch.label)]);
   if(d.visits||d.orders){
     page('Ramas y temas',true);
     head(55,'Última selección');
     let y=65;
     for(const group of sections){
       const height=group.length*6.1+1;
       if(y+height>264){page('Ramas y temas',true);head(55,'Última selección');y=65}
       for(const [i,row] of group.entries()){
         if(!i)block(L,y-4.6,R-L,6.15,244);
         text(i?25:19.2,y,row.label,9.35,!i,i?72:26,'left',110);
         right(161,y,num(row.visits),9.35,!i,34,25);
         right(R-2.1,y,num(row.orders),9.35,!i,34,24);
         y+=6.1;
       }
       y+=1;
     }
     text(L,267,'Las filas resaltadas son los totales de cada rama e incluyen los temas que aparecen debajo.',9,false,80);
     text(L,273,'Los turnos se cuentan una sola vez, aun si después se reprograman o cancelan.',9,false,80);
     page('Origen, modalidades y clics',true);
     text(L,55,'Origen de las visitas',12,true);
     right(129,55,'Visitas',8.6,true,92);right(157,55,'Turnos',8.6,true,92);right(R,55,'Conversión',8.6,true,92);line(58.4,126);
     const peakSource=Math.max(1,...d.sources.map(s=>s.visits));
     d.sources.forEach((s,i)=>{
       const y=64+i*5.6;
       text(L,y,s.label,9.5,true,36,'left',56);
       if(s.key!=='unlinked')bar(77,y-1.65,29,s.visits/peakSource);
       right(129,y,s.key==='unlinked'?'—':num(s.visits),9.4,false,55,19);
       right(157,y,num(s.orders),9.4,true,35,23);right(R,y,pct(s.rate),9.4,false,55,28);
       line(y+2.35,232);
     });
     const table=(rows,first,second,start,step)=>{
       const peak=Math.max(1,...rows.map(r=>r[first]));
       rows.forEach((row,i)=>{
         const y=start+step*i;
         text(L,y,row.label,9.25,false,35,'left',75);
         bar(96,y-1.65,36,row[first]/peak);
         right(161,y,num(row[first]),9.6,true,32,24);
         right(R,y,num(row[second]),9.6,false,58,26);
         line(y+2.45,232);
       });
     };
     head(114,'Modalidad');table(d.modes,'visits','orders',121,5.5);
     head(147,'Acción','Clics','Visitas');table(d.actions,'clicks','visits',154,5.14);
     text(L,266,'El medio corresponde al enlace o al sitio de procedencia. Un enlace reenviado conserva su medio.',8.9,false,80);
     text(L,272,'Los clics incluyen repeticiones. La columna Visitas cuenta cada recorrido una vez por acción.',8.9,false,80);
     if(d.combined.length){
       let y;
       const pageHeading=()=>{
         page('Páginas del estudio',true);
         text(L,52,'Las visitas y los turnos de esta sección ya están incluidos en los totales por medio.',9.5,false,76);
         text(L,64,'Página de origen',11,true);
         for(const [x,s] of [[120,'Medio'],[140,'Visitas'],[162,'Turnos'],[R,'Conversión']])right(x,64,s,8.5,true,85);
         line(67.5,126);y=75;
         text(L,266,'Web incluye las entradas desde el sitio. WhatsApp incluye solo enlaces con una página indicada.',8.9,false,80);
         text(L,272,'La página puede diferir del tema reservado. Si el enlace se reenvía, mantiene su origen.',8.9,false,80);
       };
       pageHeading();
       const web=new Map(d.pages.map(s=>[s.key,s])),wa=new Map(d.chatPages.map(s=>[s.key,s]));
       for(const s of d.combined){
         const a=web.get(s.key),b=wa.get(s.key),both=a&&b;
         doc.setFont('helvetica','bold').setFontSize(9.4);
         const title=doc.splitTextToSize(s.label,76);
         doc.setFont('helvetica','normal').setFontSize(8);
         const detail=s.path?doc.splitTextToSize(s.path,76):[];
         const height=title.length*4.1+detail.length*3.6+5.2+(both?12:0);
         if(y+height>262)pageHeading();
         title.forEach((v,i)=>text(L,y+i*4.1,v,9.4,true,32,'left',76));
         detail.forEach((v,i)=>text(L,y+title.length*4.1+i*3.6,v,8,false,99,'left',76));
         const figures=(row,medium,at,sub=false)=>{
           const size=sub?8.5:9.4;
           right(120,at,medium,8.8,false,82,23);
           right(140,at,num(row.visits),size,false,sub?85:48,16);
           right(162,at,num(row.orders),size,!sub,sub?85:29,18);
           right(R,at,pct(row.rate),size,false,sub?85:55,25);
         };
         figures(s,both?'Total':a?'Web':'WhatsApp',y);
         if(both){
           const sub=y+height-17;
           figures(a,'Web',sub,true);figures(b,'WhatsApp',sub+5.4,true);
         }
         y+=height;line(y-5.9,225);
       }
     }
   }
   const pages=doc.getNumberOfPages();
   for(let n=1;n<=pages;n++){
     doc.setPage(n);line(280,164);
     text(L,286,'Actualizado el '+d.generated+'   /   Hora argentina',8.4,false,90);
     right(R,286,n+'   /   '+pages,8.4,true,65);
   }
   doc.save(filename(d,'pdf'));
 }

 return {create,summarize,pdf,excel,pageCatalog};
})();
