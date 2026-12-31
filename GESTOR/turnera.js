'use strict';
window.mountCyATurnera=function(host,services){

const light=host.shadowRoot||host.attachShadow({mode:'open'});
light.innerHTML=`<link rel="stylesheet" href="./turnera.css?v=tu52"><link rel="stylesheet" href="./turnera-informes.css?v=tu48"><div id="turnera-root"><div id="app"></div><dialog id="sheet" aria-labelledby="sheet-title"></dialog><div role="status" id="notice" hidden></div></div>`;
const M=CyATurneraModelo, $=s=>light.querySelector(s), $$=s=>[...light.querySelectorAll(s)];
const root=$('#turnera-root'), abort=new AbortController();
const syncTheme=()=>root.dataset.theme=document.documentElement.dataset.theme;
const observer=new MutationObserver(syncTheme);
observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});syncTheme();

const {money,time,minutes,fee,longDay,shift,fullMonth,week,monthDays,slots,intervals}=M;
const app=$('#app'), sheet=$('#sheet');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 chart:'<path d="M4 3v17h17M8 15v-4m5 4V5m5 10V8"/>',
 reload:'<path d="M20 10a8 8 0 1 0-.5 6.2M20 4v6h-6"/>',
 excel:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M3 15h18M10 10v10"/>',
 pdf:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5"/>',
 copyDone:'<rect x="7" y="7" width="14" height="14" rx="3"/><path d="M3 14V6a3 3 0 0 1 3-3h8m-3.5 11 2.5 2.5 4.5-5"/>',
 person:'<circle cx="12" cy="7.5" r="4"/><path d="M4.5 21v-2c0-3.5 3.5-5 7.5-5s7.5 1.5 7.5 5v2z"/>',
 panel:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16M3 9h6"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 moon:'<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.7V12l3.5 2"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 down:'<path d="m6.5 9 5.5 5.5L17.5 9"/>',
 prev:'<path d="m14.5 5.5-5.5 6.5 5.5 6.5" stroke-width="1.6"/>',next:'<path d="m9.5 5.5 5.5 6.5-5.5 6.5" stroke-width="1.6"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h.1m3.9 0h.1m3.9 0h.1M8 17.5h.1m3.9 0h.1"/>',
 tick:'<path d="m5 12.5 4.4 4.4L19 7"/>',
 phone:'<path d="M5.2 3.4 7.6 3a1.5 1.5 0 0 1 1.6 1l1 3.3c.2.6 0 1.2-.5 1.7l-1.6 1.4a14 14 0 0 0 5.6 5.6l1.4-1.6c.5-.6 1-.7 1.7-.5l3.2 1c.8.3 1.1.9 1 1.6l-.4 2.4c-.3 1.7-1.6 2.4-3.6 2C10.2 19.3 4.7 13.8 3.1 7c-.4-1.9.4-3.3 2.1-3.6z"/>',
 video:'<rect x="2" y="5.5" width="13.5" height="13" rx="3"/><path d="m15.5 10 5.2-3.7a.8.8 0 0 1 1.3.6v10.2a.8.8 0 0 1-1.3.6L15.5 14"/>',
 building:'<path d="M3 21h18M5 21V5.5a1.5 1.5 0 0 1 1.5-1.6L17.5 2A1.3 1.3 0 0 1 19 3.4V21m-9 0v-4h4v4M9 8h.4m5-.7h.4M9 12h.4m5-.7h.4"/>',
 ticket:'<path d="M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM15 5v2m0 4v2m0 4v2"/>',
 question:'<circle cx="12" cy="12" r="9"/><path d="M9.2 9.2a2.85 2.85 0 1 1 4.7 2.1c-1.4.9-1.9 1-1.9 2.4m0 3.2v.1"/>',
 link:'<path d="M10.3 13.8a4.7 4.7 0 0 0 6.8 0l3-3a4.8 4.8 0 0 0-6.8-6.8l-1.6 1.6m2 4.6a4.7 4.7 0 0 0-6.8 0l-3 3A4.8 4.8 0 0 0 10.7 20l1.6-1.6"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H6A3 3 0 0 0 3 6v7a2 2 0 0 0 2 2"/>',
 card:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
 mobile:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10.5 18.5h3"/>',
 mail:'<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="m3 7 9 6L21 7"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
 search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',
 edit:'<path d="m4 15-1 6 6-1L21 8a2 2 0 0 0 0-3l-2-2a2 2 0 0 0-3 0ZM14 5l5 5"/>',
 sliders:'<path d="M4 7h5m5 0h6M4 17h8m5 0h3"/><circle cx="11.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>'
};
const icon=(id,size=19)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
const selected=v=>v?' selected':'', disabled=v=>v?' disabled':'';
const button=(act,label,classes='text',attr='')=>`<button type="button" class="${classes}" data-act="${act}" ${attr}>${label}</button>`;
const tool=(act,symbol,label,attrs='')=>button(act,icon(symbol),'tool',`aria-label="${label}" title="${label}" ${attrs}`);
const pct=bps=>(bps/100).toLocaleString('es-AR',{maximumFractionDigits:2})+' %';
const topicList=M.areas.flatMap(group=>group.slice(1));
const textinput=(key,label,attrs='')=>`<label class="field"><span>${label}</span><input id="${key}" ${attrs}></label>`;
const row=(left,right,more='')=>`<div class="row ${more}"><span>${left}</span><strong>${right}</strong></div>`;

let state=M.restore(services.load()),day=M.now().slice(0,10),page='agenda',toastTimer,pricing=null,scheduleEdit=null,saving=false;
let monthKey='',requested=0,refreshed=0,loading=false,failure=false,raw=[],preferred='call',alerts=[];
let hoursKind='call',slotAudience='public';
const hoursTitle=kind=>kind==='office'?'Presencial':'Llamada y videollamada';
let monthRequest,undoBlock=null,feeReview='';
let committed=JSON.stringify(M.preferences(state));
const reports=window.CyAInformes?.create({M,light,services,active:()=>page==='stats'&&!host.hidden&&!abort.signal.aborted,
   modal,dismiss,toast,esc,icon,getURL:()=>publicURL,signal:abort.signal});
const bookingStates={
 confirmed:'Confirmado',pending:'Pago en revisión',checking:'Verificando el pago',blocked:'Pago bloqueado',
 hold:'En espera de pago',paid:'Pago aprobado',creating:'Enviando invitación',review:'Horario a revisar',
 expired:'Reserva vencida',cancelled:'Reserva liberada',cancel_pending:'Cancelación en curso',cancelled_by_office:'Cancelado por el estudio'
};
function bookingStatus(b){
 if(b.state==='cancel_pending'||b.state==='cancelled_by_office')return bookingStates[b.state];
 if(b.blocked)return 'Pago en revisión';
 if(b.state==='hold'&&(b.free||b.cents===0))return 'Por confirmar · Sin cargo';
 return bookingStates[b.state]||'Revisar turno';
}
function updateBusy(){
 state.busy=raw.map(e=>({...e,face:state.overrides[e.id]??e.face}));
 alerts=alerts.filter(a=>!a.liveOverlap);
 const busy=state.busy.filter(e=>!e.reservation);
 for(const e of state.busy){
   const b=e.reservation;
   if(!b||b.state!=='confirmed'||b.blocked||b.attendance&&b.attendance!=='open'||!e.occupies||
     Date.parse(b.day+'T00:00:00-03:00')+b.start*60000<=Date.now())continue;
   if(alerts.some(a=>a.booking===b.id&&(a.calendarDrift||a.reason?.startsWith('Superposición con '))))continue;
   const hit=M.nearby({busy},b.day).find(x=>{
     const gap=x.face||b.kind==='office'?state.buffer:0;
     return b.start<x.end+gap&&b.end+gap>x.start;
   });
   if(hit)alerts.push({booking:b.id,liveOverlap:true,reason:'Superposición con '+(hit.origin==='Gestor'?'un evento del Gestor':'otro evento de Google Calendar')+' o su margen de traslado'});
 }
}
function statusText(){
 if(failure)return `<div class="sync error" role="alert">No se pudieron leer las agendas. ${button('sync','Reintentar')}</div>`;
 if(loading&&!state.loaded)return '<p class="sync" role="status">Consultando las agendas…</p>';
 return '';
}
const occupiesTime=b=>b.occupies??!['review','blocked','checking','cancelled_by_office'].includes(b.state);
function calendarEvents(month,rows,web){
 const bookings=new Map(),differences=new Set();
 for(const b of [...web.rows.filter(occupiesTime),...(web.moves||[])]){
   const id='c1a'+b.id;
   if(!bookings.has(id))bookings.set(id,[]);
   bookings.get(id).push(b);
 }
 // El ID persiste al mover una invitación en Google. Solo reemplazarla
 // por la ficha si coinciden ambos extremos, también durante un cambio.
 const visible=rows.filter(event=>{
   const candidates=bookings.get(event.id);
   if(!candidates)return true;
   const start=Date.parse(event.start?.dateTime),end=Date.parse(event.end?.dateTime);
   if(candidates.some(b=>{
     const midnight=Date.parse(b.day+'T00:00:00-03:00');
     return start===midnight+b.start*60000&&end===midnight+b.end*60000;
   }))return false;
   if(M.agendaRows(month,[event],true).length)differences.add(candidates[0].id);
   return true;
 });
 alerts=[...(web.alerts||[])];
 for(const booking of differences){
   if(!alerts.some(a=>a.booking===booking&&a.reason==='Revisar turno en Google Calendar')){
     alerts.push({booking,calendarDrift:true,reason:'El horario en Google Calendar difiere del reservado. Se bloquearon ambos horarios.'});
   }
 }
 return M.agendaRows(month,visible,true);
}

async function refreshMonth(force=false){
 if(host.hidden||abort.signal.aborted||document.hidden||page!=='agenda')return;
 const startOfMonth=M.now().slice(0,7)+'-01';
 if(state.from!==startOfMonth){
   state.from=startOfMonth;state.until=M.plus(M.shift(startOfMonth,13)+'-01',-1);
   if(day<state.from)day=M.now().slice(0,10);
 }
 const month=day.slice(0,7);
 if(month===monthKey&&(loading||!force&&Date.now()-refreshed<60000))return;
 monthRequest?.abort();
 monthRequest=new AbortController();
 const token=++requested,{signal}=monthRequest;
 if(month!==monthKey||failure){state.loaded='';state.busy=[];raw=[];alerts=[]}
 loading=true;failure=false;monthKey=month;
 if(!state.loaded)draw();
 try{
   const [rows,web]=await Promise.all([services.agenda(month,signal),services.online('bookings',{month},signal)]);
   if(token!==requested||abort.signal.aborted)return;
   raw=calendarEvents(month,rows,web);
   state.edges=web.edges||[];
   for(const b of web.rows){
     const occupies=occupiesTime(b);
     raw.push({id:b.id,day:b.day,start:b.start,end:b.end,face:b.kind==='office',occupies,
       origin:'Turnera · '+bookingStatus(b)+(occupies?'':' · No bloquea el horario'),
       title:b.format+(b.customer?' · '+b.customer.name:''),reservation:b});
   }
   for(const b of web.moves||[])raw.push({id:b.id,day:b.day,start:b.start,end:b.end,face:b.kind==='office',
     origin:'Turnera · Cambio pendiente',title:state.formats.find(f=>f.key===b.kind)?.title||'Consulta',reservation:b});
   state.loaded=month;updateBusy();
 }catch{
   if(token!==requested||abort.signal.aborted)return;
   failure=true;state.loaded='';state.busy=[];raw=[];
 }finally{
   if(token===requested&&!abort.signal.aborted){
     loading=false;refreshed=Date.now();
     if(!host.hidden&&page==='agenda'&&day.startsWith(month))draw();
   }
 }
}
function restore(){
 const fresh=M.restore(services.load());
 const snapshot=JSON.stringify(M.preferences(fresh));
 if(snapshot===committed)return false;
 if(pricing)mergeFees(fresh);
 if(JSON.stringify(fresh.closed)!==JSON.stringify(state.closed))undoBlock=null;
 state=fresh;committed=snapshot;monthKey='';
 dismiss();
 return true;
}
async function persist(){
 const settings=M.preferences(state),after=JSON.stringify(settings);
 if(after===committed||saving)return;
 saving=true;host.inert=true;
 let saved=false;
 try{saved=await services.save(settings)}catch{}finally{saving=false;host.inert=false}
 if(abort.signal.aborted)return;
 if(saved){committed=after;publication='sending';attempt=0;connectionLabel();await connect()}
 else{
   const {loaded,edges}=state;
   state=M.restore(JSON.parse(committed));state.loaded=loaded;state.edges=edges;updateBusy();
   draw();toast('No se guardaron los cambios. Revise la conexión o vuelva a abrir el gestor.');
 }
}
function toast(msg){
 const el=$('#notice');(sheet.open?sheet:root).append(el);el.textContent=msg;el.hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2900);
}
function modal(title,content,kind=''){
 root.append($('#notice'));
 sheet.className=kind;
 sheet.innerHTML=`<header class="modal-head"><h2 id="sheet-title" tabindex="-1" autofocus>${title}</h2>${tool('close','close','Cerrar')}</header><div class="modal-body">${content}</div>`;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;$('#sheet-title').focus({preventScroll:true});
}
sheet.addEventListener('close',()=>{
 if(!abort.signal.aborted&&!sheet.open){
   dialogSeq++;searchSeq++;clearTimeout(searchTimer);lastQuery='';activeTurn=null;changing=null;
   root.append($('#notice'));sheet.replaceChildren();
 }
});
function dismiss(){if(sheet.open){sheet.close();root.append($('#notice'))}}

