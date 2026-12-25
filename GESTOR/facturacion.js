/* Facturación · Las transferencias sólo se incorporan al libro privado. */
(() => {
  'use strict';
  const extension='bhacijpeijganmilhemhfdemiakfjndb';
  const activity='https://www.mercadopago.com.ar/activities';
  const filters={pending:'Pendientes',selected:'Para facturar',ignored:'Omitidas'};
  const help={
    missing:'Para actualizar, active la extensión Facturación en Chrome. Puede consultar los ingresos guardados desde cualquier dispositivo.',
    setup:'Ingrese el nombre y apellido del titular en la extensión Facturación y pulse Activar.',
    paused:'La lectura está en pausa. Puede reactivarla en la extensión Facturación.',
    profile:'No se pudo verificar el perfil de Mercado Pago. Revise la cuenta abierta y el titular configurado.',
    session:'Inicie sesión en Mercado Pago en este Chrome y vuelva a actualizar.',
    interrupted:'Se interrumpió la lectura. Vuelva a actualizar y deje la pestaña de Actividad en segundo plano.',
    limit:'El listado supera las 40 páginas. No se importó un listado incompleto.',
    changed:'El listado cambió durante la lectura. Vuelva a actualizar.',
    format:'No se pudo validar el listado completo de Actividad. Se conservaron los ingresos anteriores.',
    save:'No se guardaron los cambios. Revise la conexión y recargue el gestor antes de reintentar.',
    wait:'La lectura terminó. Se guardará al finalizar la edición en curso.'
  };
  const number=new Intl.NumberFormat('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  const capital=s=>s.slice(0,1).toUpperCase()+s.slice(1);
  const dateLabel=day=>capital(new Date(day+'T12:00:00').toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}));
  const stamp=t=>new Date(t).toLocaleString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  function validate(row) {
    if(!row || typeof row.id!=='string' || !/^[a-z0-9_-]{10,110}$/i.test(row.id) ||
      typeof row.name!=='string'|| row.name.length>155 || row.name.trim().length<2 ||
      !/^\d{4}-\d\d-\d\d$/.test(row.date) || !Number.isFinite(Date.parse(row.date)) ||
      new Date(row.date).toISOString().slice(0,10)!==row.date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time) ||
      !Number.isSafeInteger(row.cents) || row.cents<=0 || !['ARS','USD'].includes(row.currency))throw Error('format');
    const {id,name,date,time,currency,cents}=row;
    return {id,name:name.trim(),date,time,currency,cents};
  }
  function reconcile(book,result) {
    if(!Array.isArray(result?.entries) || result.entries.length>1000 ||
      !Number.isSafeInteger(result.omitted) || result.omitted<0)throw Error('format');
    const existing=book?.entries||[], known=new Map(existing.map(r=>[r.id,r]));
    for(const input of result.entries) {
      const row=validate(input), previous=known.get(row.id);
      if(previous) {
        if(previous.cents!==row.cents || previous.currency!==row.currency || previous.date!==row.date ||
          fold(previous.name)!==fold(row.name)) throw Error('changed');
        continue;
      }
      known.set(row.id,{...row,status:'pending'});
    }
    const added=known.size-existing.length;
    if(!added)return {added};
    return {added,value:{entries:[...known.values()],updated:Date.now()}};
  }
  function read() {
    return new Promise(resolve=>{
      const runtime=window.chrome?.runtime;
      if(typeof runtime?.sendMessage!=='function')return resolve({error:'missing'});
      const timeout=setTimeout(()=>resolve({error:'interrupted'}),90000);
      try{
        runtime.sendMessage(extension,{type:'cya.billing.read.v1'},response=>{
          clearTimeout(timeout);
          const error=runtime.lastError;
          resolve(error?{error:/receiving end|not exist|not establish/i.test(error.message)?'missing':'interrupted'}:response||{error:'format'});
        });
      }catch{clearTimeout(timeout);resolve({error:'missing'})}
    });
  }
  function mount(host,api){
    const {create,icon}=api;
    let epoch=0,reading=false,saving=false,problem='',checked=0,omitted=0,tab='pending',month='',query='',page=1,waitTimer;
    const rows=()=>api.read()?.entries||[];
    const money=(cents,currency)=>api.masked()?'••••••':(currency==='USD'?'US$ ':'$ ')+number.format(cents/100);
    const get=part=>host.querySelector('[data-fact="'+part+'"]');
    function link(text,url){
      const a=create('a','fa-link',text);
      a.href=url;a.target='_blank';a.rel='noreferrer noopener';
      return a;
    }
    function action(label,glyph,handler,cl=''){
      const b=create('button','fa-button '+cl);
      b.type='button';
      if(glyph)b.innerHTML=icon(glyph);
      b.append(create('span','',label));
      b.onclick=handler;
      return b;
    }
    function init(){
      if(host.firstElementChild)return;
      host.innerHTML='<div class="fa-source"><div class="fa-brand">'+icon('receipt')+'</div>'+
        '<div class="fa-context"><h2>Mercado Pago</h2><p data-fact="state" role="status"></p></div>'+
        '<div data-fact="refresh"></div></div><div data-fact="notice" role="status" hidden></div>'+
        '<div class="fa-controls"><div data-fact="filters" role="group" aria-label="Estado"></div>'+
        '<div class="fa-tools"><label class="fa-search">'+icon('search')+'<input data-fact="q" type="search" placeholder="Buscar" autocomplete="off" aria-label="Buscar remitente"></label>'+
        '<select data-fact="month" aria-label="Período"></select></div></div>'+
        '<div class="fa-paper"><div data-fact="summary"></div><div data-fact="list"></div></div>'+
        '<div class="fa-bottom"><p>Solo transferencias aprobadas de terceros. La selección no emite facturas ni modifica Caja.</p></div>';
      const refresh=action('Actualizar','refresh',()=>sync(true),'fa-main');
      refresh.setAttribute('aria-label','Actualizar transferencias');
      get('refresh').append(refresh);
      for(const [key,title] of Object.entries(filters)){
        const b=action(title,'',()=>{tab=key;page=1;update()});
        b.dataset.status=key;
        get('filters').append(b);
      }
      get('q').oninput=e=>{query=e.target.value;page=1;renderList()};
      get('month').onchange=e=>{month=e.target.value;page=1;renderList()};
      host.querySelector('.fa-bottom').append(link('Ver Actividad',activity));
    }
    function renderStatus(){
      const saved=api.read()?.updated;
      host.dataset.sync=reading?'reading':problem?'issue':checked?'done':'idle';
      const state=get('state');
      state.textContent=reading?'Leyendo Actividad…':checked?'Última lectura · '+stamp(checked):
        saved?'Último ingreso incorporado · '+stamp(saved):'Transferencias recibidas · Último mes';
      const refresh=get('refresh').firstElementChild;
      refresh.disabled=reading||saving;
      const notice=get('notice');
      notice.replaceChildren();
      notice.hidden=!problem&&!omitted;
      if(problem) {
        notice.append(create('span','',help[problem]||help.format));
        if(['profile','session','format','changed'].includes(problem))notice.append(link('Abrir Mercado Pago',activity));
        if(problem==='missing'||problem==='setup'){
          const guide=create('details');
          guide.append(create('summary','','Cómo conectar'),create('p','',
            'En Chrome, descomprima Facturacion.zip y abra chrome://extensions. Active el modo de desarrollador y elija Cargar extensión sin empaquetar. Seleccione la carpeta Facturacion, abra la extensión e ingrese el titular. Inicie sesión en Mercado Pago y actualice aquí.'));
          notice.append(guide);
        }
      }else if(omitted){
        notice.append(create('span','',omitted===1?'Un movimiento no se pudo identificar y quedó fuera del panel.':omitted+' movimientos no se pudieron identificar y quedaron fuera del panel.'),link('Revisar Actividad',activity));
      }
    }
    function movement(row){
      const line=create('div','fa-row'), sender=create('div','fa-from');
      const name=api.masked()?'Remitente oculto':row.name;
      sender.append(create('strong','',name));
      const caption=create('div','fa-caption');
      caption.append(create('time','',row.time+' h'));
      if(!api.masked())caption.append(link('Ver detalle',activity+'/detail/'+row.id));
      sender.append(caption);
      const buttons=create('div','fa-actions');
      const add=(status,label,glyph,cl)=>{
        const b=action(label,glyph,()=>move(row.id,status),cl);
        b.disabled=saving;
        b.setAttribute('aria-label',label+' · '+name+' · '+row.time);
        buttons.append(b);
      };
      if(row.status==='pending'){
        add('selected','Elegir','check','fa-choose');
        add('ignored','Omitir','','fa-skip');
      }else add('pending',row.status==='ignored'?'Recuperar':'Desmarcar','back','fa-return');
      const amount=create('span','fa-amount');
      if(api.masked())amount.textContent='••••••';
      else amount.append(create('span','',row.currency==='USD'?'US$ ':'$ '),create('span','',number.format(row.cents/100)));
      line.append(sender,amount,buttons);
      return line;
    }
    function renderList(){
      const all=rows(), search=fold(query);
      const matches=all.filter(r=>(!month||r.date.startsWith(month))&&(!search||fold(r.name).includes(search)));
      for(const b of get('filters').children){
        b.setAttribute('aria-pressed',String(b.dataset.status===tab));
        b.disabled=saving;
      }
      const selected=matches.filter(r=>r.status===tab).sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time)||a.id.localeCompare(b.id));
      const n=selected.length, summary=get('summary'), list=get('list');
      summary.replaceChildren();list.replaceChildren();
      const title=create('div','fa-count');
      title.append(create('h3','',filters[tab]),create('span','',String(n)));
      summary.append(title);
      const totals=create('div','fa-totals');
      for(const currency of ['ARS','USD']){
        const sum=selected.reduce((total,r)=>r.currency===currency?total+r.cents:total,0);
        if(sum)totals.append(create('strong','',money(sum,currency)));
      }
      summary.append(totals);
      if(!n) {
        const empty=create('div','fa-empty');
        empty.innerHTML=icon(search||month?'search':tab==='ignored'?'archive':tab==='selected'||!checked?'receipt':'check');
        const texts=search||month?['Sin resultados','Pruebe con otro remitente o período.']:
          tab==='ignored'?['Sin omisiones','Puede recuperar los movimientos que omita.']:
          tab==='selected'?['Sin transferencias elegidas','Use Elegir en Pendientes para preparar la selección.']:
          reading?['Consultando transferencias','Se mostrarán al completar la lectura.']:
          !all.length&&!checked?['Sin transferencias guardadas','Una vez conectada, la extensión lee Actividad al abrir el gestor.']:
          ['Sin transferencias pendientes','Los nuevos ingresos de terceros aparecerán aquí.'];
        empty.append(create('strong','',texts[0]),create('p','',texts[1]));
        if(search||month)empty.append(action('Limpiar filtros','',()=>{query=month=get('q').value='';page=1;update()},'fa-choose'));
        list.append(empty);return;
      }
      const width=api.masked()?0:selected.reduce((w,r)=>Math.max(w,number.format(r.cents/100).length),0);
      list.style.setProperty('--fa-width',Math.max(6,width-1)+'ch');
      const size=30;
      let day='';
      for(const row of selected.slice(0,page*size)){
        if(row.date!==day){
          day=row.date;list.append(create('h4','fa-day',dateLabel(day)));
        }
        list.append(movement(row));
      }
      if(page*size<n)list.append(action('Mostrar más','plus',()=>{page++;renderList()},'fa-more'));
    }
    function update(){
      if(host.hidden || !api.ready())return;
      init();
      const periods=[...new Set(rows().map(r=>r.date.slice(0,7)))].sort().reverse();
      if(!periods.includes(month))month='';
      const select=get('month');
      select.replaceChildren(new Option('Todos los meses',''),...periods.map(m=>new Option(api.monthName(m),m)));
      select.value=month;
      if(api.masked())get('q').value=query='';
      get('q').disabled=api.masked();
      renderStatus();renderList();
    }
    async function move(id,status){
      if(!api.ready() || saving || !Object.hasOwn(filters,status))return;
      const token=epoch, before=api.read();
      if(!before?.entries.some(r=>r.id===id))return;
      saving=true;update();
      try{
        const entries=before.entries.map(r=>r.id===id?{...r,status}:r);
        if(!await api.save({...before,entries}))throw Error();
      }catch{if(token===epoch)api.toast(help.save,'error')}
      finally{if(token===epoch){saving=false;update()}}
    }
    function end(token,error,manual){
      if(token!==epoch || !api.ready())return;
      reading=false;problem=error;update();
      if(error && (manual||['session','save','profile','format'].includes(error)))api.toast(help[error]||help.format,'error');
    }
    async function apply(result,token,manual){
      if(token!==epoch || !api.ready())return;
      if(result.error)return end(token,Object.hasOwn(help,result.error)?result.error:'format',manual);
      if(api.busy()||saving){
        problem='wait';update();
        waitTimer=setTimeout(()=>apply(result,token,manual),1000);
        return;
      }
      try{
        const {value,added}=reconcile(api.read(),result);
        if(value){
          saving=true;update();
          const saved=await api.save(value);
          if(token!==epoch)return;
          saving=false;
          if(!saved)return end(token,'save',manual);
        }
        checked=Date.now();omitted=result.omitted;
        end(token,'',false);
        if(manual)api.toast(added?added===1?'Se incorporó una transferencia.':'Se incorporaron '+added+' transferencias.':'Sin transferencias nuevas.');
      }catch(e){
        if(token!==epoch)return;
        saving=false;
        end(token,['format','changed'].includes(e.message)?e.message:'save',manual);
      }
    }
    async function sync(manual=false){
      if(!api.ready()||reading||saving)return;
      const token=epoch;
      problem='';omitted=0;reading=true;update();
      await apply(await read(),token,manual);
    }
    function reset(){
      epoch++;clearTimeout(waitTimer);
      reading=saving=false;checked=omitted=0;tab='pending';month=query=problem='';page=1;
      host.replaceChildren();
    }
    return {show:update,update,start:()=>sync(),reset};
  }
  window.CyAFacturacion={mount};
})();
