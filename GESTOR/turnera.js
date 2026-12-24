'use strict';
window.mountCyATurnera=function(host,services){

const light=host.shadowRoot||host.attachShadow({mode:'open'});
light.innerHTML=`<link rel="stylesheet" href="./turnera.css?v=tu17"><div id="turnera-root"><div id="app"></div><dialog id="sheet" aria-labelledby="sheet-title"></dialog><div role="status" id="notice" hidden></div></div>`;
const M=CyATurneraModelo, $=s=>light.querySelector(s), $$=s=>[...light.querySelectorAll(s)];
const root=$('#turnera-root'), abort=new AbortController();
const syncTheme=()=>root.dataset.theme=document.documentElement.dataset.theme;
const observer=new MutationObserver(syncTheme);
observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});syncTheme();

const {money,time,minutes,pad,fee,longDay,shift,fullMonth,week,monthDays,first,slots,intervals,makeBooking}=M;
const app=$('#app'), sheet=$('#sheet');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 person:'<circle cx="12" cy="7.5" r="4"/><path d="M4.5 21v-2c0-3.5 3.5-5 7.5-5s7.5 1.5 7.5 5v2z"/>',
 panel:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16M3 9h6"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 moon:'<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.7V12l3.5 2"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 down:'<path d="m6.5 9 5.5 5.5L17.5 9"/>',
 prev:'<path d="m14.5 5-7 7 7 7"/>',next:'<path d="m9.5 5 7 7-7 7"/>',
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
function landmark(region){
  const path=region==='CABA'?
  '<path d="M2 42h52M19 42v-3h18v3M22 39v-3h12v3M24 36l1.8-28 2.2-6 2.2 6L32 36M25.8 8h4.4M28 8v28M4 42V27h7v3h6v6m22 1V26h4V15h7v10h3v17M8 32h.2M8 36h.2M47 20h.2M47 24h.2M12 27V17h6v7m-3-7v-4M44 32h5m-5 4h5"/>':
  '<path d="M2 42h52M4 42V23h48v19M2 23l11-5h8m14 0h8l11 5M20 23v-3l8-4 8 4v3M23 18v-6h10v6m-12-6h14M23 12c0-5 2-6 5-9 3 3 5 4 5 9M28 3V1M4 33h48M9 42v-4a2.5 2.5 0 0 1 5 0v4m3 0v-4a2.5 2.5 0 0 1 5 0v4m3 0v-4a3 3 0 0 1 6 0v4m3 0v-4a2.5 2.5 0 0 1 5 0v4m3 0v-4a2.5 2.5 0 0 1 5 0v4M10 27v3m7-3v3m7-3v3m8-3v3m7-3v3m7-3v3"/>';
  return `<svg aria-hidden="true" viewBox="0 0 56 46" width="52" height="44" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">${path}</svg>`;
}
const selected=v=>v?' selected':'', disabled=v=>v?' disabled':'';
const button=(act,label,classes='text',attr='')=>`<button type="button" class="${classes}" data-act="${act}" ${attr}>${label}</button>`;
const tool=(act,symbol,label,attrs='')=>button(act,icon(symbol),'tool',`aria-label="${label}" title="${label}" ${attrs}`);
const radio=active=>`<span class="radio${active?' on':''}" aria-hidden="true"></span>`;
const pct=bps=>(bps/100).toLocaleString('es-AR',{maximumFractionDigits:2})+' %';
const topicList=M.areas.flatMap(group=>group.slice(1));
const dayText=(day,start,duration)=>`${longDay(day)} · ${time(start)} a ${time(start+duration)} h`;
const textinput=(key,label,attrs='')=>`<label class="field"><span>${label}</span><input id="${key}" ${attrs}></label>`;
const row=(left,right,more='')=>`<div class="row ${more}"><span>${left}</span><strong>${right}</strong></div>`;
const emptyPerson=()=>({region:'',town:'',area:'',name:'',phone:'',email:'',summary:''});
const blank=()=>({step:0,p:emptyPerson(),key:'',day:'',ym:day.slice(0,7),t:null,hold:null,confirmed:null,method:'app',pay:'',error:''});

