'use strict';
/* El encabezado sólo conserva el horario y el tipo de los compromisos. */
(function(M){
  const minute=60000,hour=60*minute;
  const dateText=new Intl.DateTimeFormat('es-AR',{weekday:'long',day:'numeric',month:'long',timeZone:'America/Argentina/Buenos_Aires'});
  const dateShort=new Intl.DateTimeFormat('es-AR',{weekday:'short',day:'numeric',month:'short',timeZone:'America/Argentina/Buenos_Aires'});
  const civil=at=>new Date(at-3*hour).toISOString().slice(0,16);
  const argentina=(date,time)=>Date.parse(date+'T'+time+'-03:00');
  const greeting=h=>h<5||h>=20?'buenas noches':h<12?'buenos días':'buenas tardes';

  function kind(title){
    const text=String(title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    if(/\b(cancelad[ao]s?|suspendid[ao]s?|postergad[ao]s?|anulad[ao]s?|sin efecto|cancelacion|suspension|preparar|preparacion|solicitar|recordatorio)\b/.test(text))return;
    if(/\b(audiencias?|aud|vista de causa|comparendo)\b/.test(text))return 'Audiencia';
    if(/\bconsultas?\b/.test(text)&&!/\b(medic[ao]|odontolog\w*|pediatr\w*|psiquiatr\w*|cardiolog\w*|psicolog\w*)\b/.test(text))return 'Consulta';
  }
  function events(rows){
    const slots=[];
    for(const e of rows){
      if(!e||e.status==='cancelled'||e.attendees?.some(a=>a.self&&a.responseStatus==='declined'))continue;
      // Las dos copias de un turno se reemplazan por la confirmación de Turnera.
      if(e.start&&/^c1[ab][a-f0-9]{32}$/.test(e.id))continue;
      const type=kind(e.summary||e.title);
      if(!type)continue;
      const at=e.start?Date.parse(e.start.dateTime):argentina(e.date,e.time);
      if(Number.isFinite(at))slots.push({at,type});
    }
    return slots;
  }
  function bookings(turns){
    return turns.filter(b=>b&&(!b.state||b.state==='confirmed')&&!b.blocked&&Number.isInteger(b.start)&&b.start>=0&&b.start<1440)
      .map(b=>({at:argentina(b.day,M.time(b.start)),type:'Consulta',booking:b.id}));
  }
  function closest(now,groups){
    let slot;
    for(const group of groups)for(const item of group){
      if(item.at>now&&(!slot||item.at<slot.at))slot=item;
    }
    if(!slot)return;
    const [day,time]=civil(slot.at).split('T');
    return {...slot,day,time};
  }
  function countdown(slot,now){
    if(!slot)return 'Ver agenda de hoy';
    const seconds=Math.ceil((slot.at-now)/1000);
    const minutes=Math.floor(seconds/60),hours=Math.floor(minutes/60);
    const units=(n,u)=>n?n+' '+u:'';
    const left=(hours>=24?[units(Math.floor(hours/24),'d'),units(hours%24,'h')]:
      hours?[units(hours,'h'),units(minutes%60,'min')]:
      minutes?[units(minutes,'min'),M.pad(seconds%60)+' s']:[units(seconds,'s')]).filter(Boolean).join(' ');
    const date=slot.day===civil(now).slice(0,10)?'':slot.day.slice(8)+'/'+slot.day.slice(5,7)+' ';
    return slot.type+' en '+left+' · '+date+slot.time;
  }

  function welcome(title){
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let frame,last;
    function draw(phrase,animate){
      if(!animate&&last===phrase)return;
      last=phrase;
      cancelAnimationFrame(frame);
      const words=['Dr. Cárdenas,',phrase];
      const groups=words.map(()=>document.createElement('span'));
      title.setAttribute('aria-label',words.join(' '));
      title.replaceChildren(groups[0],' ',groups[1]);
      const finish=()=>groups.forEach((node,i)=>node.textContent=words[i]);
      if(!animate||reduced.matches)return finish();
      // La copia invisible reserva el ancho exacto. La escritura nunca desplaza los saldos.
      const ink=groups.map((node,i)=>{
        const space=document.createElement('span'),part=document.createElement('span');
        space.className='cya-unwritten';space.textContent=words[i];
        part.className='cya-writing';part.setAttribute('aria-hidden','true');
        node.append(space,part);return part;
      });
      let start;
      function type(t){
        start??=t;
        const count=1+Math.floor((t-start)/43);
        const rest=count-words[0].length-2;
        if(rest>=words[1].length)return finish();
        ink[0].textContent=words[0].slice(0,count);
        ink[1].textContent=words[1].slice(0,Math.max(0,rest));
        ink[0].classList.toggle('cya-pen',rest<=0);
        ink[1].classList.toggle('cya-pen',rest>0);
        frame=requestAnimationFrame(type);
      }
      frame=requestAnimationFrame(type);
    }
    function stop(){
      cancelAnimationFrame(frame);
      if(last&&title.querySelector('.cya-writing')){
        const phrase=last;last=null;draw(phrase,false);
      }
    }
    reduced.addEventListener('change',stop);
    return {draw,stop};
  }

  const forecastURL='https://api.met.no/weatherapi/locationforecast/2.0/compact?';
  const zoneURL='https://apis.datos.gob.ar/georef/api/v2.0/ubicacion?';
  const locationKey='cya.clima.ubicacion.2',cacheKey='cya.clima.pronostico.2';
  // El punto preciso del dispositivo no sale de esta función.
  function weatherPoint({latitude,longitude}={}){
    if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180)return;
    return 'lat='+latitude.toFixed(2)+'&lon='+longitude.toFixed(2);
  }
  function zoneName(place){
    if(place?.provincia?.id==='02')return 'CABA';
    const name=place?.gobierno_local?.nombre||place?.municipio?.nombre||place?.departamento?.nombre;
    return [...new Set([name,place?.provincia?.nombre].filter(Boolean))].join(', ');
  }
  const cloud='M6.5 17a4.5 4.5 0 0 1-.3-9 6 6 0 0 1 11.5.8A4.1 4.1 0 0 1 18 17Z';
  const lowCloud='M9 21a3.6 3.6 0 0 1-.3-7.2 5 5 0 0 1 9.8-.4 3.8 3.8 0 0 1 .2 7.6Z';
  const symbols={
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
    moon:'M20.9 13.2A9 9 0 0 1 10.8 3.1a9 9 0 1 0 10.1 10.1Z',
    sunCloud:'M4 11a5 5 0 0 1 9-4M8 1v1M2 4l1 1m11-2-1 1M2 9h1'+lowCloud,
    moonCloud:'M5 14A7 7 0 0 1 9 2a6 6 0 0 0 4 7'+lowCloud,
    cloud,rain:cloud+' M8 20l-1 2m6-2-1 2m6-2-1 2',
    storm:cloud+' M13 11l-3 5h4l-3 6',fog:'M4 7h16M2 12h16M6 17h16'
  };
  function weatherAt(data,now){
    const row=data?.find(r=>Number.isFinite(r?.at)&&r.at<=now&&now<r.at+hour);
    if(!row||!Number.isFinite(row.temp)||typeof row.code!=='string')return;
    const code=row.code;
    const [icon,sky]=code.includes('thunder')?['storm','Tormentas']:
      code.includes('rain')?['rain',code.includes('light')?'Lluvia débil':'Lluvia']:
      /sleet|snow/.test(code)?['rain','Precipitación invernal']:
      code==='fog'?['fog','Niebla']:code==='cloudy'?['cloud','Nublado']:
      code.startsWith('partlycloudy')?[code.endsWith('_night')?'moonCloud':'sunCloud','Parcialmente nublado']:
      [code.endsWith('_night')?'moon':'sun',code.startsWith('fair')?'Algo nublado':'Despejado'];
    return {icon,sky,temp:Math.round(row.temp)+'°'};
  }
  async function forecast(point,signal){
    const response=await fetch(forecastURL+point,{credentials:'omit',referrerPolicy:'no-referrer',signal});
    if(!response.ok)throw Error();
    const series=(await response.json()).properties.timeseries,now=Date.now();
    const rows=series.map(({time,data})=>({at:Date.parse(time),temp:data.instant.details.air_temperature,code:data.next_1_hours?.summary?.symbol_code}))
      .filter(r=>r.at+hour>now&&r.at<now+12*hour);
    if(!weatherAt(rows,now))throw Error();
    const until=Math.max(now+3*hour+Math.random()*5*minute,Date.parse(response.headers.get('Expires'))||0);
    return {point,rows,until};
  }
  async function zone(point,signal){
    const params=new URLSearchParams(point),lat=Number(params.get('lat')),lon=Number(params.get('lon'));
    if(lat< -56||lat> -21||lon< -74||lon> -53)return '';
    const response=await fetch(zoneURL+point,{credentials:'omit',referrerPolicy:'no-referrer',signal});
    return response.ok?zoneName((await response.json()).ubicacion):'';
  }
  function weather(el,openSettings,isHome){
    const button=el('study-weather'),info=el('weather-info');
    const dialog=el('device-settings'),toggle=el('weather-toggle'),retry=el('weather-retry'),status=el('weather-status');
    let choice,permission,permissionCheck,cache,request,issue='',nextCheck=0;
    try{
      localStorage.removeItem('cya.clima.villa-de-mayo.1');
      choice=localStorage.getItem(locationKey);
    }catch{}
    const enabled=()=>choice==='on';
    const unavailable='La ubicación no está disponible en este navegador.';
    const blocked='Permiso bloqueado. Habilite la ubicación en los permisos del sitio y del dispositivo. Luego vuelva a activar el clima.';
    const supportsPopover=typeof info.showPopover==='function';
    if(!supportsPopover)info.hidden=true;
    function close(){if(supportsPopover&&info.matches(':popover-open'))info.hidePopover()}
    function position(){
      if(!supportsPopover||!info.matches(':popover-open'))return;
      const rect=button.getBoundingClientRect();
      info.style.left=Math.max(12,Math.min(innerWidth-info.offsetWidth-12,rect.left))+'px';
      info.style.top=Math.max(8,Math.min(innerHeight-info.offsetHeight-8,rect.bottom+8))+'px';
    }
    info.addEventListener('toggle',position);
    window.addEventListener('resize',position);
    el('canvas').addEventListener('scroll',close,{passive:true});
    function show(){
      const value=enabled()&&weatherAt(cache?.rows,Date.now());
      const label=cache?.label||'Ubicación actual';
      const description=value?value.sky+' · '+value.temp+'C':'';
      if(!value)close();
      button.hidden=choice==='off';
      el('weather-temp').textContent=value?value.temp:'Clima';
      el('weather-symbol').setAttribute('d',value?symbols[value.icon]:cloud);
      el('weather-description').textContent=description;
      el('weather-location').textContent=label;
      button.setAttribute('aria-label',value?'Clima · '+label+' · '+description+' · MET Norway':'Clima · Configurar ubicación');
      if(value&&supportsPopover)button.setAttribute('popovertarget','weather-info');
      else button.removeAttribute('popovertarget');
      if(!supportsPopover)button.title=button.getAttribute('aria-label');
      toggle.setAttribute('aria-checked',String(enabled()));
      toggle.disabled=!navigator.geolocation;
      retry.hidden=!enabled();
      retry.disabled=!!request;
      const message=!navigator.geolocation?unavailable:permission?.state==='denied'?blocked:
        issue||(!enabled()?'Desactivada':value?'Activada · '+label:request?'Actualizando ubicación…':'Activada');
      if(status.textContent!==message)status.textContent=message;
      position();
    }
    function clear(){
      request?.abort();request=null;cache=null;issue='';nextCheck=0;
      try{sessionStorage.removeItem(cacheKey)}catch{}
    }
    function choose(value,message=''){
      clear();choice=value;issue=message;
      try{
        if(choice)localStorage.setItem(locationKey,choice);
        else localStorage.removeItem(locationKey);
      }catch{}
      show();
    }
    // Consultar el estado no abre el aviso del navegador. La primera solicitud
    // de ubicación se hace desde el interruptor de Configuración.
    function checkPermission(){
      if(!navigator.permissions?.query)return;
      return permissionCheck??=navigator.permissions.query({name:'geolocation'}).then(result=>{
        permission=result;
        permission.onchange=()=>{
          if(enabled()&&permission.state!=='granted')choose(null);
          else{issue='';show()}
        };
      }).catch(()=>{});
    }
    function savedForecast(point){
      let saved=cache;
      if(!saved)try{saved=JSON.parse(sessionStorage.getItem(cacheKey))}catch{}
      if(saved?.point===point&&Array.isArray(saved.rows)&&saved.until>Date.now()&&saved.until<=Date.now()+12*hour&&weatherAt(saved.rows,Date.now()))return saved;
    }
    async function locate(manual){
      if(!enabled()||request)return;
      if(!navigator.geolocation)return choose(null,unavailable);
      const controller=request=new AbortController();
      const {signal}=controller;
      if(manual)cache=null;
      issue='';nextCheck=Date.now()+15*minute;
      show();
      let timeout,point;
      try{
        point=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(
          p=>resolve(weatherPoint(p.coords)),reject,{maximumAge:manual?0:60000,timeout:12000,enableHighAccuracy:true}));
        if(signal.aborted||(!manual&&(!isHome()||document.hidden)))return;
        if(!point)throw Error();
        if(manual)try{localStorage.setItem(locationKey,'on')}catch{}
        // La caché de esta pestaña sólo sirve después de comprobar la zona.
        const saved=savedForecast(point);
        if(!saved){
          cache=null;
          try{sessionStorage.removeItem(cacheKey)}catch{}
          show();
        }
        timeout=setTimeout(()=>controller.abort(),10000);
        const label=saved?.label||zone(point,signal).catch(()=>'');
        const data=saved||await forecast(point,signal);
        if(request!==controller)return;
        cache=data;show();
        data.label=await label;
        if(request!==controller)return;
        try{sessionStorage.setItem(cacheKey,JSON.stringify(data))}catch{}
      }catch(error){
        if(request!==controller)return;
        controller.abort();
        if(!point&&error?.code===1)return choose(null,permission?.state==='prompt'?'Permita el acceso a la ubicación para ver el clima.':blocked);
        cache=null;
        issue=point?'No se pudo consultar el clima. Vuelva a intentar.':'No se pudo obtener la ubicación. Revise la localización del dispositivo y vuelva a intentar.';
      }finally{
        clearTimeout(timeout);
        if(request===controller){request=null;show()}
      }
    }
    async function refresh(enter=false){
      if(!enabled()){if(enter)show();return}
      if(request)return;
      if(!enter&&Date.now()<nextCheck){if(cache)show();return}
      if(enter){cache=null;show()}
      await checkPermission();
      if(!enabled()||!isHome()||document.hidden)return;
      if(permission&&permission.state!=='granted')return choose(null);
      return locate(false);
    }
    function settings(){
      close();show();
      if(!dialog.open)dialog.showModal();
      Promise.resolve(checkPermission()).then(()=>{
        if(enabled()&&!request&&permission&&permission.state!=='granted')choose(null);
        else show();
      });
    }
    button.onclick=()=>{if(!button.hasAttribute('popovertarget'))openSettings()};
    el('weather-options').onclick=openSettings;
    toggle.onclick=()=>{
      if(enabled())return choose('off');
      choice='on';return locate(true);
    };
    retry.onclick=()=>locate(true);
    window.addEventListener('storage',e=>{
      if(e.key!==locationKey&&e.key!==null)return;
      clear();choice=e.newValue;show();
      if(enabled()&&isHome()&&!document.hidden)refresh(true);
    });
    return {refresh,close,settings,reset(){clear();show()}};
  }

  function mount({el,agenda,openSettings}){
    const hello=welcome(el('cya-welcome')),climate=weather(el,openSettings,()=>active);
    const brief=el('cya-briefing'),line=el('cya-brief-focus');
    const calendars=new Map();
    let active=false,timer,paid=[],day='',lastWeather=0,localSlots=[];
    function next(now=Date.now()){
      return closest(now,[paid,localSlots,...Array.from(calendars.values()).flatMap(c=>[c.near,c.far])]);
    }
    // La campana ya consulta hoy y mañana. Sólo se amplía la búsqueda si hace falta.
    async function further(c,range,now){
      if(range.busy||now<range.refreshAt)return;
      range.busy=true;
      try{
        const from=range.from,until=M.plus(from,365);
        let slots;
        try{slots=events(await agenda(c,from,until,false))}
        catch(error){
          if(!/^(400|422)$/.test(error.message))throw error;
          // Si el conector limita la extensión de cada consulta, buscar por tramos.
          slots=[];
          for(let start=from;start<until&&!slots.length;){
            if(!active||document.hidden||calendars.get(c)!==range)return;
            const limit=M.plus(start,31),end=limit>until?until:limit;
            slots=events(await agenda(c,start,end,false)).filter(e=>e.at>=argentina(start,'00:00'));
            start=end;
          }
        }
        range.far=slots.filter(e=>e.at>=argentina(from,'00:00'));
        range.refreshAt=Date.now()+30*minute;
      }catch{range.far=[];range.refreshAt=Date.now()+5*minute}
      finally{
        range.busy=false;
        if(calendars.get(c)===range)tick();
      }
    }
    let previewing=false;
    function heading(now,enter){
      const clock=civil(now),today=clock.slice(0,10);
      hello.draw(greeting(Number(clock.slice(11,13))),enter);
      if(day!==today){
        day=today;
        const date=dateText.format(now),year=document.createElement('span');
        year.className='study-year';year.textContent=' de '+today.slice(0,4);
        el('study-words').replaceChildren(date[0].toUpperCase()+date.slice(1),year);
        const short=dateShort.format(now);
        el('study-compact').textContent=short[0].toUpperCase()+short.slice(1);
      }
    }
    function tick(enter=false){
      clearTimeout(timer);
      if(!active||document.hidden)return;
      const now=Date.now();
      heading(now,enter&&!previewing);
      previewing=false;
      if(enter||Math.floor(now/minute)!==Math.floor(lastWeather/minute)){
        climate.refresh(enter||!lastWeather);lastWeather=now;
      }
      const slot=next(now);
      for(const [c,range] of calendars){
        if(!slot||slot.at>=argentina(range.from,'00:00'))further(c,range,now);
      }
      const text=countdown(slot,now);
      if(line.textContent!==text)line.textContent=text;
      const label=slot?'Abrir '+(slot.booking?'turno':'agenda')+' · '+text:'Abrir la agenda de hoy';
      if(brief.getAttribute('aria-label')!==label)brief.setAttribute('aria-label',label);
      const step=slot&&slot.at-now<=hour?1000:minute;
      timer=setTimeout(tick,Math.min(step-now%step,slot?slot.at-now:step)+20);
    }
    function pause(){clearTimeout(timer);hello.stop();climate.close()}
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)pause();
      else{lastWeather=0;tick()}
    });
    window.addEventListener('online',()=>{lastWeather=0;tick()});
    return {
      // El saludo puede arrancar sin iniciar ubicaciones ni consultas de agenda.
      preview(){previewing=true;heading(Date.now(),true)},
      view(show){active=show;if(show)tick(true);else{previewing=false;pause()}},
      local(rows){localSlots=events(rows);tick()},
      calendar(c,rows,from,force){
        const old=calendars.get(c);
        const range=old&&old.from===from&&!force?old:{from,far:[],refreshAt:0};
        range.near=events(rows).filter(e=>e.at<argentina(from,'00:00'));
        calendars.set(c,range);tick();
      },
      turns(rows){paid=bookings(rows);tick()},
      next,settings:climate.settings,
      reset(){
        active=false;previewing=false;pause();climate.reset();calendars.clear();paid=[];localSlots=[];
        line.textContent='Ver agenda de hoy';brief.setAttribute('aria-label','Abrir la agenda de hoy');
      }
    };
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={events,bookings,closest,countdown,greeting,weatherAt,weatherPoint,zoneName,weather};
  else window.CyAInicio={mount};
})(typeof module!=='undefined'&&module.exports?require('./turnera-modelo.js'):CyATurneraModelo);
