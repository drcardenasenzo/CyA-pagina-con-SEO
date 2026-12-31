'use strict';
/* Bandeja privada. Se deriva de las fuentes activas, sin copiar fichas, notas ni enlaces. */
(function(M){
  const hours=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const dayLabel=new Intl.DateTimeFormat('es-AR',{day:'numeric',month:'short',timeZone:'America/Argentina/Buenos_Aires'});
  const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  const modes={call:'Llamada',video:'Videollamada',office:'Consulta presencial'};
  const issues={
    pendiente:'Pago pendiente de confirmación',diferencia:'Diferencia en el neto acreditado',
    respaldo:'El control externo de la Turnera no responde',avisos:'Avisos internos de Google Calendar pendientes',
    plazo:'Prórroga pendiente en Google Calendar',
    codigo:'Problema en el envío de códigos',evento:'Revisar turno en Google Calendar',
    cruce:'Superposición con una consulta confirmada',lectura:'No se pudieron comprobar las dos agendas',
    rechazado:'Cambio de turno rechazado',sinreserva:'Pago sin reserva vinculada',
    mercado:'Mercado Pago sin conexión',personal:'Calendario personal sin conexión',
    estudio:'Problema con Calendar o Meet del estudio',correo:'Problema con el envío de correos',margen:'Revisar la cuota de correos de Turnera',
    reloj:'El control automático no responde',turno:'Pago aprobado sin confirmación del turno',
    revision:'Pago recibido sin horario asignado',traslado:'Cambio de horario sin sincronizar',
    cobro:'Importe o moneda del pago por verificar',caja:'Falta verificar el ingreso en Caja',
    aviso:'Correo al consultante pendiente',copia:'Turno sin sincronizar en el calendario personal',
    cupo:'Sin horarios para reprogramar',disputa:'Pago devuelto o en disputa'
  };
  function agendaKind(title){
    if(/\b(audiencias?|aud|vista de causa|comparendo)\b/.test(title))return 'Audiencia';
    if(/\b(mediacion(?:es)?|conciliacion(?:es)?|seclo)\b/.test(title))return 'Mediación';
    if(/\b(vencimientos?|vence[n]?|vto[s]?|plazo[s]?)\b/.test(title))return 'Vencimiento';
    return '';
  }
  function googleRows(events,name){
    const rows=[];
    const civil=part=>part.date||hours.format(new Date(part.dateTime));
    for(const g of events){
      if(!g?.start||g.status==='cancelled'||g.attendees?.some(a=>a.self&&a.responseStatus==='declined')||
         /^c1[ab][a-f0-9]{32}$/.test(g.id)||!agendaKind(fold(g.summary)))continue;
      const start=civil(g.start),end=g.end?civil(g.end):'';
      rows.push({id:g.iCalUID||g.id,date:start.slice(0,10),time:start.slice(11,16),end,title:g.summary,name});
    }
    return rows;
  }
  function collect(now,local,google,feed){
    const today=now.slice(0,10),tomorrow=M.plus(today,1),items=[],seen=new Set();
    const days=[today,tomorrow];
    function schedule(data,day,time){
      const group=day===today?1:day===tomorrow?2:3;
      const date=group===1?'Hoy':group===2?'Mañana':dayLabel.format(new Date(day+'T12:00:00-03:00'))+(today.slice(0,4)!==day.slice(0,4)?' '+day.slice(0,4):'');
      items.push({...data,day,group,when:date+' · '+(time?time+' h':'Todo el día'),order:day+(time||'00:00')});
    }
    for(const e of [...local,...google]){
      const title=fold(e.title),kind=agendaKind(title);
      if(!kind||!e.date||e.date>tomorrow||e.end&&e.end<=now)continue;
      for(const day of days){
        if(e.date>day||e.date<day&&(!e.end||e.end<=day+' 00:00'))continue;
        const time=e.date===day?e.time||'':'';
        // Una invitación compartida conserva su UID. Las copias manuales comparten título y horario.
        const slot=day+' '+time, byTitle=slot+'|'+title,byId=slot+'|uid|'+e.id;
        if(seen.has(byTitle)||e.id&&seen.has(byId))continue;
        seen.add(byTitle);if(e.id)seen.add(byId);
        schedule({key:'agenda|'+today+'|'+byTitle,source:'agenda',glyph:kind==='Vencimiento'?'clock':'calendar',
          title:e.title.trim(),detail:e.name?'Google Calendar · '+e.name:'Agenda del gestor'},day,time);
      }
    }
    for(const entry of feed.issues){
      const {code,booking,since}=entry;
      const key=['issue',code,booking,since].join('|');
      if(seen.has(key))continue;
      seen.add(key);
      items.push({key,group:0,order:-since,source:'turnera',glyph:'incident',booking,
        title:issues[code]||'Revisar la Turnera',detail:booking?'Turno · '+booking.slice(0,8).toUpperCase():'Conexiones de la Turnera',when:'Revisar'});
    }
    for(const {id,since} of feed.usedCoupons||[]){
      const [kind,ref]=id.split('/');
      items.push({key:'coupon|'+id+'|'+since,group:0,order:-since,source:'turnera',glyph:'incident',coupon:id,
        title:'Revisar descuento ya utilizado',detail:(kind==='own'?'Consulta propia':'Cupón por referido')+' · '+ref.slice(0,8).toUpperCase()+' · Pago devuelto o en revisión',when:'Revisar'});
    }
    if(feed.requests?.count>0){
      const {count,last}=feed.requests;
      items.push({key:'requests|'+last+'|'+count,group:0,order:-last,source:'turnera',glyph:'turnera',clientRequests:true,
        title:count===1?'Un cliente pidió registrar su correo':count+' solicitudes de correo de clientes',
        detail:'Ya soy cliente · Confirmar identidad en Turnera',when:'Revisar'});
    }
    for(const b of feed.turns){
      if(b.day<today||b.day===today&&b.end<=M.minutes(now.slice(11,16))||seen.has(b.id))continue;
      seen.add(b.id);
      schedule({key:'turn|'+b.id+'|'+b.revision,source:'turnera',glyph:'turnera',booking:b.id,
        title:b.revision?'Turno reprogramado':'Turno confirmado',detail:(modes[b.kind]||'Consulta')+' · '+b.id.slice(0,8).toUpperCase(),
        paidAt:b.paidAt},b.day,M.time(b.start));
    }
    return items.sort((a,b)=>a.group-b.group||(a.group===0?a.order-b.order:a.group===3?b.paidAt-a.paidAt:a.order.localeCompare(b.order)));
  }

  // Una huella por aviso. Se reconocen también las lecturas previas de ambas cuentas. Un cambio de día o de versión genera un aviso nuevo.
  async function receipt(uid,key){
    const bytes=new TextEncoder().encode(JSON.stringify([uid,key]));
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest,0,16),v=>v.toString(16).padStart(2,'0')).join('');
  }
  function mount(api){
    const {el,create,icon}=api;
    const bell=el('notice-bell'),badge=el('notice-badge'),popup=el('notice-popup'),latest=el('notice-latest');
    const page=el('notifications-view'),list=el('notice-list'),refresh=el('notice-refresh');
    const side=create('span','notice-count');
    side.hidden=true;side.setAttribute('aria-hidden','true');el('nav-notifications').append(side);
    const filters=[...el('notice-filters').children],all=[...document.querySelectorAll('.notice-all')];
    const groups=['Requieren atención','Hoy','Mañana','Próximos turnos'];
    let user='',items=[],read=new Set(),filter='all',feed={turns:[],issues:[]},google=[];
    let lastDay='',lastTurns=0,lastAgenda=0,turnBusy=false,agendaBusy=false,agendaAgain=false,turnAgain=false;
    let turnError=false,failedCalendars=[],version=0,timer,writing=false;
    let shared,readers=[],states=new Map();
    const nativePopover=typeof popup.showPopover==='function';
    const popupOpen=()=>nativePopover&&popup.matches(':popover-open');
    if(!nativePopover)popup.hidden=true;
    function close(){
      if(!popupOpen())return false;
      popup.hidePopover();
      return true;
    }
    function position(){
      const rect=bell.closest('#appearance').getBoundingClientRect();
      const top=rect.bottom+9;
      popup.style.setProperty('--notice-top',top+'px');
      popup.style.setProperty('--notice-right',Math.max(10,Math.min(innerWidth-rect.right,innerWidth-410))+'px');
    }
    function matches(entry){return filter==='all'||filter==='unread'&&unread(entry)||entry.source===filter}
    async function mark(entries,value){
      if(!user||!entries.length)return;
      const update=entries.map(i=>i.token);
      for(const key of update)pending.set(key,value);
      render();
      if(writing)return;
      writing=true;
      try{
        while(user&&pending.size){
          const readValue=pending.values().next().value;
          const keys=[...pending.keys()].filter(k=>pending.get(k)===readValue).slice(0,1200);
          const session=shared;
          await session.mark(keys,readValue);
          if(!user||session!==shared)return;
          for(const k of keys)if(pending.get(k)===readValue)pending.delete(k);
        }
      }catch{
        pending.clear();
        if(user)api.toast('No se pudo guardar el estado de lectura. Volvé a intentar.','error');
      }finally{writing=false;render()}
    }
    const pending=new Map();
    function unread(entry){
      return !(pending.get(entry.token)??states.get(entry.token)??entry.legacy.some(key=>read.has(key)));
    }
    function row(item,compact){
      const fresh=unread(item);
      const box=create('div','notice-row'+(fresh?' is-new':'')+(item.group===0?' is-issue':''));
      const action=create('button','notice-open');
      const symbol=create('span','notice-icon');
      symbol.innerHTML=icon(item.glyph);
      const info=create('span','notice-info');
      info.append(create('strong','',item.title),create('span','notice-detail',item.detail));
      action.append(symbol,info,create('span','notice-when',item.when));
      action.setAttribute('aria-label',(fresh?'Sin leer. ':'')+item.title+'. '+item.when+'. '+item.detail);
      action.onclick=()=>{
        close();
        api.navigate(item,()=>{if(unread(item))mark([item],true)});
      };
      box.append(action);
      if(!compact){
        const toggle=create('button','notice-toggle');
        toggle.title=fresh?'Marcar como leída':'Marcar como no leída';
        toggle.setAttribute('aria-label',toggle.title+' · '+item.title);
        toggle.onclick=()=>mark([item],fresh);
        box.append(toggle);
      }
      return box;
    }
    function empty(text,glyph='bell'){
      const node=create('div','notice-empty');
      node.innerHTML=icon(glyph);node.append(create('p','',text));
      return node;
    }
    function status(container){
      if(!turnError&&!failedCalendars.length)return;
      const sources=[...(turnError?['Turnera']:[]),...failedCalendars];
      const note=create('div','notice-error');
      note.setAttribute('role','status');
      note.append(create('span','','Sin actualizar · '+sources.join(' · ')));
      const retry=create('button','','Reintentar');
      retry.disabled=turnBusy||agendaBusy;retry.onclick=()=>sync(true);
      note.append(retry);container.append(note);
    }
    function fill(container,compact){
      const focus=container.contains(document.activeElement)?document.activeElement:null;
      const buttons=()=>[...container.querySelectorAll('button')];
      const index=focus?buttons().indexOf(focus):-1;
      const scroll=container.scrollTop;
      container.replaceChildren();
      status(container);
      if(compact){
        const recent=items.slice().sort((a,b)=>Number(unread(b))-Number(unread(a))).slice(0,5);
        for(const item of recent)container.append(row(item,true));
      }else{
        groups.forEach((label,i)=>{
          const rows=items.filter(x=>x.group===i&&matches(x));
          if(!rows.length)return;
          const heading=create('h2','notice-group',label);
          const box=create('div','notice-stack');
          for(const entry of rows)box.append(row(entry,false));
          container.append(heading,box);
        });
      }
      if(!container.querySelector('.notice-row')){
        if(!lastAgenda||!lastTurns)container.append(empty('Actualizando notificaciones…','clock'));
        else if(!turnError&&!failedCalendars.length){
          const text=compact||filter==='all'?'No hay notificaciones por ahora.':filter==='unread'?'Estás al día.':filter==='agenda'?'No hay avisos de agenda para hoy o mañana.':'No hay avisos de la Turnera.';
          container.append(empty(text,filter==='unread'?'read-all':'bell'));
        }
      }
      if(index!==-1)(buttons()[index]||buttons().at(-1)||el('notice-filters').querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
      container.scrollTop=scroll;
    }
    function render(){
      if(!user)return;
      const count=items.filter(unread).length;
      const incomplete=turnError||failedCalendars.length>0;
      for(const node of [badge,side]){
        node.hidden=!count&&!incomplete;
        node.textContent=count>99?'99+':count?String(count):'!';
      }
      const label='Notificaciones'+(count?', '+count+' sin leer':'')+(incomplete?', actualización incompleta':'');
      bell.title=label;bell.setAttribute('aria-label',label);el('nav-notifications').setAttribute('aria-label',label);
      for(const b of all)b.disabled=!count;
      for(const b of filters)b.setAttribute('aria-pressed',String(filter===b.dataset.filter));
      if(!page.hidden)fill(list,false);
      if(popupOpen())fill(latest,true);
    }
    async function update(){
      if(!user||!lastTurns&&!turnError)return;
      const seq=++version;
      const clock=M.now(),next=collect(clock,api.local(),google.flat(),feed);
      const notice=api.mail?.(clock.slice(0,10));
      if(notice){
        const i=next.findIndex(x=>x.group!==0);
        next.splice(i<0?next.length:i,0,notice);
      }
      await Promise.all(next.map(async item=>{
        const [token,...legacy]=await Promise.all(['CyA/estudio/v2',...readers].map(id=>receipt(id,item.key)));
        item.token=token;item.legacy=legacy;
      }));
      if(!user||seq!==version)return;
      items=next;render();
    }
    function activity(){
      const busy=turnBusy||agendaBusy;
      refresh.disabled=busy;refresh.setAttribute('aria-busy',String(busy));
    }
    async function refreshTurns(force=true){
      if(!user||document.hidden)return;
      if(turnBusy){if(force)turnAgain=true;return}
      turnBusy=true;activity();
      try{
        const data=await api.online({action:'notifications'});
        if(!user)return;
        if(!Array.isArray(data.turns)||!Array.isArray(data.issues)||!Array.isArray(data.read))throw Error();
        feed=data;
        read=new Set(data.read);
        turnError=false;
      }catch{turnError=true}
      finally{
        turnBusy=false;activity();
        if(user){
          lastTurns=Date.now();update();
          if(turnAgain){turnAgain=false;refreshTurns()}
        }
      }
    }
    async function refreshAgenda(force=true){
      if(!user||document.hidden)return;
      if(agendaBusy){if(force)agendaAgain=true;return}
      agendaBusy=true;activity();
      const day=M.now().slice(0,10),to=M.plus(day,2);
      const calendars=api.calendars();
      const results=await Promise.allSettled(calendars.map(async c=>googleRows(await api.agenda(c,day,to,force),c.name)));
      agendaBusy=false;activity();
      if(!user)return;
      failedCalendars=[];
      results.forEach((result,i)=>{
        if(result.status==='fulfilled')google[i]=result.value;
        else failedCalendars.push(calendars[i].index?'Agenda del estudio':'Agenda personal');
      });
      lastAgenda=Date.now();update();
      if(agendaAgain){agendaAgain=false;refreshAgenda()}
    }
    function sync(force=false,interactive=false){
      if(!user||document.hidden)return;
      const today=M.now().slice(0,10),at=Date.now(),changed=lastDay!==today;
      lastDay=today;
      if(force||changed||at-lastTurns>=(interactive?15000:60000))refreshTurns(force);
      if(force||changed||at-lastAgenda>=(interactive||failedCalendars.length?60000:300000))refreshAgenda(force||changed&&!!lastAgenda);
      if(changed||interactive)update();
    }
    bell.addEventListener('click',event=>{
      if(!user)event.preventDefault();
      else if(!nativePopover)api.navigate();
    });
    popup.addEventListener('beforetoggle',ev=>{
      const opening=ev.newState==='open';
      bell.setAttribute('aria-expanded',String(opening));
      if(opening){api.prepare();position();fill(latest,true);latest.scrollTop=0;sync(false,true)}
      else latest.replaceChildren();
    });
    el('notice-more').onclick=()=>{close();api.navigate()};
    for(const b of filters)b.onclick=()=>{filter=b.dataset.filter;render()};
    for(const b of all)b.onclick=()=>mark(items.filter(unread),true);
    refresh.onclick=()=>sync(true);
    window.addEventListener('resize',()=>{if(popupOpen())position()});
    window.addEventListener('online',()=>sync(true));
    window.addEventListener('focus',()=>sync(false,true));
    document.addEventListener('visibilitychange',()=>sync(false,true));
    return {
      start(uid,work){user=uid;shared=work;readers=[uid];sync();timer=setInterval(()=>sync(),30000)},
      syncReaders(ids){readers=ids;update()},
      syncRead(entries){states=new Map(entries);render()},
      close,update,refreshAgenda,refreshTurns,
      get filter(){return filter},
      show(savedFilter='all'){filter=savedFilter;render();sync(false,true)},
      reset(){
        user='';version++;clearInterval(timer);close();pending.clear();read.clear();states.clear();readers=[];shared=null;
        items=[];google=[];feed={turns:[],issues:[]};list.replaceChildren();latest.replaceChildren();
        badge.hidden=side.hidden=true;
      }
    };
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={collect,googleRows,receipt};
  else window.CyANotificaciones={mount};
})(typeof module!=='undefined'&&module.exports?require('./turnera-modelo.js'):CyATurneraModelo);