let state=M.restore(services.load()),day=M.now().slice(0,10),form=blank(),view='gestor',page='agenda';
let seq=0,toastTimer,pricing=null,scheduleEdit=null,chosenAreas=[],saving=false;
let monthKey='',requested=0,refreshed=0,loading=false,failure=false,raw=[],preferred='call';
let committed=JSON.stringify(M.preferences(state));
const format=()=>state.formats.find(f=>f.key===form.key);
function updateBusy(){
 state.busy=raw.map(e=>({...e,face:state.overrides[e.id]??e.face}));
}
function statusText(){
 if(failure)return `<div class="sync error" role="alert">No se pudieron leer las agendas. ${button('sync','Reintentar')}</div>`;
 if(loading&&!state.loaded)return '<p class="sync" role="status">Consultando las agendas…</p>';
 return '';
}
function visibleMonth(){
 if(view==='client')return form.ym;
 return day.slice(0,7);
}
async function refreshMonth(force=false){
 if(host.hidden||abort.signal.aborted||document.hidden||view==='gestor'&&page!=='agenda')return;
 const month=visibleMonth();
 if(month===monthKey&&(loading||!force&&Date.now()-refreshed<60000))return;
 const token=++requested;
 if(month!==monthKey||failure){state.loaded='';state.busy=[];raw=[]}
 loading=true;failure=false;monthKey=month;
 if(!state.loaded&&(view==='gestor'||form.step===2))draw();
 try{
   const rows=await services.agenda(month);
   if(token!==requested||abort.signal.aborted)return;
   raw=M.agendaRows(month,rows);
   state.loaded=month;updateBusy();
 }catch{
   if(token!==requested||abort.signal.aborted)return;
   failure=true;state.loaded='';state.busy=[];raw=[];
 }finally{
   if(token===requested&&!abort.signal.aborted){
     loading=false;refreshed=Date.now();
     if(!host.hidden&&visibleMonth()===month){
       if(view==='gestor'&&page==='agenda')draw();
       if(view==='client'&&form.step===2){
         if(!form.day||!slots(state,form.day,format()).length){
           form.day=first(state,format(),form.ym)?.day||'';form.t=null;
         }else if(!slots(state,form.day,format()).includes(form.t))form.t=null;
         draw();
       }
     }
   }
 }
}
function restore(){
 const fresh=M.restore(services.load());
 if(JSON.stringify(M.preferences(fresh))!==committed){
   pricing=null;state=fresh;committed=JSON.stringify(M.preferences(fresh));monthKey='';
   dismiss();view='gestor';form=blank();
 }
}
async function persist(){
 const settings=M.preferences(state),after=JSON.stringify(settings);
 if(after===committed||saving)return;
 saving=true;host.inert=true;
 let saved=false;
 try{saved=await services.save(settings)}catch{}finally{saving=false;host.inert=false}
 if(abort.signal.aborted)return;
 if(saved){committed=after;toast('Configuración guardada.')}
 else{
   const loaded=state.loaded;
   state=M.restore(JSON.parse(committed));state.loaded=loaded;updateBusy();pricing=null;
   draw();toast('No se guardaron los cambios. Revise la conexión o vuelva a abrir el gestor.');
 }
}
const enabledTopic=a=>topicList.includes(a)&&!state.disabled.includes(a);
const titles=['Consulta','Modalidad','Fecha y hora','Datos personales','Pago'];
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
sheet.addEventListener('close',()=>{if(!abort.signal.aborted)root.append($('#notice'))});
function dismiss(){if(sheet.open)sheet.close()}
function draw(top=false){
 $('#notice').hidden=true;
 root.dataset.view=view;
 app.innerHTML=view==='client'?client():gestor();
 if(view==='gestor'&&page==='fees')recalc();
 if(top){services.scrollTop();app.querySelector('h1,h2')?.focus({preventScroll:true})}
 tick();
}
function next(n){
 form.step=n;form.error='';
 draw(true);
}
function fail(text,selector){
 const el=$('#err');
 if(el){el.textContent=text;el.hidden=false;el.scrollIntoView({block:'nearest'})}
 else toast(text);
 $(selector)?.setAttribute('aria-invalid','true');
 $(selector)?.focus({preventScroll:true});
}
function miniDate(d){
 return `<div class="tear"><span>${M.months[Number(d.slice(5,7))-1].slice(0,3)}</span><b>${Number(d.slice(-2))}</b></div>`;
}
function progress(n){
 return `<div class="progress"><div><b>${titles[n]}</b><span>Paso ${n+1} de 5</span></div><div class="tracks" role="progressbar" aria-label="Reserva" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${n+1}">${titles.map((_,i)=>`<i class="${n>=i?'filled':''}"></i>`).join('')}</div></div>`;
}
function bottom(label,action='continue',cls=''){
 return `<div class="action-zone"><p id="err" class="error" role="alert" hidden></p><div class="actions">${form.step>0&&form.pay!=='pending'?button('back','Volver','back'):''}${button(action,label,'primary grow '+cls)}</div></div>`;
}
function client(){
 const n=form.step;
 const off=(!state.live||!topicList.some(enabledTopic))&&!form.confirmed&&!form.hold;
 const fields=off?`<div class="centered">${icon('calendar',34)}<h2>Reservas en pausa</h2><p>Por el momento no hay turnos habilitados para reservar en línea.</p></div>`:[topicScreen,formatsScreen,datesScreen,dataScreen,orderScreen,success][n]();
 return `<div class="book"><div class="preview-head">${button('gestor','Volver a Turnera','soft')}<small>Vista previa · Sin cobros reales</small></div><div class="paper stage-${n}"><section class="wizard">${n<5&&!off?progress(n):''}<div class="step">${fields}</div></section></div>
 <div class="under">${button('faq',icon('question',18)+'Preguntas frecuentes')}${!off&&n<4?button('sample',icon('ticket',18)+'Ver ticket de ejemplo'):button('restart','Nueva consulta','text',disabled(form.pay==='pending'))}</div>
 </div>`;
}
function topicScreen(){
 const p=form.p;
 return `<h2>¿Dónde vive?</h2>
 <div class="locations" role="group" aria-label="Lugar de residencia">${[['CABA','Capital Federal'],['PBA','Provincia de Buenos Aires']].map(([id,name])=>button('zone',radio(p.region===id)+landmark(id)+`<span>${name}</span>`,'location',`data-key="${id}" aria-pressed="${id===p.region}"`)).join('')}</div>
 ${p.region==='PBA'?textinput('town','Localidad',`placeholder="Escriba su localidad" autocomplete="off" value="${esc(p.town)}"`):''}
 <label class="field" for="area"><span>Tema de la consulta</span></label>
 ${button('topic',`<span>${esc(p.area)||'Seleccione un tema'}</span>${icon('down')}`,'selectlike'+(!p.area?' muted':''),'id="area" aria-haspopup="dialog"')}
 ${bottom('Continuar')}`;
}
function topicSheet(){
 modal('Tema de la consulta',`<label class="search">${icon('search')}<input id="find" type="search" placeholder="Buscar un tema" aria-label="Buscar un tema" autocomplete="off"></label><div class="picklist">${M.areas.map(([group,...areas])=>`<section><h3>${group}</h3>${areas.filter(enabledTopic).map(a=>button('pick',a+radio(form.p.area===a),'topic',`data-key="${topicList.indexOf(a)}" aria-pressed="${form.p.area===a}"`)).join('')}</section>`).join('')}<p id="miss" hidden>Sin coincidencias. Pruebe con otra palabra.</p></div>`,'topic-sheet');
 filterTopics('');
}
function filterTopics(text){
 const same=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 let found=0;
 $$('.picklist section').forEach(g=>{
   const buttons=[...g.querySelectorAll('button')];
   buttons.forEach(b=>{b.hidden=!same(g.querySelector('h3').textContent+' '+b.textContent).includes(same(text.trim()));found+=!b.hidden});
   g.hidden=buttons.every(b=>b.hidden);
 });
 $('#miss').hidden=!!found;
}
function formatsScreen(){
 return `<h2>Elija la modalidad</h2><p class="intro">Los precios ya incluyen la comisión de Mercado Pago.</p>
 <div class="modes">${state.formats.filter(f=>f.active).map(f=>{
  const on=f.key===form.key;
  return button('format',`${icon(f.icon,23)}<span><b>${f.title}</b><small>${f.duration} min<span class="via"> · ${f.via}</span></small></span><strong>${money(fee(state,f).total)}</strong>${radio(on)}`,'mode',`data-key="${f.key}" aria-pressed="${on}"`);
 }).join('')}</div>${bottom('Elegir día y hora')}`;
}
function monthNav(ym,kind,min=state.from.slice(0,7),max=state.until.slice(0,7)){
 return `<div class="month-nav"><h3>${fullMonth(ym)}</h3><div>${tool('prev','prev','Mes anterior',`data-key="${kind}"${disabled(ym<=min)}`)}${tool('next','next','Mes siguiente',`data-key="${kind}"${disabled(ym>=max)}`)}</div></div>`;
}
function picker(ym,picked,fmt,kind){
 const days=monthDays(ym),offset=week(days[0]);
 const ok=days.map(d=>!!slots(state,d,fmt).length);
 return `<div class="picker">${monthNav(ym,kind)}<div class="cal-grid">${M.names.map(n=>`<b>${n.slice(0,2)}</b>`).join('')}${'<span></span>'.repeat(offset)}${days.map((d,i)=>button('pickday',String(i+1),'calday',`data-key="${d}" data-kind="${kind}" aria-label="${longDay(d)}" aria-pressed="${d===picked}"${disabled(!ok[i])}`)).join('')}</div>
 ${!state.loaded?statusText():!ok.some(Boolean)?'<p class="muted">No hay horarios disponibles este mes.</p>':''}</div>`;
}
function times(day,t,f,kind){
 if(!day)return '';
 const free=slots(state,day,f);
 return `<div class="times"><h3>${longDay(day)}</h3>
 <div class="timeslots">${free.map(v=>button('hour',time(v),'slot',`data-key="${v}" data-kind="${kind}" aria-label="${time(v)} a ${time(v+f.duration)}" aria-pressed="${v===t}"`)).join('')||'<p class="muted">Sin turnos disponibles.</p>'}</div>
 <p class="localtime">${icon('clock',15)}${t!=null?`${time(t)} a ${time(t+f.duration)} h`:`${f.duration} minutos`} · Hora argentina</p></div>`;
}
function datesScreen(){
 const f=format();
 return `${picker(form.ym,form.day,f,'client')}${times(form.day,form.t,f,'client')}${bottom('Continuar')}`;
}
function dataScreen(){
 const p=form.p;
 return `<h2>Sus datos</h2><p class="intro recap">${dayText(form.day,form.t,format().duration)}</p>
 ${textinput('name','Nombre y apellido',`placeholder="Nombre completo" autocomplete="off" value="${esc(p.name)}"`)}
 <div class="pair">${textinput('phone','WhatsApp',`type="tel" autocomplete="off" placeholder="11 1234 5678" value="${esc(p.phone)}"`)}
 ${textinput('email','Correo electrónico',`type="email" autocomplete="off" placeholder="nombre@correo.com" value="${esc(p.email)}"`)}</div>
 <label class="field"><span>Cuéntenos sobre su consulta</span><textarea id="summary" rows="4" placeholder="¿Qué ocurrió y en qué podemos ayudarle?" maxlength="5000">${esc(p.summary)}</textarea></label>
 <div class="subfield"><small>Use datos ficticios en esta prueba.</small><small id="counter">${p.summary.length.toLocaleString('es-AR')} / 5.000</small></div>
 ${bottom('Revisar y pagar')}`;
}