function draw(top=false){
 const prev=light.activeElement?.dataset;
 $('#notice').hidden=true;root.dataset.view='gestor';
 app.innerHTML=gestor();
 if(page==='referrals')filterHistory();
 if(page==='fees'){
   for(const field of $$('.charges input')){
     const key=feeKey(field.id);
     if(invalidFees.has(key))field.value=invalidFees.get(key);
   }
   recalc();
 }
 if(top)services.scrollTop();
 if(prev?.act&&!sheet.open){
   const next=$$('#app [data-act]').find(b=>b.dataset.act===prev.act&&b.dataset.key===prev.key);
   next?.focus({preventScroll:true});
 }
}
function monthNav(ym,kind,min=state.from.slice(0,7),max=state.until.slice(0,7)){
 return `<div class="month-nav"><h3>${fullMonth(ym)}</h3><div>${tool('prev','prev','Mes anterior',`data-key="${kind}"${disabled(ym<=min)}`)}${tool('next','next','Mes siguiente',`data-key="${kind}"${disabled(ym>=max)}`)}</div></div>`;
}
function costRows(p,admin=false){
 return `<div class="bill">${row(admin?'Neto deseado':'Honorarios',money(p.net))}
 ${row('Comisión de Mercado Pago<small>'+pct(p.effective)+' con IVA</small>',money(p.cost))}
 ${row(admin?'Precio final':'Total a pagar',money(p.total),'total')}</div>`;
}
function gestor(){
 const tabs=[['agenda','Calendario'],['hours','Disponibilidad'],['fees','Honorarios'],['referrals','Referidos']];
 const tabsHTML=tabs.map(([id,label])=>button('page',label,'',`data-key="${id}" aria-pressed="${page===id}"`)).join('');
 return `<div class="desk"><div class="desk-head"><div class="seg desk-tabs">${tabsHTML}</div>
 <div class="desk-actions">${button('connections',statusLabel(),'online-status'+(healthy()?' active':''))}${reports?tool('page','chart','Estadísticas','data-key="stats" aria-pressed="'+(page==='stats')+'"'):''}${tool('searchBooking','search','Buscar turnos')}${button('client',icon('person',18)+'<span>Vista del cliente</span>','soft','aria-label="Vista del cliente" title="Vista del cliente"')}${tool('link','link','Copiar enlace para clientes')}</div></div>
  <div id="publication" role="status" aria-live="polite" class="attention" ${publication?'':'hidden'}>${publicationInfo()}</div>
  ${alerts.length?'<div class="attention">'+alerts.map(a=>button(a.booking?'incident':'connections',esc(a.reason)+(a.booking?' · '+esc(a.booking.slice(0,8).toUpperCase()):'')+' <b>Revisar</b>','incident','data-key="'+esc(a.booking)+'"')).join('')+'</div>':''}
 <section class="workspace">${page==='agenda'?agenda():page==='hours'?availability():page==='referrals'?historyPage():page==='stats'?reports.render():charges()}</section></div>`;
}
function diary(d){return state.busy.filter(x=>x.day===d).sort((a,b)=>a.start-b.start)}
function slotDurations(general,client){
 if(client.brief)return '<p class="info">Solo para clientes verificados · '+duration(client.duration)+' sin cargo</p>';
 if(general.duration===client.duration)return '<p class="info">'+duration(general.duration)+' · Público general y clientes verificados</p>';
 const option=(key,label,f)=>button('checkAudience',label+' <strong>'+duration(f.duration)+'</strong>','',`data-key="${key}" aria-pressed="${slotAudience===key}"`);
 return '<div class="seg slot-audience" role="group" aria-label="Duración según el tipo de consultante">'+
   option('public','Público general',general)+option('client','Clientes verificados',client)+'</div>';
}
function agenda(){
 const formats=M.clientFormats(state).map(x=>x.brief?{...x,key:'brief'}:x);
 const client=formats.find(x=>x.key===preferred)||formats.find(x=>!x.brief);
 const general=state.formats.find(x=>x.active&&x.key===client?.key);
 const f=client?.brief||slotAudience==='client'?client:general;
 const ym=day.slice(0,7),today=M.now().slice(0,10),days=monthDays(ym),entries=diary(day),ranges=intervals(state,day,f?.key);
 const grid=days.map((d,i)=>{
   const list=diary(d),closed=!intervals(state,d,f?.key).length;
   const items=list.slice(0,2).map(x=>`<span class="snippet ${x.occupies===false?'held':'busy'}" title="${esc(x.origin)}">${x.all?'Todo el día':time(x.start)}<span class="source"> ${esc(x.origin)}</span></span>`).join('');
   const dots=list.slice(0,3).map(x=>x.occupies===false?'<i class="note"></i>':'<i></i>').join('');
   // Los horarios visibles forman parte del nombre del botón. La fecha completa
   // y el estado del día se anuncian en la descripción si hay compromisos.
   const summary=longDay(d)+(M.holiday(d)?' · '+M.holiday(d):'')+' · '+list.length+(list.length===1?' evento':' eventos')+(closed?' · cerrado':'');
   const hint=list.length?'<span hidden id="calendar-info-'+d+'">'+esc(summary)+'</span>':'';
   const accessible=list.length?'aria-describedby="calendar-info-'+d+'"':'aria-label="'+esc(summary)+'"';
   return button('day',`<span class="num">${i+1}</span><div class="snips">${items}${list.length>2?`<small>+${list.length-2} más</small>`:''}</div><div class="dots">${dots}</div>${hint}`,'cell'+(closed?' closed':''),`data-key="${d}" ${d===today?'aria-current="date"':''} aria-pressed="${d===day}" ${accessible}`);
 }).join('');
 const free=slots(state,day,f);
 const open=state.loaded===ym&&state.live&&f;
 const status=!state.live?'Disponibilidad en pausa':!ranges.length?'Sin atención · '+hoursTitle(f?.key):ranges.map(r=>r.map(time).join(' a ')+' h').join(' · ');
 const bookings=open?`<div class="slotlist"><h3>Horarios disponibles</h3>
 <div class="seg format-tabs">${formats.map(x=>button('checkFormat',x.title,'',`data-key="${x.key}" aria-pressed="${client===x}"`)).join('')}</div>
 ${slotDurations(general,client)}
 ${free.length?`<div class="timeslots">${free.map(t=>`<span title="${time(t)} a ${time(t+f.duration)}">${time(t)}</span>`).join('')}</div>`:f.key==='office'&&!M.officeScheduled(state)?button('officeHours','Configurar horarios presenciales','soft wide spaced'):'<p class="info">Sin horarios libres para este día.</p>'}</div>`:'';
 return `<div class="desk-grid"><div class="card month"><div class="agenda-nav">${button('today','Hoy','soft')}${monthNav(ym,'agenda')}</div>
 <div class="big-grid">${M.names.map(n=>`<b>${n.slice(0,3)}</b>`).join('')}${'<div class="cell"></div>'.repeat(week(days[0]))}${grid}${'<div class="cell"></div>'.repeat(6-week(days.at(-1)))}</div>
 <div class="legend"><span><i class="busy"></i>Compromisos</span><span><i class="none"></i>Sin atención</span></div></div>
 <aside class="card day"><header><h2>${longDay(day)}</h2>${tool('custom','edit','Editar horarios del día · '+hoursTitle(f?.key),`data-kind="${f?.key==='office'?'office':'call'}"`)}</header>
 ${M.holiday(day)?'<p class="holiday-note">'+icon('calendar',16)+esc(M.holiday(day))+'</p>':''}
 <p class="info">${status}</p>${statusText()}${bookings}
 ${entries.length?`<div class="day-list"><h3>Compromisos</h3>${entries.map(eventRow).join('')}</div>`:''}
 ${button('calendar',icon('calendar',16)+'Ver en Calendario','soft wide spaced')}
 </aside></div>`;
}
function eventRow(x){
 const when=`<span class="event-time">${x.all?'Todo<small>el día</small>':time(x.start)+`<small>${time(x.end)}</small>`}</span>`;
 const margin=x.occupies!==false&&x.face&&state.buffer?`<small>Bloqueado de ${time(Math.max(0,x.start-state.buffer))} a ${time(Math.min(1440,x.end+state.buffer))} h</small>`:'';
 const content=when+`<div><b>${esc(x.title)}</b><small>${esc(x.origin)}${x.face?' · Presencial':''}</small>${margin}</div>`+icon(x.face?'building':'calendar',18);
 return x.all?`<div class="event busy">${content}</div>`:button('event',content,'event busy',`data-key="${state.busy.indexOf(x)}"`);
}
function attendance(i){
 const x=state.busy[i];
 if(!x)return;
 if(x.reservation)return openBooking(x.reservation.id);
 modal('Compromiso',`<h3 class="person">${esc(x.title)}</h3><p class="info">${esc(x.origin)} · ${time(x.start)} a ${time(x.end)} h</p>
 <p class="info">El margen para traslados se aplica solo en la turnera. El evento original se conserva.</p>
 ${button('face',x.face?'Quitar margen presencial':'Marcar como presencial','primary wide',`data-key="${esc(x.id)}" data-face="${!x.face}"`)}`);
}
const publicURL='https://turnos.cardenasyasociados.com.ar/';
let connection=null,linking=false,syncQueued=false,publication='',verified=null,retryTimer,attempt=0;
const instantAR=ms=>new Date(ms).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short',hourCycle:'h23'});
const healthy=()=>!!connection?.ready&&!connection.error&&!connection.monitor?.issues?.length&&!publication;
const statusLabel=()=>publication==='failed'?'Sin publicar':publication?'Publicando…':!connection?'Conexiones':connection.error||connection.monitor?.issues?.length?'Revisar conexión':connection.ready?'Reservas activas':!connection.live?'Reservas en pausa':'Conectar servicios';
function publicationInfo(){
 if(publication==='sending')return '<span>Guardado en el gestor. Publicando los cambios…</span>';
 if(publication==='failed')return '<span>Publicación pendiente. La página de clientes puede seguir mostrando la configuración anterior.</span>'+button('publish','Reintentar','text');
 return '';
}
function connectionLabel(){
 const requests=app.querySelector('[data-act="clientRequests"]');
 if(requests)requests.textContent=requestsLabel();
 const b=$('[data-act="connections"]');
 if(b){b.textContent=statusLabel();b.classList.toggle('active',healthy())}
 const notice=$('#publication');
 if(notice){notice.hidden=!publication;notice.innerHTML=publicationInfo()}
}
function retryPublication(){
 if(abort.signal.aborted||publication!=='failed'||saving||linking||document.hidden)return;
 // El servicio toma los datos actuales del libro. Un reintento nunca reenvía una copia vieja.
 if(JSON.stringify(M.preferences(M.restore(services.load())))!==committed)return;
 connect();
}
async function connect(action='sync',body={}){
 if(abort.signal.aborted)return;
 if(linking){if(action==='sync')syncQueued=true;else toast('Espere a que termine la sincronización.');return}
 linking=true;
 const publishes=action==='sync'||action==='link',snapshot=committed;
 if(publishes){
   clearTimeout(retryTimer);
   if(publication){publication='sending';connectionLabel()}
 }
 const btn=$('#apply-connection');
 if(btn){btn.disabled=true;btn.textContent='Conectando…'}
 try{
   const result=await services.online(action,body);
   if(abort.signal.aborted)return;
   if(publishes){
     if(snapshot!==committed){syncQueued=true;return}
     if(result.published!==true||!Number.isInteger(result.version))throw Error('El servidor no confirmó la publicación.');
     verified={at:Date.now(),version:result.version};attempt=0;
     if(publication&&!host.hidden)toast('Configuración publicada.');
     publication='';
   }
   connection=result;connectionLabel();
   if(action==='sync'&&sheet.open&&$('[data-act="checkServices"]')&&!$('[data-key="texts"]:disabled'))connections();
   if(action==='link'||action==='mercadopago'){
     services.refreshNotices?.();
     if(sheet.open&&$('#connect-error'))connections();
     toast(action==='link'?'Google Calendar y Meet conectados.':'Cuenta de Mercado Pago conectada.');
     refreshMonth(true);
   }
 }catch(e){
   if(abort.signal.aborted)return;
   if(publishes){
     publication='failed';
     const delays=[5000,15000,60000,180000];
     if(attempt<delays.length)retryTimer=setTimeout(retryPublication,delays[attempt++]);
   }
   connection={...connection,error:true};connectionLabel();
   if(btn){btn.disabled=false;btn.textContent='Reintentar'}
   if(sheet.open&&$('[data-act="checkServices"]')&&!$('[data-key="texts"]:disabled'))connections();
   const error=$('#connect-error');
   if(error)error.textContent=e.message;
   else if(!host.hidden)toast('No se pudo actualizar la página pública. Revise las conexiones.');
 }finally{
   linking=false;
   if(syncQueued){syncQueued=false;connect()}
 }
}
function mailStatus(){
 const info=connection?.monitor?.mail;
 let active=info?.reminders??connection?.reminders;
 if(connection?.error||info?.failed)active=false;
 const state=active?'Envío activo · Confirmación y recordatorios de 24 h y 1 h.':info?.failed?'Google no confirmó los envíos. Los correos pendientes se reintentarán dentro de su plazo.':'No se ha podido verificar el envío de recordatorios.';
 const summary=`<p class="${info?.failed?'error':'info'}">${state}</p>`;
 if(!info)return summary;
 return summary+`<p class="info">Turnera · ${esc(info.sent)} envíos confirmados en las últimas 24 h. Hasta ${esc(info.planned)} avisos pendientes o previstos en las próximas 24 h.</p>`+
   (Number.isInteger(info.remaining)?`<p class="info">Google informó ${info.remaining} destinatarios disponibles a las ${esc(instantAR(info.sampled))} h. La cuota se comparte con otros scripts de la cuenta.</p>`:
   '<p class="info">Saldo de Google sin actualizar. Otros scripts de la cuenta también consumen cuota.</p>')+
   (info.low?'<p class="error" role="alert">Queda poco margen para correos automáticos. Revise los envíos pendientes y evite reenvíos innecesarios.</p>':'');
}
function connectionSummary(){
 if(publication==='failed')return 'No se pudo confirmar la publicación de la configuración.';
 if(publication)return 'Comprobando la publicación…';
 if(connection?.error)return 'No se pudo completar la última sincronización.';
 if(connection?.monitor?.issues?.length)return 'Revise las alertas de los servicios.';
 if(connection?.ready)return 'Los clientes pueden reservar y pagar en línea.';
 if(connection?.live===false)return 'Las reservas nuevas están pausadas.';
 return 'La reserva se habilita al conectar ambas agendas y la cuenta de cobro y ofrecer horarios.';
}
let readingStatus=false;
async function refreshConnections(){
 const spot=$('#mail-status');
 if(!spot||readingStatus||linking||!sheet.open||document.hidden||abort.signal.aborted)return;
 readingStatus=true;
 const prior=connection;
 try{
   const health=await services.online('status',{});
   if(!spot.isConnected||!sheet.open||connection!==prior||abort.signal.aborted||!health.monitor)return;
   if(prior?.monitor?.cancellation)health.monitor.cancellation=prior.monitor.cancellation;
   connection=health;connectionLabel();
   $('#connection-summary').textContent=connectionSummary();
   spot.innerHTML=mailStatus();
   const control=$('#control-status');
   if(control)control.innerHTML=controlStatus(health.monitor);
 }catch{
   if(spot.isConnected&&sheet.open&&connection===prior&&!abort.signal.aborted){
     $('#connection-summary').textContent='No se pudo consultar el estado actual de los servicios.';
     spot.innerHTML='<p class="error">No se pudo actualizar el estado del correo.</p>';
     $('#control-status').innerHTML='<p class="info">Verificación pendiente</p>';
   }
 }
 finally{readingStatus=false}
}
function showConnections(){connections();refreshConnections()}
function controlStatus(watch){
 return `<p class="info">${watch?.ok?'Controles al día':watch?.issues?.length?'Hay problemas que requieren atención':'Verificación pendiente'}${watch?.last?' · '+esc(instantAR(watch.last))+' h':''}</p>
 ${(watch?.issues||[]).map(issue=>'<p class="error">'+esc(issue)+'</p>').join('')}`;
}
function connections(){
 const g=connection?.google,mp=connection?.mp,watch=connection?.monitor;
 modal('Conexiones',`<p class="info" id="connection-summary">${connectionSummary()}</p>
 ${verified?'<p class="info">Última publicación verificada · Versión '+verified.version+' · '+esc(instantAR(verified.at))+' h</p>':''}
 <section class="service"><h3>Google Calendar y Meet</h3>
 <p class="info">${g?'Agendas personal y del estudio conectadas.':'Se consultarán los horarios ocupados de las dos agendas. El estudio enviará la invitación al aprobarse el pago, con Meet si es videollamada.'}</p>
 ${watch?.cancellation?'<p class="'+(watch.cancellation==='offline'?'error':'info')+'" role="status">'+
   (watch.cancellation==='owner'?'Permiso para cancelar verificado en ambas agendas.':watch.cancellation==='restricted'?'Solo la cuenta titular del estudio puede cancelar turnos.':'No se pudo comprobar el permiso para cancelar en ambas agendas.')+'</p>':''}
 ${button('googleLink',g?'Volver a conectar':'Conectar Google','soft wide spaced','id="apply-connection"')}</section>
 <section class="service"><h3>Mercado Pago</h3><p class="info">${mp?'Cuenta de cobro conectada.':'Conecte Checkout Pro para recibir pagos.'}</p>
 ${button('mpSettings',mp?'Actualizar credenciales':'Conectar Mercado Pago','soft wide spaced')}</section>
 <section class="service"><h3>Correos automáticos</h3>
 <div id="mail-status" aria-live="polite">${mailStatus()}</div>
 ${actButton('texts','Ver textos de los correos')}</section>
 <section class="service"><h3>Control automático</h3>
 <div id="control-status">${controlStatus(watch)}</div>
 <p class="info">Se revisan las reservas, los próximos turnos y los cobros pendientes. El estudio recibe un correo si se detecta un problema.</p>
 ${button('checkServices','Consultar estado','soft wide spaced')}</section>
 <section class="service"><a href="${publicURL}terminos" target="_blank" rel="noopener noreferrer">Ver términos y condiciones</a></section>
 <p id="connect-error" class="error" role="alert"></p>${button('refresh','Actualizar estado','text wide')}`);
}
function mpSettings(){
 modal('Mercado Pago',`<p class="info">Ingrese la credencial de producción de Checkout Pro. Se guarda cifrada en el servidor del estudio.</p>
 <p class="info"><a href="https://www.mercadopago.com.ar/developers/panel/app" target="_blank" rel="noopener noreferrer">Abrir integraciones de Mercado Pago</a></p>
 ${textinput('mpAccess','Access Token','type="password" autocomplete="new-password" spellcheck="false" maxlength="260"')}
 ${textinput('mpHook','Firma secreta de Webhooks, si la configuró','type="password" autocomplete="new-password" spellcheck="false" maxlength="260"')}
 <p class="info">URL de notificaciones</p><code class="callback">${publicURL}api/mp</code>
 <p id="connect-error" class="error" role="alert"></p>
 ${button('mpConnect','Validar y conectar','primary wide spaced','id="apply-connection"')}`);
}
let linkTimer,linkRequest=0;
async function copyLink(btn){
 const request=++linkRequest;
 clearTimeout(linkTimer);
 btn.innerHTML=icon('link');
 try{await navigator.clipboard.writeText(publicURL)}
 catch{
   if(request!==linkRequest||!btn.isConnected)return;
   modal('Enlace para clientes',textinput('public-url','Página de turnos',`readonly value="${publicURL}"`));
   $('#public-url').select();return;
 }
 if(request!==linkRequest||!btn.isConnected)return;
 btn.innerHTML=icon('copyDone');
 linkTimer=setTimeout(()=>{btn.innerHTML=icon('link')},1500);
 toast('Enlace copiado.');
}
let activeTurn=null,changing=null,dialogSeq=0;
const working=new Set();
let searchTimer,searchSeq=0,lastQuery='';
function searchBookings(previous=''){
 activeTurn=null;dialogSeq++;clearTimeout(searchTimer);searchSeq++;
 modal('Buscar turnos','<label class="search">'+icon('search',18)+
   '<input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" id="booking-q" aria-label="Buscar turnos" aria-describedby="booking-help" placeholder="Buscar en todos los meses" maxlength="128" value="'+esc(previous)+'"></label>'+
   '<p id="booking-help" class="info">Nombre, teléfono, correo, referencia del turno o del pago. Escriba al menos 3 caracteres.</p>'+
   '<div id="booking-results" role="status" aria-live="polite"></div>','booking-search');
 if(previous)lookupBookings(true);
 if(!matchMedia('(pointer:coarse)').matches)$('#booking-q').focus({preventScroll:true});
}
function lookupBookings(immediate=false){
 const query=$('#booking-q').value.trim(),out=$('#booking-results');
 const seq=++searchSeq;
 clearTimeout(searchTimer);
 out.replaceChildren();
 if(query.length<3)return;
 out.innerHTML='<p class="info">Buscando…</p>';
 const current=()=>seq===searchSeq&&sheet.open&&out.isConnected&&!abort.signal.aborted;
 const run=async()=>{
   if(!current())return;
   try{
     const {rows,more}=await serviceTask('search',{query});
     if(!current())return;
     out.innerHTML=rows.length?rows.map(b=>button('searchResult',
       '<span><b>'+esc(b.customer?.name||b.format)+'</b><small>'+esc(asDMY(b.day))+' · '+time(b.start)+' h'+(b.customer?.name?' · '+esc(b.format):'')+'</small>'+
       '<small>'+esc(bookingStatus(b))+' · '+esc(b.id.slice(0,8).toUpperCase())+'</small></span>'+icon('next',16),'topic found','data-key="'+esc(b.id)+'"')).join('')+
       (more?'<p class="info">Hay más coincidencias. Precise la búsqueda.</p>':''):'<p class="info">No se encontraron turnos.</p>';
   }catch(e){
     if(current())out.innerHTML='<p class="error">'+esc(e.message||'No se pudo buscar.')+'</p>'+button('retrySearch','Reintentar','soft wide');
   }
 };
 if(immediate)run();else searchTimer=setTimeout(run,400);
}
const serviceTask=(action,opts={})=>services.online('action',{action,...opts});
const actButton=(key,label,cls='soft')=>button('job',label,cls+' wide spaced','data-key="'+key+'"');
async function openBooking(id){
 const seq=++dialogSeq;
 activeTurn=null;changing=null;
 modal('Turno '+esc(id.slice(0,8).toUpperCase()),'<p class="info">Consultando el turno…</p>');
 try{
   const b=await serviceTask('detail',{id});
   if(seq!==dialogSeq||!sheet.open||host.hidden||abort.signal.aborted)return;
   activeTurn=b;bookingDetail(b);
 }catch(e){if(sheet.open&&seq===dialogSeq)modal('Turno','<p class="error">'+esc(e.message)+'</p>')}
}
function creditPanel(b){
 const c=b.credit;
 if(!c&&!b.canAssign)return '';
 const label={available:'Disponible',held:'En una reserva',blocked:'En revisión',used:'Utilizado'};
 if(!c)return '<section class="service"><h3>Código manual</h3><p class="info">Esta consulta no usó un enlace de referido. Si necesitás otorgar un descuento especial, podés generar un código de un solo uso.</p>'+
   actButton('creditForm','Asignar descuento')+'</section>';
 const available=c.state==='available';
 return '<section class="service credit"><h3>Descuento por referido</h3>'+row(label[c.state]||'Revisar',pct(c.bps))+
   '<p class="info">'+esc(c.email)+(c.clientOnly?' · Solo cliente verificado':'')+'</p>'+
   (available?textinput('credit-code','Código de un solo uso','readonly value="'+esc(c.code.match(/.{1,5}/g).join('-'))+'"')+
    actButton('copyCredit','Copiar código')+'<p class="info">Compartilo solo con la persona indicada. No se envió ningún correo.</p>':'')+
   (available||c.state==='blocked'?actButton('confirmRevoke','Anular código','text'):'')+'</section>';
}
function cancellationPanel(b){
 const c=b.cancellation;
 if(!c)return '';
 let text='';
 if(c.completed)text='<h3>Cancelado por el estudio</h3><p class="info">'+esc(instantAR(c.completed))+
    ' h · Horario liberado en ambas agendas.</p><p class="info">'+(c.notified?'Aviso de cancelación enviado.':'Aviso al consultante pendiente. Se reintentará automáticamente durante las primeras 24 horas.')+'</p>'+
    (!c.notified&&c.allowed?actButton('retryCancellationMail','Reintentar solo el aviso'):'');
 else if(c.pending)text='<h3>Cancelación en curso</h3><p class="info">Los recordatorios se suspendieron. El horario no se volverá a ofrecer hasta comprobar las dos agendas.</p>'+
   row('Agenda personal',c.personal?'Verificada':'Pendiente')+row('Agenda del estudio',c.studio?'Verificada':'Pendiente')+
   (c.allowed?actButton('reviewCancellation','Retomar cancelación'):'');
 else if(c.allowed)text=actButton('reviewCancellation','Cancelar turno y liberar horario','soft danger');
 return text?'<section class="service cancellation">'+text+'</section>':'';
}
function reviewCancellation(b,extra){
 const c=b.cancellation;
 if(!c?.allowed||c.completed)return;
 const card='<div class="small-card"><b>'+esc(b.customer.name)+'</b><p class="info">'+esc(b.format)+' · '+asDMY(b.day)+' · '+time(b.start)+' a '+time(b.end)+' h</p>'+
  row('Referencia',esc(b.id.slice(0,8).toUpperCase()))+row('Importe original',b.free?'Sin cargo':money(b.cents))+'</div>';
 const back=actButton('detail',c.pending?'Volver al turno':'Conservar el turno','text');
 if(extra&&c.extra){
   modal('Confirmar sin devolución',card+
     '<div class="cancel-warning"><b>No hay una devolución total registrada.</b><p>Esta acción cancela la consulta. Si corresponde devolver dinero, deberás gestionarlo por separado en Mercado Pago.</p></div>'+
     '<label class="benefit-check"><input id="cancel-ack" type="checkbox">Entiendo que cancelar el turno no devuelve el dinero.</label>'+
     actButton('cancelOffice','Confirmar cancelación sin devolver dinero','primary destructive')+back);
   $('[data-key="cancelOffice"]').disabled=true;
   return;
 }
 modal(c.pending?'Retomar cancelación':'Cancelar turno',card+
  '<p class="info">Se quitará la consulta de las dos agendas, se detendrán los recordatorios y se enviará un aviso a '+esc(b.customer.email)+'. Se conservará el historial.</p>'+
  (c.payment==='refunded'?'<p class="info">Mercado Pago ya informó la devolución total.</p>':c.extra?'<p class="info">El cobro se conserva. Antes de cancelar vas a poder revisarlo.</p>':'')+
  actButton(c.extra?'confirmPaidCancellation':'cancelOffice',c.extra?'Continuar y revisar el cobro':'Confirmar cancelación y liberar horario',c.extra?'primary':'primary destructive')+back);
}
function bookingDetail(b){
 const p=b.customer,l=b.ledger;
 const drift=alerts.find(a=>a.booking===b.id&&a.calendarDrift);
 const overlap=alerts.find(a=>a.booking===b.id&&a.liveOverlap);
 const blocked=b.blocked||b.state==='blocked',calendarIssue=b.moving||drift||b.issues?.includes('Revisar turno en Google Calendar');
 const pendingCalendar=overlap||b.issues?.some(x=>x.startsWith('Superposición con ')||x==='No se pudieron comprobar las dos agendas'||x==='Avisos internos de Google Calendar pendientes'||x==='Prórroga pendiente en Google Calendar');
 const actions=[];
 if(!blocked&&(b.state==='paid'||b.moving||b.state==='creating'))actions.push(actButton('retry',b.moving?'Reintentar cambio':'Reintentar invitación','primary'));
 else if(!blocked&&b.state==='confirmed'&&(calendarIssue||pendingCalendar))actions.push(actButton('retry','Verificar en Google Calendar','primary'));
 else if(!blocked&&b.state==='confirmed'&&b.issues?.some(x=>x.includes('calendario personal')))actions.push(actButton('retry','Sincronizar agenda personal','primary'));
 if(!blocked&&b.canMove)actions.push(actButton('select',b.clientCutoffPassed?'Reprogramar por excepción':'Elegir otro horario sin cargo',b.state==='review'?'primary':'soft'));
 if(p&&!blocked&&!b.moving&&(b.state==='review'||b.state==='confirmed'&&!b.past))actions.push(actButton('confirmMail',b.state==='review'?'Enviar opciones al cliente':'Reenviar los datos del turno'));
 if(b.pid&&(!l||blocked||b.issues?.length))actions.push(actButton('recheck','Verificar cobro en Mercado Pago'));
 if(p&&!blocked&&(b.state==='review'||b.state==='confirmed'&&!b.past)&&!b.moving&&b.deadline&&b.deadline<state.until)actions.push(actButton('longer','Ampliar plazo de cambio','text'));
 if(l&&b.issues?.includes('Diferencia en el neto acreditado'))actions.push(actButton('ackNet','Marcar diferencia revisada','soft'));
 if(b.issues?.includes('Cambio rechazado por superposición'))actions.push(actButton('ackMove','Marcar cambio rechazado como revisado','soft'));
 const delta=l&&Number.isSafeInteger(b.expectedNet)?l.net-b.expectedNet:0;
 const issue=[...new Set([b.issue,drift?.reason,overlap?.reason,...(b.issues||[])].filter(Boolean))].map(a=>'<p class="error">'+esc(a)+'</p>').join('');
 modal('Turno '+esc(b.id.slice(0,8).toUpperCase()),'<h3 class="person">'+esc(p?.name||bookingStatus(b))+'</h3>'+
 '<p class="info">'+(p?esc(bookingStatus(b))+' · ':'')+(b.brief?'Llamada breve':esc(b.format))+' · '+asDMY(b.day)+' · '+time(b.start)+' a '+time(b.end)+' h'+(b.client?' · Cliente verificado':'')+'</p>'+issue+
 (p?'<div class="small-card">'+row('WhatsApp',esc(p.phone))+row('Correo',esc(p.email))+row('Residencia',esc(p.region==='CABA'?'Capital Federal':p.town+' · PBA'))+row('Tema',esc(p.area))+'</div><p class="story">'+esc(p.summary)+'</p>':'')+
 (b.meet&&!blocked&&!calendarIssue?'<a class="join-video" href="'+esc(b.meet)+'" rel="noreferrer noopener" target="_blank">Abrir Google Meet</a>':'')+
 '<section class="service">'+(b.discount?row(b.baseNet?'Honorario original':'Precio original',money(b.baseNet||b.cents+b.discount))+row((b.byReferral&&!b.betterClientRate?'Referido':'Tarifa de cliente')+(b.discountBps?' · '+pct(b.discountBps):''),'−'+money(b.netDiscount||b.discount)):'')+row('Importe del turno',b.free?'Sin cargo':money(b.cents))+
 (!b.free&&Number.isSafeInteger(b.expectedNet)?row('Neto esperado',money(b.expectedNet)):'')+
 (l?row('Descuentos de Mercado Pago',money(l.gross-l.net))+row('Neto acreditado',money(l.net))+
   (delta?row('Diferencia con el neto esperado',(delta>0?'+':'−')+money(Math.abs(delta))):'')+
   (l.reversed?row('Reversión en Caja','−'+money(l.reversed))+row('Saldo en Caja',money(l.net-l.reversed)):''):'')+
 (b.pid?'<small class="ref-pay">Mercado Pago · '+esc(l?.payment||b.pid)+'</small>':'')+
 (b.deadline?row('Fecha original',asDMY(b.original))+(!b.cancellation?.completed&&!b.cancellation?.pending?row('Última fecha disponible',asDMY(b.deadline)):''):'')+'</section>'+
 (b.state==='confirmed'&&b.canMove&&b.moveNotice!=null?'<p class="info">'+(b.clientCutoffPassed?'Ya venció el plazo de cambio en línea. Podés reprogramar por excepción desde el estudio.':b.moveNotice?(b.graceApplied?'Con la hora de gracia, el consultante':'El consultante')+' puede reprogramar hasta el '+esc(instantAR(b.changeUntil))+' h.':'El consultante puede reprogramar hasta antes del inicio del turno.')+'</p>':'')+
 (b.terms?'<section class="service"><a href="'+publicURL+'terminos/'+encodeURIComponent(b.terms.version)+'" target="_blank" rel="noopener noreferrer">Términos aceptados</a><p class="info">'+esc(instantAR(b.terms.accepted))+' h · Argentina</p></section>':'')+
 creditPanel(b)+actions.join('')+cancellationPanel(b)+(lastQuery?button('backSearch','Volver a los resultados','soft wide spaced'):'')+button('close','Cerrar','text wide spaced'));
}
function leadSheet(){
 const hours=[0,1,6,12,24,48,72,96],n=state.notice;
 const label=h=>h===0?'Sin anticipación':h===1?'1 hora':h+' horas';
 modal('Reservas y reprogramaciones','<p class="info">El mismo plazo rige para reservar y confirmar un cambio. Los turnos anteriores conservan su plazo para reprogramar.</p><label class="field"><span>Anticipación mínima</span><select id="lead">'+
 hours.map(h=>'<option value="'+h+'"'+selected(h===n)+'>'+label(h)+'</option>').join('')+
 '<option value="-1"'+selected(!hours.includes(n))+'>Personalizada</option></select></label>'+
 '<label class="field" id="lead-extra"'+(hours.includes(n)?' hidden':'')+'><span>Anticipación en horas</span><input type="number" inputmode="numeric" min="0" max="8760" id="lead-value" value="'+n+'"></label>'+
 '<p class="info" id="lead-preview" role="status"></p>'+button('saveLead','Guardar','primary wide spaced'));
 function explain(){
   const raw=$('#lead').value==='-1'?$('#lead-value').value:$('#lead').value;
   const h=Number(raw);
   $('#lead-extra').hidden=$('#lead').value!=='-1';
   const preview=$('#lead-preview');
   if(raw===''||!Number.isInteger(h)||h<0||h>8760){preview.textContent='Ingrese horas enteras entre 0 y 8.760.';return}
   const limit=4*24+15-h; // Horas desde el lunes hasta el viernes a las 15, menos el plazo.
   const example=h>0&&h<=96?'Para un turno del viernes a las 15:00, el límite para reservar o reprogramar es el '+
     M.names[Math.floor(limit/24)].toLowerCase()+' a las '+time((limit%24)*60)+'.':
     h?'Se requiere una anticipación de '+label(h)+' para elegir un horario o cambiar el turno vigente.':
     'Se puede reservar o confirmar un cambio hasta antes del inicio del turno.';
   preview.textContent=example+(h?' Si al confirmar la reserva inicial queda menos de una hora, el cliente tiene una hora desde esa confirmación para cambiarla, siempre antes del turno.':'')+' Al publicar se actualizan las preguntas frecuentes y las condiciones.';
 }
 $('#lead').oninput=$('#lead').onchange=explain;$('#lead-value').oninput=explain;explain();
}
async function opMonth(ym){
 const b=activeTurn,seq=++dialogSeq;
 const {id,revision}=b;
 modal('Reprogramar','<p class="info">Buscando horarios disponibles…</p>');
 let grid;
 try{grid=await serviceTask('times',{id,revision,month:ym})}
 catch(e){if(seq===dialogSeq&&sheet.open)throw e;return}
 if(seq!==dialogSeq||!sheet.open)return;
 changing={...grid,ym,day:Object.keys(grid.slots).find(d=>grid.slots[d].length),start:null};
 opCalendar();
}
function opCalendar(control){
 const g=changing,b=activeTurn;
 const scroll=sheet.scrollTop;
 const panel=monthNav(g.ym,'change',g.from,g.until)+'<div class="cal-grid">'+M.names.map(n=>'<b>'+n.slice(0,2)+'</b>').join('')+
 '<span></span>'.repeat(week(g.ym+'-01'))+monthDays(g.ym).map(d=>button('opDay',String(Number(d.slice(-2))),'calday','data-key="'+d+'" aria-label="'+longDay(d)+'" aria-pressed="'+(g.day===d)+'"'+disabled(!g.slots[d]?.length))).join('')+'</div>';
 const options=g.day?'<div class="times"><h3>'+longDay(g.day)+'</h3><div class="timeslots">'+g.slots[g.day].map(t=>button('opTime',time(t),'slot','data-key="'+t+'" aria-pressed="'+(g.start===t)+'"')).join('')+'</div></div>':'<p class="info">No hay horarios libres este mes.</p>';
 modal('Reprogramar','<p>'+esc(b.customer.name)+' · '+esc(b.format)+'</p><p class="info">Sin cargo · Hasta el '+asDMY(g.deadline)+(g.notice?' · Anticipación de '+g.notice+' h':'')+'</p>'+panel+options+
 (g.start!==null?'<p class="info">Se actualizará la invitación del cliente para el '+asDMY(g.day)+' de '+time(g.start)+' a '+time(g.start+b.end-b.start)+' h.</p>'+actButton('move','Confirmar y actualizar invitación','primary'):'')+actButton('detail','Volver al turno','text'));
 if(control){
   sheet.scrollTop=scroll;
   const selected=sheet.querySelector('[data-act="'+control+'"][aria-pressed=true]');
   selected?.focus({preventScroll:true});
   if(control==='opTime')sheet.querySelector('[data-key=move]')?.scrollIntoView({block:'nearest'});
 }
}
async function showTexts(btn){
 const current=()=>btn.isConnected&&sheet.open&&!abort.signal.aborted;
 btn.disabled=true;btn.textContent='Consultando correos…';
 try{
   const {texts,calendarReminders}=await serviceTask('texts');
   if(current())modal('Correos al cliente','<p class="info">Además de la invitación automática de Google Calendar, el estudio envía la confirmación y dos recordatorios, 24 horas y 1 hora antes, si la reserva se hizo con suficiente anticipación. Los códigos y los avisos por falta de disponibilidad se envían solo cuando corresponde.</p>'+(calendarReminders?'<p class="info">Sus avisos de Calendar · 1 día, 1 hora y 10 minutos antes en ambas cuentas. El cliente controla sus propios avisos.</p>':'')+texts.map(m=>'<section class="service"><h3>'+esc(m.subject)+'</h3><p class="story">'+esc(m.body)+'</p></section>').join(''));
 }catch(e){
   if(!current())return;
   btn.disabled=false;btn.textContent='Volver a consultar los correos';
   toast(e.message||'No se pudieron consultar los correos.');
 }
}
async function operation(k){
 const b=activeTurn;
 if(!b)return;
 if(working.has(b.id))return toast('El turno todavía se está actualizando.');
 working.add(b.id);
 const current=()=>sheet.open&&activeTurn===b&&!abort.signal.aborted&&!host.hidden;
 try{
  if(k==='detail')return await openBooking(b.id);
  if(k==='reviewCancellation'||k==='confirmPaidCancellation')return reviewCancellation(b,k==='confirmPaidCancellation');
  if(k==='creditForm'){
    modal('Asignar descuento','<p class="info">Elegí el beneficio para una sola asesoría. Se vincula al correo que ingreses y no se suma a la tarifa de cliente.</p>'+
      textinput('credit-email','Correo de quien recomendó','type="email" required autocapitalize="off" autocomplete="off" maxlength="128"')+
      textinput('credit-bps','Descuento para esta persona (%)','inputmode="decimal" required autocomplete="off" maxlength="6" placeholder="De 0,01 a 100" value="'+(state.referralBps?String(state.referralBps/100).replace('.',','):'')+'"')+
      button('fullCredit','100 % · Sin cargo','soft wide spaced')+
      '<label class="benefit-check"><input type="checkbox" id="credit-client">Solo para cliente verificado</label>'+
      '<p class="info">Debe usar otro correo y otro teléfono. Si se verifica como cliente, podrá elegir el beneficio sin ingresar el código.</p>'+
      actButton('assignCredit','Generar código','primary')+actButton('detail','Volver al turno','text'));return;
  }
  if(k==='copyCredit'){
    const field=$('#credit-code');
    try{await navigator.clipboard.writeText(field.value);if(current())toast('Código copiado.')}
    catch{if(current()){field.select();toast('Seleccioná y copiá el código.')}}return;
  }
  if(k==='confirmRevoke'){
    modal('Anular código','<p class="info">El código de '+esc(b.credit.email)+' dejará de funcionar. Podrás asignar otro para este pago.</p>'+
      actButton('revokeCredit','Anular código','primary')+actButton('detail','Volver al turno','text'));return;
  }
  if(k==='select')return await opMonth([M.now().slice(0,7),b.day.slice(0,7)].sort().pop());
  if(k==='opNext'||k==='opPrev')return await opMonth(shift(changing.ym,k==='opNext'?1:-1));
  if(k==='confirmMail'){
    modal('Enviar correo','<p>Se enviará '+(b.state==='review'?'un enlace para elegir otro horario':'el horario y los datos de acceso')+' a '+esc(b.customer.email)+'.</p>'+actButton('notice','Enviar correo','primary')+actButton('detail','Volver al turno','text'));return;
  }
  if(k==='longer'){
    const min=[M.plus(b.deadline,1),M.now().slice(0,10)].sort().pop();
    const proposed=[state.until,[min,M.plus(b.deadline,7)].sort().pop()].sort()[0];
    modal('Ampliar plazo','<p class="info">'+(b.state==='confirmed'&&b.clientCutoffPassed?'El plazo de cambio en línea ya venció. Ampliar la fecha límite no lo reabre ni envía un aviso al consultante.':'El consultante recibirá el nuevo vencimiento por correo.')+'</p>'+textinput('newDeadline','Nueva fecha límite','type="date" required min="'+min+'" max="'+state.until+'" value="'+proposed+'"')+actButton('extend','Guardar plazo','primary')+actButton('detail','Volver al turno','text'));return;
  }
  const args={id:b.id,revision:b.revision};
  if(k==='cancelOffice'||k==='retryCancellationMail'){
    const c=b.cancellation;
    if(!c?.allowed)return;
    Object.assign(args,{day:b.day,start:b.start});
    if(k==='cancelOffice'){
      if(c.extra&&!$('#cancel-ack')?.checked)return toast('Confirmá primero que el pago se gestiona por separado.');
      Object.assign(args,{confirmCancel:true,paymentState:c.payment,acceptNoRefund:!!$('#cancel-ack')?.checked});
    }
  }
  if(k==='assignCredit'){
    const input=$('#credit-email');
    const field=$('#credit-bps'),v=field.value.trim();
    args.email=input.value.trim();args.bps=parseValue(v);args.custom=true;args.clientOnly=$('#credit-client').checked;
    if(!/^\d{1,3}([.,]\d{1,2})?$/.test(v)||!M.validReferral(args.bps)||!args.bps){
      field.focus();return toast('Ingresá un porcentaje entre 0,01 y 100.');
    }
    if(!input.checkValidity()||!/^\S+@\S+\.\S+$/.test(args.email)||args.email.toLowerCase()===b.customer.email.trim().toLowerCase()){
      input.focus();return toast('Ingresá el correo de otra persona.');
    }
  }
  if(k==='revokeCredit')args.issued=b.credit.issued;
  if(k==='move')Object.assign(args,{day:changing.day,start:changing.start});
  if(k==='extend'){
    const input=$('#newDeadline');
    if(!input.checkValidity()){input.focus();return toast('Elija una fecha posterior dentro del calendario disponible.')}
    args.date=input.value;
  }
  if(k==='ackNet')args.net=b.ledger.net;
  sheet.querySelectorAll('button:not([data-act=close])').forEach(e=>e.disabled=true);
  toast(k==='cancelOffice'?'Comprobando las dos agendas…':'Procesando…');
  const r=await serviceTask(k,args)||{};
  if(abort.signal.aborted)return;
  const blocked=r.blocked||r.turn?.blocked;
  const pending=r.pending||k==='move'&&!M.confirmedChange(b,r.turn,args.day,args.start);
  const result=k==='cancelOffice'?pending?'Cancelación pendiente. Revise las agendas.':r.notified?'Turno cancelado y aviso enviado.':'Horario liberado. Aviso pendiente.':
    k==='retryCancellationMail'?r.notified?'Aviso enviado.':'El aviso sigue pendiente.':
    blocked?'Pago en revisión. Verifique la operación.':pending?'Sincronización pendiente.':k==='notice'?'Correo enviado.':k==='move'?'Turno reprogramado.':k==='recheck'?'Verificación terminada.':'Estado actualizado.';
  if(k==='cancelOffice'&&!pending&&r.ok)services.removeCancelled?.(b.id);
  if(current()){
    if(k==='move'&&!pending&&!blocked)day=r.turn.day;
    await openBooking(b.id);
    if(sheet.open&&activeTurn?.id===b.id)toast(result);
  }
  refreshMonth(true);services.refreshCash?.();services.refreshNotices?.();
 }catch(e){
  if(!current())return;
  if(['move','extend','assignCredit','revokeCredit','cancelOffice','retryCancellationMail'].includes(k)){
    await openBooking(b.id);
    refreshMonth(true);
    if(!sheet.open||activeTurn?.id!==b.id)return;
  }else bookingDetail(b);
  toast(e.message||'No se pudo completar la operación.');
 }finally{working.delete(b.id)}
}
const duration=m=>!m?'Sin margen':m%60?m+' min':m/60+' h';
const spans=rs=>rs.length?rs.map(r=>'<i>'+r.map(time).join(' – ')+'</i>').join(' '):'Sin atención';
const asDMY=d=>d.split('-').reverse().join('/');
const closingInfo='Las reservas provisorias fuera de los nuevos horarios ya no podrán confirmarse. Si se acredita un pago en curso, se ofrecerá elegir otro horario sin cargo.';
const liveInfo=()=>state.live?'Al pausar se dejan de aceptar reservas nuevas. Los turnos confirmados se podrán reprogramar.':'Reservas nuevas en pausa. Los turnos confirmados admiten cambios de horario.';
function availability(){
 if(undoBlock&&undoBlock.after!==JSON.stringify(state.closed))undoBlock=null;
 const schedule=M.hoursFor(state,hoursKind),office=hoursKind==='office';
 const open=upcomingHolidays().filter(d=>intervals(state,d,hoursKind).length).length;
 const hint=office?(M.officeScheduled(state)?'Los turnos deben terminar dentro de la franja de la sala.':'Sin turnos presenciales. Seleccione un día y guarde una franja para habilitarlos.'):'Llamada y videollamada comparten estos horarios. Seleccione un día para editarlo.';
 return `<div class="desk-grid settings"><div class="column"><div class="card"><header><h2>Semana habitual</h2>${tool('rules','sliders','Configurar intervalos y margen')}</header>
 <div class="seg hours-tabs" role="group" aria-label="Horarios por modalidad">${['call','office'].map(kind=>button('hoursKind',hoursTitle(kind),'',`data-key="${kind}" aria-pressed="${hoursKind===kind}"`)).join('')}</div>
 <p class="info" role="status">${hint}</p><div class="settings-list">
 ${schedule.rules.map((r,i)=>button('weekday',`<b>${M.names[i]}</b><span class="${r.length?'':'muted'}">${spans(r)}</span>${icon('edit',16)}`,'setting',`data-key="${i}"`)).join('')}</div>
 ${button('holidays','<b>Feriados nacionales</b><span>'+(open?open+(open===1?' habilitado':' habilitados'):'Bloqueados')+'</span>'+icon('edit',16),'setting lead-setting','aria-haspopup="dialog"')}
 </div>
 <div class="card"><header><h2>Horarios especiales</h2>${tool('special','plus','Agregar horario especial')}</header>
 <p class="info">${hoursTitle(hoursKind)} · Solo para la fecha elegida.</p>
 ${Object.keys(schedule.custom).sort().map(d=>button('custom',`<b>${asDMY(d)}</b><span>${spans(schedule.custom[d])}</span>${icon('edit',16)}`,'setting',`data-key="${d}"`)).join('')||button('special','Agregar horario especial','soft wide spaced')}</div>
 </div><div class="column">
 <div class="card"><header><h2>Ofrecer horarios</h2>${button('live','<i></i>','switch',`role="switch" aria-label="Recibir turnos" aria-checked="${state.live}"`)}</header>
 <p class="info" id="live-info">${liveInfo()}</p>
 ${button('areas','<b>Temas de consulta</b><span>'+activeLabel(topicList.filter(a=>!state.disabled.includes(a)).length)+'</span>'+icon('edit',16),'setting lead-setting','aria-haspopup="dialog"')}
 ${button('lead','<b>Anticipación para reservar y reprogramar</b><span>'+(state.notice?state.notice+' h':'Sin mínimo')+'</span>'+icon('edit',16),'setting lead-setting','aria-haspopup="dialog"')}
 ${row('Inicio de turnos','Cada '+duration(state.step))}
 ${row('Antes y después de presenciales',duration(state.buffer))}
 ${button('rules',icon('sliders',17)+'Intervalos y traslados','soft wide spaced')}</div>
 <div class="card"><header><h2>Fechas sin atención</h2>${tool('block','plus','Bloquear fechas')}</header>
 <p class="info">Estos bloqueos se aplican a todas las modalidades.</p>
 ${undoBlock?'<div class="exception" role="status"><div><b>Bloqueo quitado</b><small>'+esc(undoBlock.label)+'</small></div>'+button('undoReopen','Deshacer','soft')+'</div>':''}
 <div class="settings-list">${state.closed.map(({a,b},i)=>`<div class="exception"><div><b>${a===b?asDMY(a):a.endsWith('-01')&&a.slice(0,7)===b.slice(0,7)&&b===monthDays(a.slice(0,7)).at(-1)?fullMonth(a):asDMY(a)+' – '+asDMY(b)}</b><small>${a===b?'Día completo':asDMY(a)+' al '+asDMY(b)}</small></div>${button('reopen','Habilitar','text',`data-key="${i}"`)}</div>`).join('')||'<p class="info">Sin fechas bloqueadas.</p>'}</div>
 ${button('block','Bloquear fechas','soft wide')}</div>
 </div></div>`;
}
function upcomingHolidays(){
 const today=M.now().slice(0,10),days=[];
 for(let y=+today.slice(0,4);y<=+state.until.slice(0,4);y++)
   days.push(...Object.keys(M.nationalHolidays(y)).filter(d=>today<=d&&d<=state.until));
 return days;
}
function holidaySheet(){
 const schedule=M.hoursFor(state,hoursKind);
 let previous='';
 const rows=upcomingHolidays().map(d=>{
   const year=d.slice(0,4),heading=year===previous?'':'<h3>'+year+'</h3>';
   previous=year;
   const blocked=state.closed.some(v=>v.a<=d&&d<=v.b);
   const ranges=schedule.custom[d]??schedule.rules[week(d)];
   const label=longDay(d),title=M.holiday(d);
   const copy='<span><b>'+label+'</b><small>'+esc(title)+'</small>';
   if(blocked||!ranges.length)return heading+'<div class="topic holiday-row">'+copy+'<small>'+(blocked?'Fecha bloqueada manualmente':'Sin franjas de atención')+'</small></span>'+
      button('holidayHours','Horarios','soft',`data-key="${d}" aria-label="Editar horarios del ${label}"`)+'</div>';
   return heading+`<label class="topic holiday-row">${copy}<small class="holiday-times">${spans(ranges)}</small></span>
    <input type="checkbox" role="switch" aria-label="Habilitar ${label} · ${esc(title)}" value="${d}" ${schedule.openHolidays.includes(d)?'checked':''}></label>`;
 }).join('');
 modal('Feriados nacionales',`<p class="info"><b>${hoursTitle(hoursKind)}</b> · Solo se habilitan los feriados seleccionados para esta modalidad. Se respetan los turnos ya confirmados.</p>
 <div class="picklist">${rows||'<p class="info">No hay feriados próximos en esta agenda.</p>'}
 <p class="info">Los días no laborables y los cierres del estudio se gestionan en «Fechas sin atención».</p></div>
 <footer class="topic-save"><span id="holiday-count" role="status"></span>${button('saveHolidays','Guardar feriados','primary')}</footer>`,'area-sheet holiday-sheet');
 countHolidays();
}
function countHolidays(){
 const inputs=$$('.holiday-row input'),n=inputs.filter(c=>c.checked).length;
 $('#holiday-count').textContent=n?n+(n===1?' habilitado':' habilitados'):'Todos bloqueados';
 const {openHolidays}=M.hoursFor(state,hoursKind);
 $('[data-act="saveHolidays"]').disabled=!inputs.some(c=>c.checked!==openHolidays.includes(c.value));
}
function setHoliday(d,enabled,kind=hoursKind){
 const schedule=M.hoursFor(state,kind),list=new Set(schedule.openHolidays);
 if(enabled)list.add(d);else list.delete(d);
 schedule.openHolidays=[...list].sort();
}
function reopenSheet(i){
 const range=state.closed[i];
 if(!range)return;
 const {a,b}=range,single=a===b;
 modal('Quitar bloqueo',`
 <h3>${single?asDMY(a):asDMY(a)+' al '+asDMY(b)}</h3>
 <p class="info">Se volverán a aplicar los horarios habituales y especiales. Se respetan los turnos ya asignados y el bloqueo de feriados.</p>
 ${single?'':textinput('reopen-day','Elegir un solo día',`type="date" required min="${a}" max="${b}" value="${a}"`)+
 button('reopenDay','Habilitar solo este día','primary wide spaced',`data-key="${i}"`)}
 ${button('reopenRange',single?'Habilitar el '+asDMY(a):'Habilitar todo el período',(single?'primary':'soft')+' wide spaced',`data-key="${i}"`)}
 ${button('close','Cancelar','text wide spaced')}`);
}
function reopen(i,oneDay){
 if(restore()){draw();return toast('Las fechas cambiaron. Revise el bloqueo de nuevo.')}
 const range=state.closed[i];
 if(!range||!sheet.open)return;
 const {a,b}=range,field=$('#reopen-day');
 if(oneDay&&(!field?.checkValidity()||field.value<a||field.value>b)){
   field?.focus();return toast('Elija una fecha dentro del período bloqueado.');
 }
 const d=oneDay?field.value:a,last=oneDay?d:b;
 const before=state.closed;
 state.closed=before.slice();
 state.closed.splice(i,1,...(d>a?[{a,b:M.plus(d,-1)}]:[]),...(last<b?[{a:M.plus(last,1),b}]:[]));
 undoBlock={before,after:JSON.stringify(state.closed),label:d===last?asDMY(d):asDMY(d)+' al '+asDMY(last)};
 dismiss();draw();
}
function startSchedule(key,custom=false,kind=hoursKind){
 const schedule=M.hoursFor(state,kind);
 const blocked=custom&&state.closed.some(e=>e.a<=key&&e.b>=key);
 // Abrir un día puntual nunca debe habilitar en forma indirecta el otro canal.
 const keepBlock=blocked&&intervals({...state,closed:[]},key,kind==='office'?'call':'office').length>0;
 scheduleEdit={key,custom,kind,blocked,keepBlock,ranges:(custom?(schedule.custom[key]??schedule.rules[week(key)]):schedule.rules[key]).map(x=>[...x])};
 scheduleSheet();
}
function scheduleSheet(){
 const {key,custom,ranges,kind,blocked,keepBlock}=scheduleEdit;
 const holiday=custom&&M.holiday(key);
 const field=(value,i,pos)=>`<input type="time" required aria-label="${pos?'Hasta':'Desde'}, franja ${i+1}" data-idx="${i}" data-pos="${pos}" value="${Number.isFinite(value)?time(value%1440):''}">`;
 modal(custom?longDay(key):M.names[key],`<p class="info"><b>${hoursTitle(kind)}</b> · ${custom?'Cambios solo para el '+asDMY(key)+'.':'Cambios en todas las semanas. Los turnos existentes se conservan.'}</p>
 ${holiday?'<p class="holiday-note">'+esc(holiday)+'</p>'+(!keepBlock?'<p class="info">Al guardar franjas habilitará solo este feriado. Sin franjas quedará bloqueado.</p>':''):''}
 <p class="info">${closingInfo}</p>
 <div class="ranges">${ranges.map(([a,b],i)=>`<div>${field(a,i,0)}<span>a</span>${field(b,i,1)}${tool('delRange','close','Quitar franja',`data-key="${i}"`)}</div>`).join('')||'<p>Sin atención</p>'}</div>
 <small>Como hora de fin, 00:00 indica la medianoche al terminar el día.</small>
 ${button('addRange',icon('plus',16)+'Agregar franja','text')}
 ${keepBlock?'<p class="info">La fecha seguirá bloqueada para todas las modalidades. Para ofrecer estos horarios, quite el bloqueo en «Fechas sin atención».</p>':blocked?'<p class="info">Al guardar horarios, este día se quitará del período bloqueado.</p>':''}
 <p role="alert" class="error" id="range-error" hidden></p>
 <div class="dialog-actions">${button('clearDay','Sin atención','soft')}${button('saveRule',holiday&&ranges.length&&!keepBlock?'Habilitar y guardar':'Guardar','primary')}</div>
 ${custom&&M.hoursFor(state,kind).custom[key]?button('restoreDay','Usar semana habitual','text wide'):''}`);
}
function saveRule(){
 if(restore()){draw();return toast('La disponibilidad cambió. Revise las franjas de nuevo.')}
 const {key,custom,ranges,kind,blocked,keepBlock}=scheduleEdit;
 const schedule=M.hoursFor(state,kind);
 const sorted=ranges.map(r=>[...r]).sort((a,b)=>a[0]-b[0]);
 if(sorted.some(([a,b],i)=>![a,b].every(Number.isFinite)||a>=b||(i&&a<sorted[i-1][1]))){
   $('#range-error').textContent='Revise las horas. Las franjas deben estar completas y no pueden superponerse.';$('#range-error').hidden=false;$('#range-error').scrollIntoView({block:'nearest'});return;
 }
 if(custom){
    if(M.holiday(key))setHoliday(key,sorted.length>0,kind);
    schedule.custom[key]=sorted;
    if(sorted.length&&blocked&&!keepBlock)state.closed=state.closed.flatMap(r=>r.a>key||r.b<key?[r]:[{a:r.a,b:M.plus(key,-1)},{a:M.plus(key,1),b:r.b}].filter(v=>v.a<=v.b));
 }else schedule.rules[key]=sorted;
 dismiss();draw();
}
function enterBlock(special=false){
 const attrs=`type="date" min="${state.from}" max="${state.until}" value="${day}"`;
 modal(special?'Horario especial':'Bloquear fechas',`<p class="info">${special?hoursTitle(hoursKind)+' · Elija una fecha para personalizar los horarios.':'Todas las modalidades. El período incluye ambas fechas. Se mantienen los turnos confirmados. '+closingInfo}</p>
 ${textinput('from',special?'Fecha':'Desde',attrs)}
 ${special?'':textinput('until','Hasta',attrs)}
 ${button(special?'chooseDate':'blockSave',special?'Editar horarios':'Bloquear fechas','primary wide spaced')}`);
}
function makeBlock(){
 const a=$('#from').value,b=$('#until').value;
 if(!a||a<state.from||!b||a>b||b>state.until)return toast('Revise el rango de fechas.');
 const ranges=[...state.closed,{a,b}].sort((x,y)=>x.a.localeCompare(y.a));
 state.closed=[];
 for(const r of ranges){
   const prev=state.closed.at(-1);
   if(prev&&r.a<=M.plus(prev.b,1))prev.b=r.b>prev.b?r.b:prev.b;
   else state.closed.push(r);
 }
 dismiss();draw();
}
function config(){
 modal('Intervalos y traslados',`<label class="field"><span>Ofrecer turnos cada</span><select id="spacing">${[10,15,20,30,45,60].map(n=>`<option value="${n}"${selected(n===state.step)}>${duration(n)}</option>`).join('')}</select></label>
 <label class="field"><span>Margen para compromisos presenciales</span><select id="margin">${[0,30,60,90,120,150,180].map(n=>`<option value="${n}"${selected(n===state.buffer)}>${duration(n)}</option>`).join('')}</select></label>
 <p class="info">Se reserva ese tiempo antes y después de cada compromiso presencial, incluidas las consultas en el estudio.</p>
 ${button('configSave','Guardar','primary wide')}`);
}