function costRows(p,admin=false){
 return `<div class="bill">${row(admin?'Neto deseado':'Honorarios',money(p.net))}
 ${row('Comisión de Mercado Pago<small>IVA incluido</small>',money(p.cost))}
 ${row(admin?'Precio final':'Total a pagar',money(p.total),'total')}</div>`;
}
function ticket(b){
 return `<article class="ticket">
 <div class="ticket-face"><div class="ticket-heading">${icon(b.format.icon,22)}<strong>${b.format.title}</strong></div>
 <p>Asesoría jurídica · ${esc(b.person.area)}</p>
 <div class="ticket-date">${longDay(b.day)} de ${b.day.slice(0,4)}<br>${time(b.start)} a ${time(b.end)} h${b.format.key==='video'?' · Google Meet':''}</div></div>
 <div class="perforation"></div>${costRows(b.payment)}</article>`;
}
function orderScreen(){
 const h=form.hold;
 if(!h)return `<div class="centered">${icon('clock',35)}<h2>El plazo terminó</h2><p>El horario se liberó. Puede elegir otro turno sin volver a completar sus datos.</p>${button('retryTime','Volver a los horarios','primary')}</div>`;
 if(form.pay==='pending')return `<div class="centered"><div class="status-symbol">${icon('clock',32)}</div><h2>Pago en revisión</h2><p>Su horario sigue reservado mientras Mercado Pago procesa el pago. Evite volver a pagar.</p>${ticket(h.b)}${button('approve','Simular aprobación','primary')}${button('decline','Simular rechazo')}</div>`;
 return `<div class="count">${icon('clock',18)}<span>Tiempo para pagar</span><b data-clock>10:00</b></div>${ticket(h.b)}
 ${form.pay==='declined'?'<p role="alert" class="error">El pago de prueba fue rechazado. Puede volver a intentarlo.</p>':''}
 ${bottom('Pagar con Mercado Pago','pay','checkout')}`;
}
function mockCheckout(){
 const b=form.hold.b;
 modal('Mercado Pago',`<div class="sandbox"><small>Simulación de Checkout Pro</small><strong>${money(b.payment.total)}</strong><p>Cárdenas y Asociados</p></div>
 <div class="modes">${[['app','mobile','App de Mercado Pago','Dinero en cuenta o tarjeta guardada'],['card','card','Tarjeta de crédito o débito','Como invitado, en un pago']].map(([key,i,name,caption])=>button('method',icon(i,22)+`<span><b>${name}</b><small>${caption}</small></span>`+radio(form.method===key),'mode',`data-key="${key}" aria-pressed="${form.method===key}"`)).join('')}</div>
 <p class="info">Esta vista solo simula el pago. No solicita datos de tarjeta ni abre una cuenta real.</p>
 ${button('approve','Simular pago aprobado','primary checkout wide')}
 <div class="sim-actions">${button('pending','Pago pendiente')}${button('decline','Pago rechazado')}</div>
 <div class="localtime">${icon('clock',15)} Tiempo restante <span data-clock></span></div>`,'pay-sheet');
 tick();
}
function success(){
 const b=form.confirmed;
 const extra=b.format.key==='video'?'La invitación por correo incluirá el enlace de Google Meet.':b.format.key==='office'?'La invitación por correo incluirá la dirección del estudio.':'El estudio se comunicará al número de WhatsApp indicado.';
 return `<div class="centered done"><div class="status-symbol">${icon('tick',32)}</div><h2>Pago aprobado</h2>
 <p>Su turno quedó reservado. No necesita enviar un comprobante por WhatsApp.</p>
 <div class="small-card">${row('Turno de prueba','CyA-'+b.id)}${row(b.format.title,money(b.payment.total))}<div class="stamp">${longDay(b.day)}<br>${time(b.start)} a ${time(b.end)} h</div></div>
 <p>${extra}</p>
 ${button('invite',icon('calendar')+'Ver invitación de ejemplo','primary wide')}
 <small>Simulación completada. No se envió ningún correo.</small></div>`;
}
function invitation(b){
 const event=M.invitation(b);
 modal('Google Calendar',`<p class="info">Vista previa del evento en el calendario del estudio.</p>
 <div class="invite-head">${miniDate(b.day)}<div><h3>${esc(event.title)}</h3><p>${dayText(b.day,b.start,b.format.duration)}</p></div></div>
 <div class="invite-lines"><div>${icon('calendar')}Estudio</div><div>${icon(b.format.icon)}${esc(event.where)}</div><div>${icon('mail')}${esc(event.guest)}</div></div>
 <p class="info">${b.format.key==='video'?'Se generará un enlace individual de Meet al conectar Google Calendar. ':''}El relato de la consulta queda en el gestor.</p>${button('close','Listo','primary wide')}`);
}
function faq(){
 const faq=[
  ['¿Cuándo queda reservado el turno?','Cuando Mercado Pago aprueba el pago. No hace falta enviar un comprobante ni esperar una respuesta por WhatsApp.'],
  ['¿Cuánto tiempo tengo para pagar?','Al llegar al resumen, el horario se guarda durante diez minutos. Si vence el plazo sin iniciar el pago, puede volver a elegir un horario. Si el pago figura en revisión, espere el resultado antes de intentarlo de nuevo.'],
  ['¿Qué incluye el precio?','El total que se muestra al elegir una modalidad incluye los honorarios y la comisión estimada de Mercado Pago con IVA. El monto es el mismo con saldo o tarjeta en un pago.'],
  ['¿Necesito una cuenta de Mercado Pago?','Puede pagar desde su cuenta o utilizar una tarjeta como invitado, según las opciones que habilite Mercado Pago.'],
  ['¿Cómo accedo a la videollamada?','Recibirá la invitación de Google Meet en el correo que indique al reservar. Revise también la carpeta de correo no deseado.'],
  ['¿Cómo cambio el día o la hora?','Comuníquese con el estudio por WhatsApp e indique su nombre y el número de turno.']
 ];
 modal('Preguntas frecuentes',faq.map(([title,a])=>`<details><summary>${title}${icon('down',17)}</summary><p>${a}</p></details>`).join(''));
}
function ensureDate(init=false){
 const f=format();
 if(!f)return;
 if(init||!form.day||!slots(state,form.day,f).length){
   const choice=first(state,f,form.ym);
   form.day=choice?.day||'';form.ym=form.day.slice(0,7)||form.ym;form.t=null;
 }else if(!slots(state,form.day,f).includes(form.t))form.t=null;
}
function hold(){
 const f=format();
 if(!enabledTopic(form.p.area)||!f?.active||!state.live)return next(0);
 if(!slots(state,form.day,f).includes(form.t)){
   ensureDate();next(2);refreshMonth();toast('Ese horario ya no está disponible. Elija otro.');return;
 }
 form.hold={end:Date.now()+600000,b:makeBooking(state,form.p,f,form.day,form.t,++seq)};
 form.pay='';next(4);
}
function tick(){
 const h=form.hold;
 if(!h||form.pay==='pending')return;
 const secs=Math.max(0,Math.ceil((h.end-Date.now())/1000));
 $$('[data-clock]').forEach(clock=>clock.textContent=pad(Math.floor(secs/60))+':'+pad(secs%60));
 if(!secs){
   form.hold=null;form.t=null;form.pay='';
   if(view==='client'){dismiss();draw()}
   else if(page==='agenda'&&!sheet.open)draw();
 }
}
function approve(){
 tick();if(!form.hold)return;
 const b=form.hold.b;
 dismiss();
 if(!slots(state,b.day,b.format).includes(b.start)){form.hold=null;form.t=null;ensureDate();next(2);toast('El horario ya no está disponible.');return}
 form.confirmed=b;form.hold=null;form.pay='approved';next(5);
}
function advance(){
 const p=form.p;
 if(form.step===0){
   if(!p.region)return fail('Seleccione Capital Federal o Provincia de Buenos Aires.','.location');
   if(p.region==='PBA'&&!p.town.trim())return fail('Indique su localidad.','#town');
   if(!enabledTopic(p.area))return fail('Seleccione el tema de la consulta.','#area');
   next(1);
 }else if(form.step===1){
   if(!format()?.active)return fail('Seleccione una modalidad con turnos disponibles.','.mode:not(:disabled)');
   ensureDate();next(2);refreshMonth();
 }else if(form.step===2){
   if(form.t===null)return fail('Seleccione un horario.','.slot');
   next(3);
 }else if(form.step===3){
   if(!p.name.trim())return fail('Indique su nombre y apellido.','#name');
   if(!/^[+\d\s().-]+$/.test(p.phone)||!/^\d{8,15}$/.test(p.phone.replace(/\D/g,'')))return fail('Revise el número de WhatsApp.','#phone');
   if(!p.email.trim()||!$('#email').checkValidity()||!/\S+@\S+\.\S+/.test(p.email))return fail('Revise su correo electrónico.','#email');
   if(!p.summary.trim())return fail('Cuéntenos el motivo de la consulta.','#summary');
   hold();
 }
}
function sample(f=state.formats.find(f=>f.key==='video')){
 if(!state.loaded)return toast(failure?'No se pudieron leer las agendas.':'Consultando horarios. Vuelva a probar en unos segundos.');
 if(!f?.active||!first(state,f))f=state.formats.find(x=>x.active&&first(state,x));
 const area=topicList.find(enabledTopic);
 if(!f||!area)return toast('No hay turnos habilitados para mostrar.');
 if(form.hold&&form.pay==='pending')return toast('Termine la simulación de pago pendiente.');
 const date=first(state,f);
 form={...blank(),key:f.key,day:date.day,ym:date.day.slice(0,7),t:date.t,p:{name:'Valentina Costa',region:'CABA',area,phone:'11 0000 0000',email:'valentina@example.com',town:'',summary:'Necesito asesoramiento sobre los pasos a seguir.'}};
 view='client';hold();
}

function gestor(){
 const tabs=[['agenda','Calendario'],['hours','Disponibilidad'],['fees','Honorarios']];
 const tabsHTML=tabs.map(([id,label])=>button('page',label,'',`data-key="${id}" aria-pressed="${page===id}"`)).join('');
 return `<div class="desk"><div class="desk-head"><div class="seg desk-tabs">${tabsHTML}</div>
 <div class="desk-actions">${button('client',icon('person',18)+'Vista del cliente','soft')}${tool('link','link','Enlace para clientes')}</div></div>
 <section class="workspace">${page==='agenda'?agenda():page==='hours'?availability():charges()}</section></div>`;
}
function diary(d){return state.busy.filter(x=>x.day===d).sort((a,b)=>a.start-b.start)}
function agenda(){
 const ym=day.slice(0,7),days=monthDays(ym),entries=diary(day),closed=!intervals(state,day).length;
 const grid=days.map((d,i)=>{
   const list=diary(d),closed=!intervals(state,d).length;
   const items=list.slice(0,2).map(x=>`<span class="snippet busy" title="${esc(x.origin)}">${x.all?'Todo el día':time(x.start)}<span class="source"> ${esc(x.origin)}</span></span>`).join('');
   const dots=list.slice(0,3).map(()=>'<i></i>').join('');
   return button('day',`<span class="num">${i+1}</span><div class="snips">${items}${list.length>2?`<small>+${list.length-2} más</small>`:''}</div><div class="dots">${dots}</div>`,'cell'+(closed?' closed':''),`data-key="${d}" aria-pressed="${d===day}" aria-label="${longDay(d)} · ${list.length} eventos${closed?' · cerrado':''}"`);
 }).join('');
 const f=state.formats.find(x=>x.key===preferred&&x.active)||state.formats.find(x=>x.active);
 const free=slots(state,day,f);
 const open=state.loaded===ym&&!closed&&state.live;
 const status=closed?'Sin atención':!state.live?'Disponibilidad en pausa':intervals(state,day).map(r=>r.map(time).join(' a ')+' h').join(' · ');
 const bookings=open?`<div class="slotlist"><h3>Horarios disponibles</h3>
 <div class="seg format-tabs">${state.formats.filter(x=>x.active).map(x=>button('checkFormat',x.title,'',`data-key="${x.key}" aria-pressed="${f===x}"`)).join('')}</div>
 ${free.length?`<div class="timeslots">${free.map(t=>`<span title="${time(t)} a ${time(t+f.duration)}">${time(t)}</span>`).join('')}</div><small>${duration(f.duration)} por consulta</small>`:'<p class="info">Sin horarios libres para este día.</p>'}</div>`:'';
 return `<div class="desk-grid"><div class="card month">${monthNav(ym,'agenda')}
 <div class="big-grid">${M.names.map(n=>`<b>${n.slice(0,3)}</b>`).join('')}${'<div class="cell"></div>'.repeat(week(days[0]))}${grid}${'<div class="cell"></div>'.repeat(6-week(days.at(-1)))}</div>
 <div class="legend"><span><i class="busy"></i>Compromisos</span><span><i class="none"></i>Sin atención</span></div></div>
 <aside class="card day"><header><h2>${longDay(day)}</h2>${tool('custom','edit','Editar horarios del día')}</header>
 <p class="info">${status}</p>${statusText()}${bookings}
 ${entries.length?`<div class="day-list"><h3>Compromisos</h3>${entries.map(eventRow).join('')}</div>`:''}
 ${button('calendar',icon('calendar',16)+'Ver en Calendario','soft wide spaced')}
 </aside></div>`;
}
function eventRow(x){
 const when=`<span class="event-time">${x.all?'Todo<small>el día</small>':time(x.start)+`<small>${time(x.end)}</small>`}</span>`;
 const margin=x.face&&state.buffer?`<small>Bloqueado de ${time(Math.max(0,x.start-state.buffer))} a ${time(Math.min(1440,x.end+state.buffer))} h</small>`:'';
 const content=when+`<div><b>${esc(x.title)}</b><small>${esc(x.origin)}${x.face?' · Presencial':''}</small>${margin}</div>`+icon(x.face?'building':'calendar',18);
 return x.all?`<div class="event busy">${content}</div>`:button('event',content,'event busy',`data-key="${state.busy.indexOf(x)}"`);
}
function attendance(i){
 const x=state.busy[i];
 if(!x)return;
 modal('Compromiso',`<h3 class="person">${esc(x.title)}</h3><p class="info">${esc(x.origin)} · ${time(x.start)} a ${time(x.end)} h</p>
 <p class="info">El margen para traslados se aplica solo en la turnera. El evento original se conserva.</p>
 ${button('face',x.face?'Quitar margen presencial':'Marcar como presencial','primary wide',`data-key="${esc(x.id)}" data-face="${!x.face}"`)}`);
}
function share(){
 modal('Enlace para clientes',`<p class="info">La página de reservas está en preparación. El enlace se podrá compartir cuando esté habilitado el cobro.</p>
 ${button('client','Ver página del cliente','primary wide')}`);
}
const duration=m=>!m?'Sin margen':m%60?m+' min':m/60+' h';
const spans=rs=>rs.length?rs.map(r=>'<i>'+r.map(time).join(' – ')+'</i>').join(' '):'Sin atención';
const asDMY=d=>d.split('-').reverse().join('/');
function availability(){
 return `<div class="desk-grid settings"><div class="card"><header><h2>Semana habitual</h2>${tool('rules','sliders','Configurar intervalos y margen')}</header>
 <p class="info">Seleccione un día para ajustar sus franjas horarias.</p><div class="settings-list">
 ${state.rules.map((r,i)=>button('weekday',`<b>${M.names[i]}</b><span class="${r.length?'':'muted'}">${spans(r)}</span>${icon('edit',16)}`,'setting',`data-key="${i}"`)).join('')}</div>
 ${button('rules',icon('sliders',17)+'Intervalos y traslados','soft wide')}
 </div><div class="column">
 <div class="card"><header><h2>Ofrecer horarios</h2>${button('live','<i></i>','switch',`role="switch" aria-label="Recibir turnos" aria-checked="${state.live}"`)}</header>
 <p class="info">${state.live?'Los horarios libres se muestran en la vista previa.':'La vista previa muestra las reservas en pausa.'}</p>
 ${row('Inicio de turnos','Cada '+duration(state.step))}
 ${row('Antes y después de presenciales',duration(state.buffer))}</div>
 <div class="card"><header><h2>Fechas sin atención</h2>${tool('block','plus','Bloquear fechas')}</header>
 <div class="settings-list">${state.closed.map(({a,b},i)=>`<div class="exception"><div><b>${a===b?asDMY(a):a.endsWith('-01')&&b===monthDays(a.slice(0,7)).at(-1)?fullMonth(a):asDMY(a)+' – '+asDMY(b)}</b><small>${a===b?'Día completo':asDMY(a)+' al '+asDMY(b)}</small></div>${button('reopen','Habilitar','text',`data-key="${i}"`)}</div>`).join('')||'<p class="info">Sin fechas bloqueadas.</p>'}</div>
 ${button('block','Bloquear fechas','soft wide')}</div>
 <div class="card"><header><h2>Horarios especiales</h2>${tool('special','plus','Agregar horario especial')}</header>
 ${Object.keys(state.custom).sort().map(d=>button('custom',`<b>${asDMY(d)}</b><span>${spans(state.custom[d])}</span>${icon('edit',16)}`,'setting',`data-key="${d}"`)).join('')||'<p class="info">Puede abrir o cerrar un día puntual desde el calendario.</p>'}</div>
 </div></div>`;
}
function startSchedule(key,custom=false){

 scheduleEdit={key,custom,ranges:(custom?(state.custom[key]??state.rules[week(key)]):state.rules[key]).map(x=>[...x])};
 scheduleSheet();
}
function scheduleSheet(){
 const {key,custom,ranges}=scheduleEdit;
 modal(custom?longDay(key):M.names[key],`<p class="info">${custom?'Cambios solo para el '+asDMY(key)+'.':'Cambios en todas las semanas. Los turnos existentes se conservan.'}</p>
 <div class="ranges">${ranges.map(([a,b],i)=>`<div><input type="time" aria-label="Desde, franja ${i+1}" data-idx="${i}" data-pos="0" value="${time(a)}"><span>a</span><input type="time" aria-label="Hasta, franja ${i+1}" data-idx="${i}" data-pos="1" value="${time(b)}">${tool('delRange','close','Quitar franja',`data-key="${i}"`)}</div>`).join('')||'<p>Sin atención</p>'}</div>
 ${button('addRange',icon('plus',16)+'Agregar franja','text')}
 ${custom&&state.closed.some(e=>e.a<=key&&e.b>=key)?'<p class="info">Al guardar horarios, este día se quitará del período bloqueado.</p>':''}
 <p role="alert" class="error" id="range-error" hidden></p>
 <div class="dialog-actions">${button('clearDay','Sin atención','soft')}${button('saveRule','Guardar','primary')}</div>
 ${custom&&state.custom[key]?button('restoreDay','Usar semana habitual','text wide'):''}`);
}
function saveRule(){
 const {key,custom,ranges}=scheduleEdit;
 const sorted=ranges.map(r=>[...r]).sort((a,b)=>a[0]-b[0]);
 if(sorted.some(([a,b],i)=>![a,b].every(Number.isFinite)||a>=b||(i&&a<sorted[i-1][1]))){
   $('#range-error').textContent='Revise las horas. Las franjas deben estar completas y no pueden superponerse.';$('#range-error').hidden=false;return;
 }
 if(custom){
    state.custom[key]=sorted;
    if(sorted.length)state.closed=state.closed.flatMap(r=>r.a>key||r.b<key?[r]:[{a:r.a,b:M.plus(key,-1)},{a:M.plus(key,1),b:r.b}].filter(v=>v.a<=v.b));
 }else state.rules[key]=sorted;
 dismiss();draw();toast('Horarios actualizados.');
}
function enterBlock(special=false){
 const attrs=`type="date" min="${state.from}" max="${state.until}" value="${day}"`;
 modal(special?'Horario especial':'Bloquear fechas',`<p class="info">${special?'Elija una fecha para personalizar los horarios.':'El período incluye ambas fechas. Los turnos ya reservados se conservan.'}</p>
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
 dismiss();draw();toast('Período bloqueado.');
}
function config(){
 modal('Intervalos y traslados',`<label class="field"><span>Ofrecer turnos cada</span><select id="spacing">${[10,15,20,30,45,60].map(n=>`<option value="${n}"${selected(n===state.step)}>${duration(n)}</option>`).join('')}</select></label>
 <label class="field"><span>Margen para compromisos presenciales</span><select id="margin">${[0,30,60,90,120,150,180].map(n=>`<option value="${n}"${selected(n===state.buffer)}>${duration(n)}</option>`).join('')}</select></label>
 <p class="info">Se reserva ese tiempo antes y después de cada compromiso presencial, incluidas las consultas en el estudio.</p>
 ${button('configSave','Guardar','primary wide')}`);
}

function draft(){
 return {term:state.term,bps:state.bps,iva:state.iva,formats:state.formats.map(f=>({...f}))};
}
function charges(){
 if(!pricing)pricing=draft();
 return `<div class="desk-grid settings charges">
 <div class="card"><header><h2>Honorarios por consulta</h2></header><p class="info">Indique cuánto desea recibir después de la comisión y su IVA.${form.hold?' El turno en curso conserva su precio.':''}</p>
 ${pricing.formats.map((f,i)=>`<section class="service"><header><h3>${icon(f.icon,19)}${f.title}</h3>${button('onFormat','<i></i>','switch',`role="switch" aria-label="Ofrecer ${f.title}" aria-checked="${f.active}" data-key="${i}"`)}</header>
 <div class="charge-fields"><label class="field"><span>Neto deseado</span><span class="compound"><i>$</i><input aria-label="Neto deseado para ${f.title}" inputmode="decimal" id="net-${i}" value="${money(f.net).slice(1)}"></span></label>
 <label class="field"><span>Duración</span><span class="compound"><input aria-label="Duración de ${f.title}" inputmode="numeric" id="length-${i}" value="${f.duration}"><i>min</i></span></label></div>
 <div class="outcome" id="result-${i}"></div></section>`).join('')}
 <div class="dialog-actions">${button('areas','Temas de consulta','soft')}${button('saveFees','Guardar cambios','primary save-top')}</div></div>
 <div class="column"><div class="card"><h2>Mercado Pago</h2>
 <label class="field"><span>Plazo de acreditación</span><select id="term">${M.amounts.map((x,i)=>`<option value="${i}"${selected(pricing.term===i)}>${x.label} · ${pct(x.bps)} + IVA</option>`).join('')}<option value="4"${selected(pricing.term===4)}>Tarifa personalizada</option></select></label>
 <div class="pair ratepair">${textinput('rate','Comisión (%)',`inputmode="decimal" value="${String(pricing.bps/100).replace('.',',')}"`)}${textinput('vat','IVA (%)',`inputmode="decimal" value="${String(pricing.iva/100).replace('.',',')}"`)}</div>
 <p class="info">Tarifas de referencia. La tasa real depende de la cuenta, el domicilio y el plazo. El cálculo no incluye retenciones ni financiación.</p></div>
 <div class="card receipt-preview"><h2>Vista del ticket</h2><label class="field"><span>Modalidad</span><select id="demoFormat">${pricing.formats.map((f,i)=>`<option value="${i}"${selected(i===1)}>${f.title}</option>`).join('')}</select></label>
 <div id="simBill"></div><p class="info">Mismo precio final con tarjeta en un pago o dinero en cuenta.</p></div>${button('saveFees','Guardar cambios','primary wide save-bottom')}</div>
 </div>`;
}
function parseValue(text){
 let v=text.trim().replace(/[\s$]/g,'');
 if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(v))v=v.replace(/\./g,'');
 return /^\d{1,8}([.,]\d{1,2})?$/.test(v)?Math.round(Number(v.replace(',','.'))*100):NaN;
}
function recalc(){
 if(!$('#term'))return;
 const temp=draft();
 temp.bps=parseValue($('#rate').value);temp.iva=parseValue($('#vat').value);temp.term=Number($('#term').value);
 let valid=true;
 temp.formats.forEach((f,i)=>{
   f.net=parseValue($('#net-'+i).value);f.duration=Number($('#length-'+i).value);
   f.active=$(`[data-act="onFormat"][data-key="${i}"]`).getAttribute('aria-checked')==='true';
   const ok=f.net>0&&f.net<=1000000000&&Number.isInteger(f.duration)&&f.duration>=5&&f.duration<=300&&temp.bps>=0&&temp.bps<=5000&&temp.iva>=0&&temp.iva<=5000;
   const p=ok?fee(temp,f):null;
   $('#result-'+i).innerHTML=ok?row('Precio final',money(p.total)):'<small class="error">Ingrese un importe válido, una duración de 5 a 300 min y tasas del 0 al 50 %.</small>';
   if(i===Number($('#demoFormat').value))$('#simBill').innerHTML=ok?costRows(p,true):'';
   if(!ok)valid=false;
 });
 if(valid)pricing=temp;
 return valid;
}
function saveFees(){
 if(!recalc())return toast('Revise los valores marcados.');
 if(!pricing.formats.some(f=>f.active))return toast('Deje al menos una modalidad disponible.');
 Object.assign(state,pricing);
 pricing=null;draw();toast('Honorarios actualizados.');
}
function areaSheet(){
 chosenAreas=[...state.disabled];
 modal('Temas de consulta',`<p class="info">Deje activos solo los temas que desea recibir.</p><div class="picklist">${M.areas.map(([name,...list])=>`<section><h3>${name}</h3>${list.map(a=>`<label class="topic">${a}<input type="checkbox" value="${topicList.indexOf(a)}" ${chosenAreas.includes(a)?'':'checked'}></label>`).join('')}</section>`).join('')}</div>${button('saveAreas','Guardar temas','primary wide spaced')}`);
}

function switchPage(key){
 dismiss();form=blank();view=key;
 if(view==='client'){
   const today=M.now().slice(0,10);
   let start=day>today?day:today;
   while(start<state.until&&!intervals(state,start).length)start=M.plus(start,1);
   form.ym=start.slice(0,7);form.day=start;
 }
 draw(true);refreshMonth();
}
function changeMonth(dir,kind){
 if(kind==='agenda')day=shift(day,dir)+'-01';
 else{form.ym=shift(form.ym,dir);form.day='';form.t=null}
 draw();refreshMonth();
}
function actions(act,k,btn){
 switch(act){
 case 'sync':refreshMonth(true);return;
 case 'gestor':case 'client':switchPage(act);return;
 case 'close':dismiss();return;
 case 'faq':faq();return;
 case 'restart':if(form.pay!=='pending')switchPage('client');return;
 case 'sample':sample();return;
 case 'back':if(form.step===4){form.hold=null;form.pay=''}next(Math.max(0,form.step-1));return;
 case 'zone':form.p.region=k;if(k==='CABA')form.p.town='';draw();return;
 case 'topic':topicSheet();return;
 case 'pick':form.p.area=topicList[Number(k)];dismiss();draw();return;
 case 'format':if(k!==form.key){form.key=k;form.t=null}draw();return;
 case 'continue':advance();return;
 case 'prev':case 'next':changeMonth(act==='next'?1:-1,k);return;
 case 'pickday':
   form.day=k;form.t=null;draw();return;
 case 'hour':form.t=Number(k);draw();return;
 case 'pay':tick();if(form.hold)mockCheckout();return;
 case 'method':form.method=k;mockCheckout();return;
 case 'approve':approve();return;
 case 'pending':case 'decline':
   if(!form.hold)return;
   dismiss();form.pay=act==='pending'?'pending':'declined';draw(true);return;
 case 'retryTime':ensureDate();next(2);return;
 case 'invite':invitation(form.confirmed);return;
 case 'page':page=k;draw(true);refreshMonth();return;
 case 'day':day=k;draw();return;
 case 'event':attendance(Number(k));return;
 case 'face':state.overrides[k]=btn.dataset.face==='true';dismiss();updateBusy();draw();return;
 case 'link':share();return;
 case 'calendar':services.showDay(day);return;
 case 'checkFormat':preferred=k;draw();return;
 case 'live':state.live=!state.live;draw();return;
 case 'custom':startSchedule(k||day,true);return;
 case 'weekday':startSchedule(Number(k));return;
 case 'addRange':{
   const ranges=scheduleEdit.ranges;
   const from=ranges.length?Math.min(1379,ranges.at(-1)[1]+60):600;
   if(!Number.isFinite(from))return toast('Complete la última franja.');
   ranges.push([from,Math.min(from+120,1439)]);scheduleSheet();return;
 }
 case 'delRange':scheduleEdit.ranges.splice(Number(k),1);scheduleSheet();return;
 case 'clearDay':scheduleEdit.ranges=[];scheduleSheet();return;
 case 'saveRule':saveRule();return;
 case 'restoreDay':delete state.custom[scheduleEdit.key];dismiss();draw();return;
 case 'rules':config();return;
 case 'configSave':state.step=Number($('#spacing').value);state.buffer=Number($('#margin').value);dismiss();draw();return;
 case 'block':case 'special':enterBlock(act==='special');return;
 case 'chooseDate':if(!$('#from').value||!$('#from').checkValidity())return toast('Seleccione una fecha dentro del período disponible.');startSchedule($('#from').value,true);return;
 case 'blockSave':makeBlock();return;
 case 'reopen':state.closed.splice(Number(k),1);draw();toast('Se aplican los horarios habituales.');return;
 case 'onFormat':btn.setAttribute('aria-checked',String(btn.getAttribute('aria-checked')!=='true'));recalc();return;
 case 'saveFees':saveFees();return;
 case 'areas':areaSheet();return;
 case 'saveAreas':{
   const off=$$('.picklist input:not(:checked)').map(c=>topicList[Number(c.value)]);
   if(off.length===topicList.length)return toast('Seleccione al menos un tema.');
   state.disabled=off;dismiss();toast('Temas actualizados.');return;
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
 if(view==='client'&&['town','name','phone','email','summary'].includes(id)){
   form.p[id]=el.value;el.removeAttribute('aria-invalid');
   if($('#err'))$('#err').hidden=true;
   if(id==='summary')$('#counter').textContent=el.value.length.toLocaleString('es-AR')+' / 5.000';
 }
 if(id==='find')filterTopics(el.value);
 if(el.dataset.idx!==undefined)scheduleEdit.ranges[+el.dataset.idx][+el.dataset.pos]=el.value?minutes(el.value):NaN;
 if(id==='from'&&$('#until')&&el.value>$('#until').value)$('#until').value=el.value;
 if(id==='term'&&Number(el.value)<4)$('#rate').value=String(M.amounts[Number(el.value)].bps/100).replace('.',',');
 if(id==='rate')$('#term').value=4;
 if(/^net-/.test(id))$('#demoFormat').value=id.slice(4);
 if(el.closest('.charges'))recalc();
});
light.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!sheet.open&&e.target.matches('.wizard input')&&view==='client'&&!e.isComposing){e.preventDefault();advance()}
});
light.addEventListener('focusout',e=>{
 const input=e.target;
 if(!input.id?.startsWith('net-'))return;
 const cents=parseValue(input.value);
 if(cents>0)input.value=money(cents).slice(1);
});

const timer=setInterval(()=>{if(!host.hidden)tick()},1000);
const refreshTimer=setInterval(()=>refreshMonth(),60000);
const auto=()=>refreshMonth(true);
for(const [target,name] of [[window,'online'],[window,'focus'],[document,'visibilitychange']]){
 target.addEventListener(name,auto,{signal:abort.signal});
}
return {
 show(){restore();draw();refreshMonth(true)},
 hide(){
   dismiss();view='gestor';form=blank();clearTimeout(toastTimer);root.append($('#notice'));
   app.replaceChildren();sheet.replaceChildren();
   requested++;monthKey='';loading=false;state.loaded='';state.busy=[];raw=[];
 },
 update(){restore();if(!host.hidden){draw();refreshMonth(true)}},
 editing(){return sheet.open||saving||view==='gestor'&&page==='fees'&&light.activeElement?.matches('input,select')},
 closeTop(){
   if(sheet.open){dismiss();return true}
   if(view==='client'){if(form.step>=1&&form.step<=4&&form.pay!=='pending'){actions('back')}else switchPage('gestor');return true}
   return false;
 },
 reset(){this.hide();observer.disconnect();abort.abort();clearInterval(timer);clearInterval(refreshTimer);light.replaceChildren()}
};

};