let feeScope='',demoMode=1;
const generalLabel='Honorarios generales';
function draft(source=state){
 const {term,bps,iva,formats,feesByArea,referralBps,clients}=source;
 return structuredClone({term,bps,iva,formats,feesByArea,referralBps,clients});
}
const invalidFees=new Map(),feeConflicts=new Map();
const feeKey=(id,scope=feeScope)=>scope&&id.startsWith('net-')?scope+'|'+id:id;
// Comparar el borrador y la configuración recibida con la última versión
// guardada. Una tarifa vacía mantiene la herencia del tema o la rama.
function mergeFees(fresh,useRemote=false){
 const next=draft(fresh);
 function keep(key,label,base,local,incoming,display){
   if(useRemote&&feeConflicts.has(key)){
     invalidFees.delete(key);feeConflicts.delete(key);return false;
   }
   if(!invalidFees.has(key)&&(local===base||local===incoming)){
     feeConflicts.delete(key);return false;
   }
   if(base!==incoming||feeConflicts.has(key)){
     feeConflicts.set(key,label+' · '+display(incoming));
   }
   return true;
 }
 const rate=p=>p.term+'|'+p.bps;
 if(keep('rate','Plazo y comisión',rate(state),rate(pricing),rate(fresh),()=> (M.amounts[fresh.term]?.label||'Personalizada')+' · '+pct(fresh.bps))){
   next.term=pricing.term;next.bps=pricing.bps;
 }
 if(keep('vat','IVA',state.iva,pricing.iva,fresh.iva,pct))next.iva=pricing.iva;
 if(keep('referral','Descuento por referido',state.referralBps,pricing.referralBps,fresh.referralBps,pct))next.referralBps=pricing.referralBps;
 if(keep('client-min','Llamada breve',state.clients.brief,pricing.clients.brief,fresh.clients.brief,v=>v?duration(v):'Desactivada'))next.clients.brief=pricing.clients.brief;
 next.formats.forEach((f,i)=>{
   const key=f.key,rule=p=>JSON.stringify({mode:p.clients[key].mode,value:p.clients[key].value});
   if(keep('client-length-'+key,f.title+' · Duración para clientes',state.clients[key].duration,pricing.clients[key].duration,
       fresh.clients[key].duration,v=>v?duration(v):'General')){
     if(pricing.clients[key].duration)next.clients[key].duration=pricing.clients[key].duration;
     else delete next.clients[key].duration;
   }
   if(keep('client-value-'+f.key,f.title+' · Clientes',rule(state),rule(pricing),rule(fresh),value=>{
     const r=JSON.parse(value);return r.mode==='discount'?pct(r.value):r.mode==='fixed'?money(r.value)+' final':r.mode==='net'?money(r.value)+' neto':memberModes[r.mode];
   }))Object.assign(next.clients[key],JSON.parse(rule(pricing)));
   const base=state.formats[i],mine=pricing.formats[i];
   if(keep('net-'+i,f.title,base.net,mine.net,f.net,money))f.net=mine.net;
   if(keep('length-'+i,f.title+' · Duración',base.duration,mine.duration,f.duration,duration))f.duration=mine.duration;
   if(keep('active-'+i,f.title,base.active,mine.active,f.active,v=>v?'Activa':'Desactivada'))f.active=mine.active;
   for(const scope of M.feeScopes){
     const net=p=>p.feesByArea[scope]?.[f.key],value=net(pricing);
     if(!keep(feeKey('net-'+i,scope),scope+' · '+f.title,net(state),value,net(fresh),v=>v==null?'Heredado':money(v)))continue;
     const special=next.feesByArea[scope]??={};
     if(value==null)delete special[f.key];else special[f.key]=value;
     if(!Object.keys(special).length)delete next.feesByArea[scope];
   }
 });
 pricing=next;
}
function feeWarning(){
 if(!feeConflicts.size)return '';
 return '<section class="service" role="alert"><p class="error">Se editaron los mismos campos en otro dispositivo. Su borrador sigue sin guardar.</p>'+
 '<p class="info">Valores recibidos</p>'+[...feeConflicts.values()].map(text=>'<p class="info">'+esc(text)+'</p>').join('')+
 button('keepFees','Conservar mi borrador','soft wide spaced')+button('useFees','Usar los valores recibidos en esos campos','text wide spaced')+'</section>';
}
function feePicker(){
 if(!recalc())return toast('Revise los valores marcados antes de cambiar de rama.');
 const custom=Object.keys(pricing.feesByArea);
 const block=(label,keys)=>{
   if(!keys.length)return '';
   return `<section>${label?'<h3>'+esc(label)+'</h3>':''}${keys.map(scope=>{
     const chosen=scope===feeScope, index=M.feeScopes.indexOf(scope);
     const suffix=state.disabled.includes(scope)?'<small>Tema desactivado</small>':'';
     return button('setScope',`<span>${esc(scope||generalLabel)}${suffix}</span>${chosen?icon('tick',17):''}`,'topic',`data-key="${index}" aria-pressed="${chosen}"`);
   }).join('')}</section>`;
 };
 const remaining=items=>items.filter(s=>!custom.includes(s));
 modal('Rama o tema',`<label class="search">${icon('search')}<input type="search" id="search-fees" aria-label="Buscar rama o tema" placeholder="Buscar rama o tema" autocomplete="off"></label>
 <div class="picklist fee-choices">${block('', [''])}${block('Con honorarios propios',custom)}
 ${block('Ramas del derecho',remaining(M.branches))}
 ${M.feeGroups.map(([name,...items])=>block(name+' · Temas',remaining(items))).join('')}</div>
 <p class="info" id="fee-no-results" hidden>No se encontraron coincidencias.</p>`,'fee-picker');
}
function filterFees(q){
 const clean=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const search=clean(q);
 let count=0;
 for(const section of $$('.fee-choices section')){
   const heading=section.querySelector('h3')?.textContent||'';
   let show=false;
   for(const item of section.querySelectorAll('button')){
     item.hidden=!clean(heading+' '+item.textContent).includes(search);
     if(!item.hidden){show=true;count++}
   }
   section.hidden=!show;
 }
 $('#fee-no-results').hidden=!!count;
}
function feeField(f,i){
 const general=!feeScope;
 const current=general?f.net:pricing.feesByArea[feeScope]?.[f.key];
 const base=M.netFor(pricing,f,M.parentFor[feeScope]);
 const indicator=general?button('onFormat','<i></i>','switch',`role="switch" aria-label="Ofrecer ${f.title}" aria-checked="${f.active}" data-key="${i}"`):`<small>${f.active?duration(f.duration):'Desactivada'}</small>`;
 return `<section class="service"><header><h3>${icon(f.icon,19)}${f.title}</h3>${indicator}</header>
 <div class="charge-fields${general?'':' scoped-fields'}">
 <label class="field"><span>Neto deseado</span><span class="compound"><i>$</i><input aria-label="Neto deseado para ${f.title}" inputmode="decimal" id="net-${i}" value="${current?money(current).slice(1):''}" ${general?'':'placeholder="'+money(base).slice(1)+'"'}></span></label>
 ${general?`<label class="field"><span>Duración</span><span class="compound"><input aria-label="Duración de ${f.title}" inputmode="numeric" id="length-${i}" value="${f.duration}"><i>min</i></span></label>`:`<div class="scope-total"><small>Precio final</small><strong id="price-${i}"></strong></div>`}</div>
 <div class="outcome" id="result-${i}"></div></section>`;
}
const memberModes={standard:'Tarifa habitual',discount:'Descuento (%)',net:'Honorario neto ($)',fixed:'Precio final ($)',free:'Sin cargo'};
function clientCount(stats,synced){
 const count=synced??stats.count;
 const title=count===1?(synced!=null?'1 ficha sincronizada':'1 ficha lista'):count+(synced!=null?' fichas sincronizadas':' fichas listas');
 return [title,stats.noMail!=null?(count-stats.noMail)+' con correo':'',stats.noMail?stats.noMail+' sin correo':'',
  stats.missing?stats.missing+(stats.noMail==null?' con datos por revisar':' sin identificador'):''].filter(Boolean).join(' · ');
}
function requestsLabel(){
 const n=connection?.clientRequests?.count;
 return 'Solicitudes de correo'+(n?' ('+n+')':'');
}
function refreshClientCount(){
 const stats=services.clientStats?.(),status=$('#member-status'),review=$('[data-act="reviewClients"]');
 if(status&&stats)status.textContent=clientCount(stats);
 if(review&&!stats?.review?.length)review.remove();
}
async function openRequests(note=''){
 if(!services.clientRequests||abort.signal.aborted)return;
 modal('Solicitudes de correo','<div id="client-inbox" aria-live="polite"><p class="info">Consultando solicitudes…</p></div>','request-sheet');
 const inbox=$('#client-inbox'),active=()=>sheet.open&&!abort.signal.aborted&&inbox===$('#client-inbox');
 const retry=message=>{
   if(active())inbox.innerHTML='<p role="alert" class="info">'+esc(message)+'</p>'+button('clientRequests','Actualizar solicitudes','soft wide');
 };
 let result;
 try{result=await services.clientRequests('list')}
 catch{return retry('No se pudieron leer las solicitudes. Revisá la conexión y volvé a intentar.')}
 if(!active())return;
 const {rows,count,last}=result;
 connection={...connection,clientRequests:{count,last}};connectionLabel();
 const types={tax:'CUIT/CUIL',dni:'DNI',name:'nombre completo'};
 const status=note?'<p class="info" role="status">'+esc(note)+'</p>':'';
 inbox.innerHTML=status+(rows.length?
   '<p class="info">Antes de guardar, comprobá la identidad con la persona por un medio que ya conozcas. Cada solicitud vence a los 7 días. El cliente tendrá que volver a pedir el código.</p>'+
   (count>rows.length?'<p class="info">Se muestran las primeras '+rows.length+' de '+count+' pendientes.</p>':'')+
   rows.map((r,i)=>`<section class="client-proposal">
    <h3>${esc(r.name)}${r.suffix?' · …'+esc(r.suffix):''}</h3>
    <p>Por ${esc(types[r.method])} · ${esc(new Date(r.created).toLocaleDateString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'}))}</p>
    <strong>${esc(r.email)}</strong>
    ${r.canSave?`<label class="benefit-check"><input type="checkbox" data-confirm="${i}">Confirmé la identidad y que este correo le pertenece.</label>
    ${button('approveClient','Guardar correo en ficha','primary wide','data-key="'+i+'" disabled')}`:
    '<p class="info">'+(r.found?'La ficha ya tiene un dato en el campo de correo. Revisalo en Clientes.':'La ficha cambió o falta sincronizarla. Actualizá el gestor.')+'</p>'}
    ${button('dismissClient','Descartar solicitud','text wide','data-key="'+i+'"')}
   </section>`).join(''):
   '<p class="info">No hay solicitudes pendientes. Cuando alguien se identifique con una ficha sin correo, vas a poder revisar su solicitud acá.</p>')+
   button('clientRequests','Actualizar solicitudes','soft wide spaced');
 let busy=false;
 inbox.addEventListener('change',e=>{
   if(e.target.matches('[data-confirm]')&&!busy){
     const submit=e.target.closest('section').querySelector('[data-act=approveClient]');
     submit.disabled=!e.target.checked;
   }
 });
 inbox.addEventListener('click',async e=>{
   const b=e.target.closest('button[data-key]');
   if(!b||busy||b.disabled||!active()||saving)return;
   const i=b.dataset.key,row=rows[i],approve=b.dataset.act==='approveClient';
   if(!row||(approve?(!row.canSave||!b.closest('section').querySelector('input:checked')):b.dataset.act!=='dismissClient'))return;
   busy=true;inbox.inert=true;b.textContent=approve?'Guardando…':'Descartando…';
   try{
     const response=await services.clientRequests(approve?'approve':'dismiss',row);
     if(abort.signal.aborted)return;
     services.refreshNotices?.();refreshClientCount();
     const message=!approve?'Solicitud descartada.':response.synced?'Correo guardado. Ya puede pedir su código en la turnera.':
      'Correo guardado. Falta sincronizar las fichas desde Honorarios.';
     if(active())openRequests(message);
   }catch(error){
     const detail=error?.message;
     retry(detail&&detail.length<180?detail:'No se pudo confirmar la operación. Revisá la ficha y actualizá las solicitudes.');
   }finally{if(active())inbox.inert=false}
 });
}
// El historial es privado. Se descarta al salir o bloquear el Gestor.
let historyTab='referrals',historyRows=[],historyNext=null,historySeq=0,historyBusy=false,historyError='';
const stampTurn=at=>new Date(at).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short'});
const paymentPhase={ok:'Acreditado',refunded:'Devuelto',partial:'Devolución parcial',dispute:'En revisión',chargeback:'Contracargo',free:'Sin cargo'};
function clearHistory(){
 historySeq++;historyRows=[];historyNext=null;historyError='';historyBusy=false;
}
async function loadHistory(tab=historyTab,more=false){
 if(!more){clearHistory();historyTab=tab}
 if(historyBusy||host.hidden||page!=='referrals'||abort.signal.aborted)return;
 const seq=++historySeq;
 historyBusy=true;historyError='';draw();
 try{
   const res=services.turnHistory?await services.turnHistory(tab,historyNext,historyScope):await serviceTask(tab,{cursor:historyNext});
   if(seq!==historySeq||page!=='referrals'||host.hidden||abort.signal.aborted)return;
   if(!Array.isArray(res.rows))throw Error();
   historyRows.push(...res.rows);historyNext=res.next;
 }catch{if(seq===historySeq)historyError='No se pudo actualizar el historial. Revisá la conexión y volvé a intentar.'}
 finally{if(seq===historySeq){historyBusy=false;draw()}}
}
function emailEntry(r){
 const states={pending:'Por sincronizar',applied:'Guardado',conflict:'Revisar ficha'};
 const method={dni:'DNI',tax:'CUIT/CUIL',name:'Nombre completo'};
 return '<article class="history-entry"><div><small>'+esc(stampTurn(r.created))+' · '+esc(method[r.method])+'</small>'+
   '<h3>'+esc(r.name||'Ficha sin coincidencia actual')+'</h3><p>'+esc(r.email)+'</p></div><div class="history-amount"><b>'+
   esc(states[r.state])+'</b><small>'+esc(r.finished?stampTurn(r.finished):'Verificación correcta')+'</small></div>'+
   (r.state==='conflict'?'<p class="info history-actions">La ficha cambió o el correo ya estaba registrado. Se conservó el dato existente.</p>':'')+'</article>';
}
const couponDate=date=>date?date.split('-').reverse().join('/'):'';
const historyStates={available:'Disponible',partial:'Utilizado parcialmente',used:'Utilizado',expired:'Vencido',cancelled:'Anulado',review:'En revisión'};
let historyScope={},historyQuery='',historyStatus='';
function resetHistoryScope(){
 historyScope={};historyQuery='';historyStatus='';
}
function showBenefits(scope={}){
 if(page==='stats')reports.hide();
 dismiss();resetHistoryScope();historyScope=scope;page='referrals';services.scrollTop();
 loadHistory(scope.kind==='own'?'ownBenefits':'referrals');
}
function couponState(r){
 const used=r.used?.cents||0;
 if(r.valid===false||!r.active&&!r.expired){
   return ['dispute','partial'].includes(r.sourceOK?r.phase:r.originPhase||r.phase)?'review':'cancelled';
 }
 if(used>=r.cents)return 'used';
 if(r.expired)return 'expired';
 return used?'partial':'available';
}
function referralEntry(r,i){
 const own=r.kind==='own',used=r.used?.cents||0,stage=couponState(r);
 const canUse=stage==='available'||stage==='partial',review=['cancelled','review'].includes(stage);
 const amount=canUse?Math.max(0,r.cents-used):0;
 const ref=(own?'CYC-':'CYR-')+r.id.slice(0,8).toUpperCase();
 const action=(name,title,cls='soft')=>button(name,title,cls,'data-key="'+i+'"');
 const log=r.used?.log?.length?r.used.log:used?[r.used]:[];
 const phaseList=(r.events||[]).map(e=>row(esc(stampTurn(e.created)),esc(paymentPhase[e.phase]||'Revisar'))).join('');
 const movement=log.map(e=>row(esc(e.label||'Cuota inicial')+(e.at?'<small>'+esc(stampTurn(e.at))+'</small>':''),money(e.cents))).join('');
 return '<article class="history-entry" data-state="'+stage+'"><div><small>'+esc(ref)+' · '+esc(couponDate(r.issued)||stampTurn(r.paidAt))+'</small>'+
   '<h3>'+esc(r.owner.name)+'</h3><p>'+esc(r.owner.email)+'</p>'+
   '<p class="info">'+(own?'Primera consulta abonada antes de contratar al estudio':'Refirió a '+esc(r.guest)+' · '+(r.betterClientRate?'Tarifa de cliente más conveniente':pct(r.bps)+' de descuento'))+'</p></div>'+
   '<div class="history-amount"><strong>'+money(amount)+'</strong><small class="coupon-state">'+historyStates[stage]+'</small>'+
   (r.expires?'<small>'+(stage==='expired'?'Venció el ':canUse?'Vence el ':'Vencimiento ')+esc(couponDate(r.expires))+'</small>':'')+'</div>'+
   (review&&used?'<p class="error coupon-alert" role="alert">Revisá en Caja los '+money(used)+' ya aplicados. El pago se devolvió o está en revisión. Las cuotas registradas se conservaron.</p>':'')+
   (canUse&&r.reason?'<p class="info coupon-alert">'+esc(r.reason)+'</p>':'')+
   '<div class="history-actions">'+(canUse&&!r.reason&&services.prepareTurnUse?action('applyCoupon','Aplicar descuento','primary'):'')+
   (!own&&canUse?action('coupon','Ver cupón',r.reason?'primary':'soft'):'')+action('historyDetail','Ver turno','text')+'</div>'+
   '<details><summary>Movimientos</summary>'+
   (!own?row('Total pagado por el referido',money(r.guestTotal))+row(r.betterClientRate?'Descuento de cliente':'Descuento al reservar',money(r.discount||0)):'')+
   row(own?'Consulta propia sin comisión':'Cupón por referido sin comisión',money(r.cents))+
   (r.issued?row('Emisión',esc(couponDate(r.issued)))+row('Válido hasta el día indicado inclusive',esc(couponDate(r.expires))):'')+
   (used?row('Total utilizado',money(used))+movement:'')+
   (stage==='expired'?row('Saldo vencido',money(Math.max(0,r.cents-used))):'')+
   row('Saldo disponible',money(amount))+
   (phaseList||r.phase==='free'&&row('Reserva confirmada','Sin cargo')||'')+
   (!own&&r.originEvents?.length>1?r.originEvents.map(e=>row('Origen · '+esc(stampTurn(e.created)),esc(paymentPhase[e.phase]||'Revisar'))).join(''):'')+
   (!r.sourceOK?'<p class="error">Revisá el pago de '+(own?'la consulta.':'quien compartió el enlace.')+'</p>':'')+
   (!own?button('incident','Ver consulta de origen','text','data-key="'+esc(r.source)+'"'):'')+'</details></article>';
}
function filterHistory(){
 const input=$('#coupon-search'),select=$('#coupon-status');
 if(!input||!select)return;
 historyQuery=input.value;historyStatus=select.value;
 const clean=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const query=clean(historyQuery);
 let matches=0;
 for(const el of $$('.history-entry')){
   const visible=(!historyStatus||el.dataset.state===historyStatus)&&(!query||clean(el.textContent).includes(query));
   el.hidden=!visible;if(visible)matches++;
 }
 $('#coupon-empty').hidden=!!matches;
}
function historyPage(){
 const emails=historyTab==='emailHistory',own=historyTab==='ownBenefits';
 const part=(id,title)=>button('historyTab',title,'','aria-pressed="'+(historyTab===id)+'" data-key="'+id+'"');
 const empty=emails?'Todavía no se registraron correos verificados para fichas sin correo.':historyScope.email?'No hay beneficios de este tipo para el correo elegido.':
   own?'Acá vas a ver la primera consulta paga de quienes todavía no eran clientes.':'Acá vas a ver los cupones cuando se confirmen las consultas con enlace de referido.';
 const filters=emails||!historyRows.length?'':'<div class="coupon-filters"><input id="coupon-search" type="search" aria-label="Buscar en los resultados cargados" placeholder="Nombre, correo o referencia" value="'+esc(historyQuery)+'">'+
   '<select aria-label="Estado del beneficio" id="coupon-status"><option value="">Todos los estados</option>'+
   Object.entries(historyStates).map(([k,v])=>'<option value="'+k+'"'+selected(k===historyStatus)+'>'+v+'</option>').join('')+'</select></div>';
 const scope=historyScope.email||historyScope.booking;
 return '<div class="card history-card"><header><h2>Historial</h2>'+button('historyReload',historyBusy?'Actualizando…':'Actualizar','soft',disabled(historyBusy))+'</header>'+
   '<div class="seg history-tabs" role="group" aria-label="Historial">'+part('referrals','Cupones')+part('ownBenefits','Consulta propia')+part('emailHistory','Correos')+'</div>'+
   (emails?'<p class="info">Altas automáticas de correo en las fichas de clientes. Nunca se reemplaza un correo existente.</p>':
    (own?'<p class="info">Solo se reconoce la primera consulta paga de quien aún no era cliente. El descuento se aplica al contratar al estudio.</p>':
     '<div class="history-intro"><p class="info">'+(state.referralBps?'Descuento por enlace · '+pct(state.referralBps):'Enlaces desactivados. Configurá un porcentaje para habilitarlos.')+'</p>'+button('historyFees','Configurar descuento','text')+'</div>')+
    '<p class="info">Vigencia de dos meses. Aplicá el saldo a una cuota de honorarios en pesos y registrá la diferencia en Caja.</p>'+
    (scope?'<div class="history-intro"><p class="info">'+esc(historyScope.email||'Descuento para revisar')+'</p>'+button('historyAll','Ver todos','text')+'</div>':'')+filters)+
   '<div aria-live="polite">'+historyRows.map(emails?emailEntry:referralEntry).join('')+
   (filters?'<p class="info" id="coupon-empty" hidden>No hay coincidencias en los resultados cargados.</p>':'')+
   (historyBusy?'<p class="info">Consultando movimientos…</p>':historyError?'<p class="error" role="alert">'+esc(historyError)+'</p>':!historyRows.length?'<p class="info empty-history">'+empty+'</p>':'')+'</div>'+
   (historyNext&&!historyBusy?button('historyMore','Ver más','soft wide spaced'):'')+'</div>';
}
async function openCouponUse(index){
 const item=historyRows[index],seq=++dialogSeq;
 if(!item?.active||item.reason||!services.prepareTurnUse)return;
 const current=()=>seq===dialogSeq&&sheet.open&&!host.hidden&&!abort.signal.aborted;
 const fail=e=>{
   if(current())modal('Aplicar descuento','<p class="error" role="alert">'+esc(e?.message||'No se pudo verificar el saldo.')+'</p>'+button('close','Volver','soft wide spaced'));
 };
 modal('Aplicar descuento','<p class="info">Verificando el saldo y las cuotas…</p>');
 try{
   const data=await services.prepareTurnUse(item);
   if(!current())return;
   const label=item.kind==='own'?'Primera consulta':'Cupón por referido';
   const ref=(item.kind==='own'?'CYC-':'CYR-')+item.id.slice(0,8).toUpperCase();
   const plans=data.plans,preferred=plans.findIndex(p=>p.id===historyScope.plan);
   modal('Aplicar descuento','<div class="coupon-target"><strong>'+esc(data.name)+'</strong><small>'+esc(data.email)+'</small>'+
     '<small>'+label+' · '+esc(ref)+' · Vence el '+esc(couponDate(item.expires))+'</small></div>'+
     '<label class="field"><span>Plan de honorarios</span><select id="coupon-plan">'+plans.map((p,i)=>
       '<option value="'+i+'"'+selected(i===Math.max(0,preferred))+'>'+esc((plans.length>1?(i+1)+'. ':'')+p.title)+'</option>').join('')+'</select></label>'+
     '<label class="field"><span>Cuota pendiente</span><select id="coupon-month"></select></label>'+
     '<label id="coupon-carry-line" class="benefit-check"><input type="checkbox" id="coupon-carry">Aplicar también el excedente a las cuotas siguientes</label>'+
     '<div class="bill coupon-projection" id="coupon-preview" aria-live="polite"></div>'+
     '<p class="info">El cobro de la diferencia se registra en Caja.</p>'+
     button('confirmCoupon','Confirmar descuento','primary wide')+button('close','Cancelar','text wide spaced'),'coupon-modal');
   const plan=$('#coupon-plan'),month=$('#coupon-month'),carry=$('#coupon-carry'),line=$('#coupon-carry-line');
   const projection=$('#coupon-preview'),submit=$('[data-act="confirmCoupon"]');
   let shown;
   const picked=()=>plans[Number(plan.value)];
   function preview(){
     const choice=picked();
     const index=choice.slots.findIndex(s=>s.month===month.value);
     const first=data.preview(choice.id,month.value,false);
     line.hidden=!(first.remaining&&index>=0&&index<choice.slots.length-1);
     if(line.hidden)carry.checked=false;
     const calc=carry.checked?data.preview(choice.id,month.value,true):first;
     shown={plan:choice.id,month:month.value,carry:carry.checked,calc};
     const selected=calc.entries[0];
     const detail=calc.entries.slice(1).map(e=>row(esc(fullMonth(e.month))+'<small>Descuento '+money(e.cents)+'</small>','A transferir '+money(e.due))).join('');
     projection.innerHTML=row('Saldo disponible',money(calc.available))+row('Cuota elegida',money(selected.before))+
       row('Descuento en esta cuota','−'+money(selected.cents))+row('A transferir en esta cuota',money(selected.due),'total')+
       (detail?'<div class="coupon-future">'+detail+'</div>'+row('Total a aplicar',money(calc.cents)):'')+
       row('Saldo para otras cuotas',money(calc.remaining));
   }
   function refresh(){
     carry.checked=false;
     month.innerHTML=picked().slots.map(s=>'<option value="'+esc(s.month)+'">'+esc(s.label)+' · '+money(s.cents)+'</option>').join('');
     preview();
   }
   const update=fn=>()=>{try{fn()}catch(e){fail(e)}};
   refresh();plan.onchange=update(refresh);month.onchange=update(()=>{carry.checked=false;preview()});carry.onchange=update(preview);
   submit.onclick=async()=>{
     if(!current()||submit.disabled)return;
     submit.disabled=plan.disabled=month.disabled=carry.disabled=true;submit.textContent='Guardando…';
     try{
       const applied=await data.apply(shown.plan,shown.month,shown.carry,shown.calc,current);
       if(!current())return;
       const first=applied.entries[0];
       modal('Descuento aplicado','<div class="coupon-target"><strong>'+esc(data.name)+'</strong><small>'+esc(ref)+'</small></div>'+
         '<div class="bill">'+row('Importe utilizado',money(applied.cents))+row('Cuotas alcanzadas',applied.entries.length)+
         row('Saldo del beneficio',money(applied.remaining))+row('A transferir en '+esc(fullMonth(first.month)),money(first.due),'total')+'</div>'+
         '<p class="info">'+(first.due?'Cuando recibas la transferencia, marcá el cobro en Caja.':'La cuota elegida quedó cubierta por el descuento. No se registró un ingreso.')+'</p>'+
         button('close','Listo','primary wide'));
       services.refreshNotices?.();loadHistory();
     }catch(e){fail(e)}
   };
 }catch(e){fail(e)}
}
async function previewCoupon(index){
 const item=historyRows[index],seq=++dialogSeq;
 if(!item?.active||!services.coupon)return;
 modal('Cupón por referido','<p class="info">Verificando el beneficio…</p>');
 try{
   const coupon=await services.coupon(item);
   if(seq!==dialogSeq||!sheet.open||host.hidden||abort.signal.aborted)return;
   modal('Cupón por referido','<div class="history-coupon"><small>CÁRDENAS Y ASOCIADOS</small><h3>'+esc(item.owner.name)+'</h3>'+
     '<strong>'+money(coupon.cents)+'</strong><p>'+(coupon.cents===coupon.original?'Cupón por referido':'Saldo del cupón por referido')+'</p><small>Referencia '+esc(coupon.ref)+'</small></div>'+
     '<div class="bill">'+(coupon.expires?row('Válido hasta',esc(couponDate(coupon.expires))):'')+
     (coupon.cents!==coupon.original?row('Valor original del cupón',money(coupon.original)):'')+
     (coupon.own?row('Primera consulta disponible',money(coupon.own)):'')+
     row(coupon.applied?'Saldo del cupón':'Este cupón',money(coupon.cents))+(coupon.others?row('Otros cupones vigentes',money(coupon.others)):'')+
     row('Descuento total disponible',money(coupon.total),'total')+'</div>'+
     '<p class="info">Los importes excluyen la comisión de Mercado Pago. El PDF identifica solo a quien recibe el beneficio.</p>'+
     button('couponFile','Descargar PDF','primary wide spaced')+button('couponMail','Preparar correo con PDF','soft wide spaced')+
     (coupon.share?button('couponShare','Compartir PDF','soft wide spaced'):'')+
     (coupon.whatsapp?'<a class="soft wide spaced" target="_blank" rel="noopener noreferrer" href="'+esc(coupon.whatsapp)+'">Preparar WhatsApp</a><p class="info">WhatsApp abre un mensaje para revisar. Podés adjuntar el PDF descargado.</p>':''));
   $('#sheet [data-act="couponFile"]').onclick=()=>coupon.download();
   $('#sheet [data-act="couponMail"]').onclick=()=>{dismiss();coupon.compose()};
   if(coupon.share)$('#sheet [data-act="couponShare"]').onclick=async()=>{
     try{await coupon.share()}catch(e){if(e.name!=='AbortError')toast('Descargá el PDF para adjuntarlo manualmente.')}
   };
 }catch(e){
   if(seq===dialogSeq&&sheet.open)modal('Cupón por referido','<p class="error">'+esc(e.message||'No se pudo verificar el beneficio.')+'</p>');
 }
}
function clientCard(){
 const stats=services.clientStats?.(),minutes=pricing.clients.brief;
 return `<section class="card client-fees">
 <header><h2>Clientes del estudio</h2></header>
 <p class="info">«Ya soy cliente» busca por correo, DNI, CUIT/CUIL o nombre completo. Si hay una sola coincidencia y falta el correo, se agrega al verificar el código. Los correos existentes se conservan. Podés ver los cambios en Referidos.</p>
 ${stats?`<div class="member-sync"><span role="status" id="member-status">${clientCount(stats)}</span>${stats.review?.length?button('reviewClients','Revisar fichas','text'):''}${button('syncClients','Sincronizar fichas','text')}${services.clientRequests?button('clientRequests',requestsLabel(),'text'):''}</div>`:''}
 <p class="info">Dejá los minutos en blanco para usar la duración general. La tarifa se aplica a todos los temas y se respeta el precio más bajo. La vista previa usa ${esc(feeScope||'los honorarios generales')}.</p>
 ${pricing.formats.map(f=>{
    const r=pricing.clients[f.key],key=f.key;
    return `<div class="benefit-rule"><label class="field"><span>${esc(f.title)}</span>
    <select id="client-mode-${key}">${Object.entries(memberModes).map(([k,title])=>`<option value="${k}"${selected(r.mode===k)}>${title}</option>`).join('')}</select></label>
    <label class="field" id="client-input-${key}" hidden><span></span><input id="client-value-${key}" inputmode="decimal" maxlength="14" autocomplete="off" value="${r.value?String(r.value/100).replace('.',','):''}"></label>
    <label class="field member-minutes"><span>Duración (min)</span><input aria-label="Minutos para clientes · ${esc(f.title)}" id="client-length-${key}" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="${f.duration}" value="${r.duration||''}"></label>
    <div class="benefit-final" id="client-total-${key}"></div></div>`;
 }).join('')}
 <label class="benefit-check"><input id="client-brief" type="checkbox" ${minutes?'checked':''}>Ofrecer una llamada breve sin cargo</label>
 <div id="brief-length" hidden>${textinput('client-min','Duración en minutos',`type="number" inputmode="numeric" min="5" max="60" step="1" value="${minutes||15}"`)}
 <p id="brief-note" class="info"></p></div>
 ${button('saveFees','Guardar todos los cambios','primary wide spaced')}
 </section>`;
}
function reviewClientRecords(){
 const list=services.clientStats().review;
 if(!list?.length){draw();toast('Todas las fichas activas tienen los datos necesarios.');return}
 modal('Fichas por revisar','<p class="info">Revisá los datos indicados con la persona antes de corregirlos. Al guardar la ficha, la turnera la vuelve a verificar.</p>'+
   list.map(c=>button('reviewClient','<span><b>'+esc(c.name||'Sin nombre')+'</b><small>Revisar '+esc(c.fields)+'</small></span>'+icon('next',16),'topic found','data-key="'+esc(c.id)+'"')).join('')+
   button('close','Volver a honorarios','soft wide spaced'),'booking-search');
}
async function refreshClients(btn){
 const status=$('#member-status');
 btn.disabled=true;status.textContent='Sincronizando…';
 try{
   const {synced}=await services.online('clientes',{});
   if(!Number.isSafeInteger(synced))throw Error();
   status.textContent=clientCount(services.clientStats(),synced);
 }catch{status.textContent='No se pudo sincronizar. Actualizá el gestor y volvé a intentar.'}
 finally{btn.disabled=false}
}
function charges(){
 if(!pricing)pricing=draft();
 const parent=M.parentFor[feeScope],members=M.feeGroups.find(g=>g[0]===feeScope);
 const rule=feeScope?
  `Complete solo los netos que desee cambiar. Los campos vacíos siguen ${parent?'la tarifa de '+esc(parent):'los honorarios generales'}.`:
  'Indique cuánto desea recibir después de la comisión y su IVA. Elija una rama o un tema para asignarle otros valores.';
 return `<div class="desk-grid settings charges">
 <div class="card"><header><h2>Honorarios por consulta</h2><small id="fee-dirty" hidden>Sin guardar</small></header>
 ${feeWarning()}
 <div class="field fee-selector"><span>Rama o tema</span>${button('chooseFee',`<span>${esc(feeScope||generalLabel)}</span>${icon('down',18)}`,'selectlike','aria-haspopup="dialog"')}</div>
 <p class="info">${rule}</p>
 ${members?`<details class="fee-members"><summary>Temas incluidos${icon('down',15)}</summary><p>${members.slice(1).map(esc).join(' · ')}</p></details>`:''}
 ${pricing.formats.map(feeField).join('')}
 ${feeScope?button('clearScope',parent?'Usar los valores de la rama':'Usar los honorarios generales','text wide','id="reset-scope"'):''}
 <div class="dialog-actions">${button('areas','Temas de consulta','soft')}${button('saveFees','Guardar todos los cambios','primary save-top')}</div></div>
 <div class="column">${clientCard()}<div class="card referral"><h2>Descuento por referido</h2>
 ${textinput('referral','Descuento para quien recibe el enlace (%)',`inputmode="decimal" autocomplete="off" maxlength="6" aria-describedby="referral-help referral-error" value="${String(pricing.referralBps/100).replace('.',',')}"`)}
 <p class="error" aria-live="polite" id="referral-error" hidden>Ingresá de 0 a 100 % con hasta dos decimales.</p>
 <p class="info" id="referral-help">Cada persona puede usar el descuento una sola vez. Quien paga una consulta puede compartir su enlace sin límite. Por cada persona que paga o confirma un turno con el 100 % de descuento, recibe un cupón por lo que abonó en su consulta, sin comisión. Los cupones vencen a los dos meses y se aplican desde Referidos. Con 0 % se desactivan los enlaces.</p>
  <div id="referral-example" aria-live="polite"></div>${button('saveFees','Guardar todos los cambios','primary wide spaced')}</div>
 <div class="card"><h2>Mercado Pago</h2>
 <label class="field"><span>Plazo de acreditación</span><select id="term">${M.amounts.map((x,i)=>`<option value="${i}"${selected(pricing.term===i)}>${x.label} · ${pct(x.bps)} + IVA</option>`).join('')}<option value="4"${selected(pricing.term===4)}>Tarifa personalizada</option></select></label>
 <div class="pair ratepair">${textinput('rate','Comisión (%)',`inputmode="decimal" value="${String(pricing.bps/100).replace('.',',')}"`)}${textinput('vat','IVA (%)',`inputmode="decimal" value="${String(pricing.iva/100).replace('.',',')}"`)}</div>
 <p class="info">La comisión se aplica a todas las ramas. El cálculo excluye retenciones y financiación. Cambiar el plazo aquí solo ajusta el precio de la consulta.</p></div>
 <div class="card receipt-preview"><h2>Detalle del cobro</h2><p class="info">${esc(feeScope||generalLabel)}</p><label class="field"><span>Modalidad</span><select id="demoFormat">${pricing.formats.map((f,i)=>`<option value="${i}"${selected(i===demoMode)}>${f.title}</option>`).join('')}</select></label>
 <div id="simBill"></div><p class="info">Mismo precio final con tarjeta en un pago o dinero en cuenta.</p></div>${button('saveFees','Guardar todos los cambios','primary wide save-bottom')}</div>
 </div>`;
}
function parseValue(text){
 let v=text.trim().replace(/[\s$]/g,'');
 if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(v))v=v.replace(/\./g,'');
 return /^\d{1,8}([.,]\d{1,2})?$/.test(v)?Math.round(Number(v.replace(',','.'))*100):NaN;
}
function recalc(){
 if(!$('#term')||!pricing)return false;
 const temp=structuredClone(pricing);
 function validate(field,ok){
   const key=feeKey(field.id);
   field.setAttribute('aria-invalid',String(!ok));
   if(ok)invalidFees.delete(key);else invalidFees.set(key,field.value);
   return ok;
 }
 temp.term=Number($('#term').value);
 const bps=parseValue($('#rate').value),iva=parseValue($('#vat').value);
 const rateOK=validate($('#rate'),bps>=0&&bps<=5000),vatOK=validate($('#vat'),iva>=0&&iva<=5000);
 if(rateOK)temp.bps=bps;
 if(vatOK)temp.iva=iva;
 const ratesOK=rateOK&&vatOK;
 const discountText=$('#referral').value.trim();
 const referral=Math.round(Number(discountText.replace(',','.'))*100);
 const referralOK=validate($('#referral'),/^\d{1,3}([.,]\d{1,2})?$/.test(discountText)&&M.validReferral(referral));
 $('#referral-error').hidden=referralOK;
 if(referralOK)temp.referralBps=referral;
 let valid=ratesOK&&referralOK;
 const short=$('#client-brief').checked,minuteField=$('#client-min'),minuteCount=Number(minuteField.value);
 $('#brief-length').hidden=!short;minuteField.disabled=!short;
 const briefOK=validate(minuteField,!short||Number.isInteger(minuteCount)&&minuteCount>=5&&minuteCount<=60);
 temp.clients.brief=short?(briefOK?minuteCount:pricing.clients.brief||15):0;
 if(!briefOK)valid=false;
 demoMode=Number($('#demoFormat').value);
 const special={...temp.feesByArea[feeScope]};
 if(feeScope)temp.feesByArea[feeScope]=special;
 temp.formats.forEach((f,i)=>{
   const field=$('#net-'+i),text=field.value.trim(),net=parseValue(text);
   const inherit=!!feeScope&&text==='';
   const amountOK=validate(field,inherit||net>0&&net<=1e9);
   let durationOK=true;
   if(!feeScope){
     const length=$('#length-'+i),value=Number(length.value);
     durationOK=validate(length,Number.isInteger(value)&&value>=5&&value<=300);
     if(amountOK)f.net=net;
     if(durationOK)f.duration=value;
     f.active=$(`[data-act="onFormat"][data-key="${i}"]`).getAttribute('aria-checked')==='true';
   }else if(inherit)delete special[f.key];
   else if(amountOK)special[f.key]=net;
   const ok=amountOK&&durationOK&&ratesOK;
   const p=ok?fee(temp,f,feeScope):null;
   const source=M.feeSource(temp,f.key,feeScope);
   const output=$('#result-'+i);
   if(feeScope)$('#price-'+i).textContent=ok?money(p.total):'—';
   if(!ok){
     valid=false;
     output.innerHTML='<small class="error">'+(!ratesOK?'Ingrese porcentajes de 0 a 50 %.':!amountOK?'Ingrese un neto mayor que cero y de hasta $10.000.000.':'La duración debe ser de 5 a 300 min.')+'</small>';
   }else if(feeScope){
     output.innerHTML='<small>'+esc(!inherit?'Importe propio':source?'Usa la tarifa de '+source:'Usa el honorario general')+'</small>';
   }else output.innerHTML=row('Precio final',money(p.total));
   const key=f.key,mode=$('#client-mode-'+key).value;
   const val=$('#client-value-'+key),wrap=$('#client-input-'+key),result=$('#client-total-'+key);
   const percent=mode==='discount',needed=percent||mode==='fixed'||mode==='net';
   val.disabled=wrap.hidden=!needed;
   if(needed)wrap.querySelector('span').textContent=percent?'Porcentaje (%)':mode==='net'?'Neto ($)':'Precio final ($)';
   const value=needed?parseValue(val.value):0;
   const ruleOK=validate(val,!needed||(percent?/^\d{1,2}([.,]\d{1,2})?$/.test(val.value.trim())&&value>0&&value<10000:value>=100&&value<=1e9));
   const length=$('#client-length-'+key),mins=length.value.trim();
   length.placeholder=String(f.duration);
   const lengthOK=validate(length,!mins||/^\d{1,3}$/.test(mins)&&+mins>=5&&+mins<=300);
   temp.clients[key]={mode,value:ruleOK?value:0,...(lengthOK&&mins?{duration:+mins}:{})};
   if(!ruleOK||!lengthOK)valid=false;
   result.classList.toggle('error',!ruleOK||!lengthOK);
   const specialPrice=ruleOK&&ok?M.clientFee(temp,f,feeScope).total:null;
   result.textContent=!lengthOK?'Ingresá de 5 a 300 minutos o dejá el campo vacío.':!ruleOK?(percent?'Ingresá de 0,01 a 99,99 %. Para 100 % elegí «Sin cargo».':'Ingresá entre $1 y $10.000.000.'):
     !f.active?'Modalidad inactiva':!ok?'—':specialPrice===0?'Sin cargo':'Total '+money(specialPrice)+(mode==='fixed'&&value>specialPrice||mode==='net'&&value>p.net?' · Se conserva la tarifa menor':'');
   if(lengthOK&&ruleOK&&ok&&f.active)result.textContent+=' · '+duration(+mins||f.duration);
   if(key==='call')$('#brief-note').textContent=!briefOK?'Ingresá entre 5 y 60 minutos.':!f.active?'Activá la llamada habitual para ofrecer esta opción.':'Se ofrece además de la llamada habitual. No requiere pago.';
   if(i===demoMode){
     $('#simBill').innerHTML=ok?costRows(p,true):'';
     const show=ok&&referralOK&&referral>0;
     const example=show&&M.linkFee(p,referral);
     $('#referral-example').innerHTML=!show?'':example?
       '<div class="bill">'+row(esc(f.title)+' · Honorarios',money(p.net))+row('Descuento · '+pct(referral),'−'+money(example.netDiscount))+row('Comisión con IVA',money(example.cost))+
        row('Total con descuento',example.total?money(example.total):'Sin cargo','total')+row('Neto estimado',money(example.net))+'</div>':
       '<p class="error">El descuento no se puede aplicar a este importe.</p>';
   }
 });
 if(feeScope){
   if(!Object.keys(special).length)delete temp.feesByArea[feeScope];
   $('#reset-scope').hidden=!temp.feesByArea[feeScope]&&valid;
 }
 pricing=temp;
 $('#fee-dirty').hidden=valid&&!pendingFees();
 return valid;
}
function pendingFees(){
 return !!(invalidFees.size||feeConflicts.size||pricing&&JSON.stringify(pricing)!==JSON.stringify(draft()));
}
function feeSummary(){
 const changes=[];
 const compare=(label,before,after,format=String)=>{
   if(before!==after)changes.push('<li><b>'+esc(label)+'</b><span>'+esc(format(before))+' → '+esc(format(after))+'</span></li>');
 };
 const mode=v=>v.mode==='discount'?pct(v.value)+' de descuento':v.mode==='fixed'?money(v.value)+' final':v.mode==='net'?money(v.value)+' neto':memberModes[v.mode];
 const net=n=>n==null?'Heredado':money(n);
 compare('Plazo de acreditación',state.term,pricing.term,n=>M.amounts[n]?.label||'Personalizado');
 compare('Comisión',state.bps,pricing.bps,pct);
 compare('IVA',state.iva,pricing.iva,pct);
 compare('Descuento por referido',state.referralBps,pricing.referralBps,pct);
 compare('Llamada breve para clientes',state.clients.brief,pricing.clients.brief,n=>n?duration(n):'Desactivada');
 pricing.formats.forEach((f,i)=>{
   const base=state.formats[i],k=f.key;
   compare(f.title,base.active,f.active,v=>v?'Activa':'Desactivada');
   compare(f.title+' · Duración',base.duration,f.duration,duration);
   compare(f.title+' · Neto general',base.net,f.net,money);
   compare(f.title+' · Precio final general',fee(state,base).total,fee(pricing,f).total,money);
   compare(f.title+' · Duración para clientes',state.clients[k].duration,pricing.clients[k].duration,v=>v?duration(v):'General');
   compare(f.title+' · Clientes',mode(state.clients[k]),mode(pricing.clients[k]));
   for(const scope of M.feeScopes){
     const before=state.feesByArea[scope]?.[k],after=pricing.feesByArea[scope]?.[k];
     if(before==null&&after==null)continue;
     compare(scope+' · '+f.title+' · Neto',before,after,net);
     compare(scope+' · '+f.title+' · Precio final',fee(state,base,scope).total,fee(pricing,f,scope).total,money);
   }
 });
 return changes.join('');
}
function saveFees(confirm=false){
 if(!recalc()||invalidFees.size){
   if(confirm)dismiss();
   if(!$('.charges input[aria-invalid=true]')){
     const key=invalidFees.keys().next().value;
     feeScope=key?.includes('|')?key.split('|')[0]:'';
     draw();
   }
   const field=$('.charges input[aria-invalid=true]');
   field?.focus();field?.scrollIntoView({block:'center'});
   return toast('Revise los valores marcados.');
 }
 if(restore()){draw();confirm=false}
 if(feeConflicts.size){
   $('.charges [role="alert"]').scrollIntoView({block:'nearest'});
   return toast('Revise antes los cambios recibidos de otro dispositivo.');
 }
 if(!pricing.formats.some(f=>f.active)){
   if(feeScope){feeScope='';draw()}
   $('[data-act="onFormat"]')?.focus();
   return toast('Deje al menos una modalidad disponible.');
 }
 if(!M.validClients(pricing.clients))return toast('Revisá las tarifas de clientes.');
 if(!M.validFees(pricing.feesByArea))return toast('Revise los importes de las ramas.');
 const summary=feeSummary(),changed=!!summary;
 if(changed&&(!confirm||!sheet.open||feeReview!==summary)){
   feeReview=summary;
   return modal('Revisar honorarios','<p class="info">Se guardarán juntos todos los cambios de Honorarios. Las tarifas heredadas se actualizan con su rama o con el importe general.</p>'+
     '<ul class="fee-summary">'+summary+'</ul>'+
     button('confirmFees','Confirmar y guardar','primary wide spaced')+button('close','Seguir editando','text wide spaced'));
 }
 dismiss();feeReview='';
 Object.assign(state,pricing);
 pricing=null;draw();
 if(!changed){
   if(publication==='failed'||!verified){attempt=0;connect()}
   else toast(publication?'Publicación en curso.':'Los honorarios ya están publicados.');
 }
}
const activeLabel=n=>n+' de '+topicList.length+(n===1?' activo':' activos');
function areaSheet(){
 modal('Temas de consulta',`<p class="info">Al pausar un tema, desaparece de la lista y del buscador. Se conservan los honorarios y los turnos ya tomados.</p>
 <div class="picklist">${M.areas.map(([name,...list])=>`<section><h3>${name}</h3>${list.map(a=>
   `<label class="topic"><span>${esc(a)}</span><input type="checkbox" role="switch" value="${topicList.indexOf(a)}" ${state.disabled.includes(a)?'':'checked'}></label>`
 ).join('')}</section>`).join('')}</div>
 <footer class="topic-save"><span id="area-count" role="status"></span>${button('saveAreas','Guardar temas','primary')}</footer>`,'area-sheet');
 countAreas();
}
function countAreas(){
 const n=$$('.area-sheet .topic input:checked').length;
 $('#area-count').textContent=n?activeLabel(n):'Deje al menos un tema activo.';
 $('[data-act="saveAreas"]').disabled=!n;
}


function actions(act,k,btn){
 switch(act){
 case 'incident':openBooking(k);return;
 case 'searchBooking':lastQuery='';searchBookings();return;
 case 'retrySearch':lookupBookings(true);return;
 case 'searchResult':lastQuery=$('#booking-q').value.trim();openBooking(k);return;
 case 'backSearch':searchBookings(lastQuery);return;
 case 'job':if(k==='texts')showTexts(btn);else operation(k);return;
 case 'opDay':if(changing.day!==k){changing.day=k;changing.start=null;opCalendar(act)}return;
 case 'opTime':changing.start=Number(k);opCalendar(act);return;
 case 'lead':leadSheet();return;
 case 'holidays':holidaySheet();return;
 case 'holidayHours':
   if(!$('[data-act="saveHolidays"]').disabled)return toast('Guarde primero los feriados que modificó.');
   startSchedule(k,true);return;
 case 'saveHolidays':{
   if(restore()){draw();return toast('La disponibilidad cambió. Revise los feriados nuevamente.')}
   for(const c of $$('.holiday-row input'))setHoliday(c.value,c.checked);
   dismiss();draw();return;
 }
 case 'saveLead':{
   const val=$('#lead').value==='-1'?$('#lead-value').value:$('#lead').value;
   if(val===''||!Number.isInteger(+val)||+val<0||+val>8760)return toast('Ingrese horas enteras entre 0 y 8.760.');
   state.notice=state.moveNotice=Number(val);
   dismiss();draw();return;
 }
 case 'sync':refreshMonth(true);return;
 case 'publish':attempt=0;connect();return;
 case 'client':window.open(publicURL+'#vista=gestor','_blank','noopener,noreferrer');return;
 case 'link':copyLink(btn);return;
 case 'connections':showConnections();return;
 case 'checkServices':{
   btn.disabled=true;btn.textContent='Consultando…';
   services.online('monitor',{}).then(monitor=>{
     if(abort.signal.aborted)return;
     connection={...connection,monitor,reminders:monitor.mail?.reminders??connection?.reminders};connectionLabel();
     services.refreshNotices?.();
     if(btn.isConnected&&sheet.open&&!$('[data-key="texts"]:disabled'))connections();
   }).catch(()=>{if(btn.isConnected){btn.disabled=false;btn.textContent='Reintentar';toast('No se pudo consultar el estado.')}});return;
 }
 case 'googleLink':connect('link');return;
 case 'mpSettings':mpSettings();return;
 case 'mpConnect':{
   const token=$('#mpAccess').value,webhook=$('#mpHook').value;
   $('#mpAccess').value='';$('#mpHook').value='';connect('mercadopago',{token,webhook});return;
 }
 case 'refresh':dismiss();connect();refreshMonth(true);return;
 case 'close':dismiss();return;
 case 'prev':case 'next':if(k==='change'){operation(act==='prev'?'opPrev':'opNext');return}day=shift(day,act==='next'?1:-1)+'-01';draw();refreshMonth();return;
 case 'page':
   if(page==='referrals'){clearHistory();resetHistoryScope()}
   if(page==='stats')reports.hide();
   page=k;
   if(page==='stats'){draw(true);reports.reload();return}
   if(page==='referrals'){services.scrollTop();loadHistory();return}
   draw(true);refreshMonth();return;
 case 'historyReload':loadHistory();return;
 case 'historyMore':loadHistory(historyTab,true);return;
 case 'historyTab':
   if(historyScope.booking||k==='emailHistory')resetHistoryScope();
   historyQuery='';historyStatus='';loadHistory(k);return;
 case 'historyAll':resetHistoryScope();loadHistory();return;
 case 'applyCoupon':openCouponUse(Number(k));return;
 case 'historyFees':
   clearHistory();resetHistoryScope();page='fees';draw();$('#referral').focus();$('#referral').scrollIntoView({block:'center'});return;
 case 'historyDetail':openBooking(historyRows[Number(k)].id);return;
 case 'coupon':previewCoupon(Number(k));return;
 case 'today':{
   const today=M.now().slice(0,10);
   day=today;draw();refreshMonth(true);return;
 }
 case 'day':day=k;draw();return;
 case 'event':attendance(Number(k));return;
 case 'face':state.overrides[k]=btn.dataset.face==='true';dismiss();updateBusy();draw();return;

 case 'calendar':services.showDay(day);return;
 case 'checkFormat':preferred=k;draw();return;
 case 'checkAudience':slotAudience=k;draw();return;
 case 'officeHours':hoursKind='office';page='hours';draw(true);return;
 case 'hoursKind':hoursKind=k;draw();return;
 case 'live':
   if(state.live){
     modal('Pausar reservas','<p class="info">Se mantienen los turnos confirmados y la reprogramación sin cargo. Las reservas provisorias ya no podrán confirmarse. Si se acredita un pago en curso, se ofrecerá elegir otro horario.</p>'+
       '<div class="dialog-actions">'+button('close','Volver','soft')+button('pause','Pausar reservas','primary')+'</div>');
     return;
   }
   state.live=true;draw();return;
 case 'pause':state.live=false;dismiss();draw();return;
 case 'custom':startSchedule(k||day,true,btn.dataset.kind||hoursKind);return;
 case 'weekday':startSchedule(Number(k));return;
 case 'addRange':{
   const ranges=scheduleEdit.ranges;
   if(ranges.length>=48)return toast('Se admiten hasta 48 franjas por día.');
   if(ranges.some(r=>!r.every(Number.isFinite)))return toast('Complete las franjas antes de agregar otra.');
   const last=ranges.length?Math.max(...ranges.map(r=>r[1])):0;
   const from=last?(last+60<1440?last+60:last):600;
   ranges.push(from>=1440?[NaN,NaN]:[from,Math.min(from+120,1440)]);
   scheduleSheet();$('.ranges>div:last-child input').focus();return;
 }
 case 'delRange':scheduleEdit.ranges.splice(Number(k),1);scheduleSheet();return;
 case 'clearDay':scheduleEdit.ranges=[];scheduleSheet();return;
 case 'saveRule':saveRule();return;
 case 'restoreDay':{
   if(restore()){draw();return toast('La disponibilidad cambió. Revise las franjas de nuevo.')}
   delete M.hoursFor(state,scheduleEdit.kind).custom[scheduleEdit.key];dismiss();draw();return;
 }
 case 'rules':config();return;
 case 'configSave':state.step=Number($('#spacing').value);state.buffer=Number($('#margin').value);dismiss();draw();return;
 case 'block':case 'special':enterBlock(act==='special');return;
 case 'chooseDate':if(!$('#from').value||!$('#from').checkValidity())return toast('Seleccione una fecha dentro del período disponible.');startSchedule($('#from').value,true);return;
 case 'blockSave':makeBlock();return;
 case 'reopen':reopenSheet(Number(k));return;
 case 'reopenDay':case 'reopenRange':reopen(Number(k),act==='reopenDay');return;
 case 'undoReopen':{
   restore();
   if(!undoBlock||undoBlock.after!==JSON.stringify(state.closed)){draw();return toast('Las fechas ya cambiaron. Revise los bloqueos.')}
   state.closed=undoBlock.before;undoBlock=null;draw();return;
 }
 case 'onFormat':btn.setAttribute('aria-checked',String(btn.getAttribute('aria-checked')!=='true'));recalc();return;
 case 'fullCredit':$('#credit-bps').value='100';$('#credit-bps').focus();return;
 case 'clientRequests':openRequests();return;
 case 'reviewClients':reviewClientRecords();return;
 case 'reviewClient':dismiss();services.showClient(k);return;
 case 'syncClients':refreshClients(btn);return;
 case 'saveFees':saveFees();return;
 case 'confirmFees':saveFees(true);return;
 case 'keepFees':feeConflicts.clear();draw();return;
 case 'useFees':mergeFees(state,true);draw();return;
 case 'chooseFee':feePicker();return;
 case 'setScope':{
   feeScope=M.feeScopes[Number(k)]||'';
   dismiss();draw();$('[data-act="chooseFee"]').focus({preventScroll:true});return;
 }
 case 'clearScope':{
   for(const field of $$('.scoped-fields input'))field.value='';
   recalc();return;
 }
 case 'areas':areaSheet();return;
 case 'saveAreas':{
   const off=$$('.picklist input:not(:checked)').map(c=>topicList[Number(c.value)]);
   if(off.length===topicList.length)return toast('Seleccione al menos un tema.');
   state.disabled=off;dismiss();if(page==='hours')draw();return;
 }
 }
}
light.addEventListener('click',event=>{
 const btn=event.target.closest('button[data-act]');
 if(!btn||btn.disabled||saving)return;
 actions(btn.dataset.act,btn.dataset.key,btn);
 persist();
});
sheet.addEventListener('click',e=>{if(e.target===sheet){const b=sheet.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dismiss()}});
light.addEventListener('input',e=>{
 const el=e.target,id=el.id;
 if(id==='cancel-ack')$('[data-key="cancelOffice"]').disabled=!el.checked;
 if(el.dataset.idx!==undefined){
   const pos=Number(el.dataset.pos),n=el.value?minutes(el.value):NaN;
   scheduleEdit.ranges[+el.dataset.idx][pos]=pos===1&&n===0?1440:n;
   $('#range-error').hidden=true;
 }
 if(id==='from'&&$('#until')&&el.value>$('#until').value)$('#until').value=el.value;
 if(el.matches('.holiday-row input'))countHolidays();
 else if(el.matches('.area-sheet .topic input'))countAreas();
 if(id==='search-fees')filterFees(el.value);
 if(id==='coupon-search'||id==='coupon-status')filterHistory();
 if(id==='booking-q')lookupBookings();
 if(id==='term'&&Number(el.value)<4)$('#rate').value=String(M.amounts[Number(el.value)].bps/100).replace('.',',');
 if(id==='rate')$('#term').value=4;
 if(/^net-/.test(id))$('#demoFormat').value=id.slice(4);
 if(id.startsWith('client-mode-'))$('#client-value-'+id.slice('client-mode-'.length)).value='';
 if(el.closest('.charges'))recalc();
});
light.addEventListener('keydown',e=>{
 if(e.target.id==='booking-q'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();lookupBookings(true)}
});
light.addEventListener('focusout',e=>{
 const input=e.target;
 if(!input.id?.startsWith('net-'))return;
 const cents=parseValue(input.value);
 if(cents>0&&cents<=1e9)input.value=money(cents).slice(1);
});

const refreshTimer=setInterval(()=>{refreshMonth();refreshConnections()},60000);
const auto=()=>{refreshMonth(true);retryPublication();refreshConnections()};
for(const [target,name] of [[window,'online'],[window,'focus'],[document,'visibilitychange']]){
 target.addEventListener(name,auto,{signal:abort.signal});
}
return {
 openBooking,
 showBenefits,
 openConnections:showConnections,
 openRequests,
 show(){restore();draw();connect();if(page==='stats')reports.reload();else if(page==='referrals')loadHistory();else refreshMonth(true)},
 refreshHistory(){if(page==='referrals'&&!host.hidden&&!sheet.open)loadHistory();else if(page==='fees')refreshClientCount()},
 hide(){
   reports?.hide();clearHistory();resetHistoryScope();linkRequest++;clearTimeout(linkTimer);
   const link=$('[data-act="link"]');if(link)link.innerHTML=icon('link');
   dialogSeq++;searchSeq++;clearTimeout(searchTimer);lastQuery='';activeTurn=null;changing=null;dismiss();clearTimeout(toastTimer);root.append($('#notice'));
   app.replaceChildren();sheet.replaceChildren();
   monthRequest?.abort();requested++;monthKey='';loading=false;state.loaded='';state.busy=[];raw=[];
 },
 update(){
   const field=light.activeElement;
   const focus=field?.matches('.charges input,.charges select')&&{
     id:field.id,value:field.value,start:field.selectionStart,end:field.selectionEnd
   };
   restore();
   if(host.hidden)return;
   draw();
   if(focus){
     const el=$('#'+focus.id);
     if(el){
       el.focus({preventScroll:true});
       if(focus.start!=null){
         const parse=focus.id.startsWith('length-')?Number:parseValue;
         if(parse(focus.value)===parse(el.value))el.value=focus.value;
         el.setSelectionRange(focus.start,focus.end);
       }
     }
   }
   connect();if(page==='stats')reports.reload();else if(page==='referrals')loadHistory();else refreshMonth(true);
 },
 get unsaved(){return saving||pendingFees()},
 editing(){return sheet.open||saving},
 closeTop(){
   if(sheet.open){dismiss();return true}
   return false;
 },
 reset(){this.hide();observer.disconnect();abort.abort();clearTimeout(retryTimer);clearInterval(refreshTimer);light.replaceChildren()}
};

};
