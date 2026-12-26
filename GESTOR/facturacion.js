/* Facturación · Las transferencias sólo se incorporan al libro privado. */
(() => {
  'use strict';
  const extension='bhacijpeijganmilhemhfdemiakfjndb';
  const activity='https://www.mercadopago.com.ar/activities';
  const filters={pending:'Pendientes',selected:'Para facturar',invoiced:'Facturadas',ignored:'Omitidas'};
  const help={
    missing:'Para actualizar, active o recargue Facturación en chrome://extensions. Puede consultar los ingresos guardados desde cualquier dispositivo.',
    upgrade:'Recargue Facturación en chrome://extensions y vuelva a pulsar Actualizar en el gestor.',
    setup:'Ingrese el nombre y apellido del titular en la extensión Facturación y pulse Guardar y activar.',
    paused:'La lectura está en pausa. Puede reactivarla en la extensión Facturación.',
    profile:'No se pudo verificar el perfil de Mercado Pago. Revise la cuenta abierta y el titular configurado.',
    session:'Inicie sesión en Mercado Pago en este Chrome y vuelva a actualizar.',
    interrupted:'Se interrumpió la lectura. Vuelva a actualizar y deje la pestaña de Actividad en segundo plano.',
    limit:'El listado supera las 40 páginas. No se importó un listado incompleto.',
    changed:'El listado cambió durante la lectura. Vuelva a actualizar.',
    format:'No se pudieron validar los movimientos de Actividad. Se conservaron los ingresos anteriores.',
    save:'No se guardaron los cambios. Revise la conexión y recargue el gestor antes de reintentar.',
    wait:'La lectura terminó. Se guardará al finalizar la edición en curso.'
  };
  const number=new Intl.NumberFormat('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  const capital=s=>s.slice(0,1).toUpperCase()+s.slice(1);
  const dateLabel=day=>capital(new Date(day+'T12:00:00').toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}));
  const stamp=t=>new Date(t).toLocaleString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'America/Argentina/Buenos_Aires'});
  function currentMonth(){
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit'}).formatToParts(new Date());
    return parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value;
  }
  const nameKey=s=>fold(s).replace(/[^\p{L}\d]+/gu,' ').trim();
  const digits=s=>s.replace(/\D/g,'');
  const formatDoc=n=>n.length===11?n.slice(0,2)+'-'+n.slice(2,10)+'-'+n.slice(-1):n.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  function sourceData(input){
    if(!input||typeof input!=='object'||Array.isArray(input))throw Error('format');
    const s={};
    if(typeof input.bank==='string' && input.bank.length<=80 && !/\d{6}/.test(input.bank))s.bank=input.bank.trim();
    if(typeof input.doc==='string' && ['CUIT','CUIL','DNI','CUIT/CUIL','CUIL/CUIT'].includes(input.docType) &&
      (input.docType==='DNI'?/^\d{7,8}$/.test(input.doc):/^\d{11}$/.test(input.doc))){
      s.docType=input.docType;s.doc=input.doc;
    }
    if(typeof input.ref==='string' && /^[\da-f]{64}$/.test(input.ref) && typeof input.tail==='string' &&
       /^\d{4}$/.test(input.tail) && ['CBU','CVU'].includes(input.kind)){
      s.ref=input.ref;s.kind=input.kind;s.tail=input.tail;
    }
    return s;
  }
  // Las reglas coinciden por una sola cuenta, un documento o el nombre completo.
  // Una entidad bancaria nunca se convierte por sí sola en una regla.
  const ruleId=r=>r.kind+':'+r.key;
  function ruleFor(row){
    const s=row.source||{};
    if(s.ref)return {kind:'account',key:s.ref,label:[s.bank,s.kind+' •••• '+s.tail].filter(Boolean).join(' · '),sender:row.name};
    if(s.doc)return {kind:'doc',key:s.doc,label:s.docType+' '+formatDoc(s.doc),sender:row.name};
    return {kind:'name',key:nameKey(row.name),label:row.name};
  }
  function excluded(row,rules){
    return rules.has('name:'+nameKey(row.name)) || (row.source?.ref && rules.has('account:'+row.source.ref)) ||
      (row.source?.doc && rules.has('doc:'+row.source.doc));
  }
  async function manualRule(value){
    const text=value.trim().replace(/\s+/g,' ');
    if(/^[\d.\s-]+$/.test(text)){
      const n=digits(text);
      if(n.length===22){
        const bytes=new TextEncoder().encode('CyA/origen/v1/'+n);
        const hash=await crypto.subtle.digest('SHA-256',bytes);
        return {kind:'account',key:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join(''),label:'CBU/CVU •••• '+n.slice(-4)};
      }
      if([7,8,11].includes(n.length))return {kind:'doc',key:n,label:(n.length===11?'CUIT/CUIL ':'DNI ')+formatDoc(n)};
      return null;
    }
    if(!/\p{L}{2}/u.test(text)||/\d{6}/.test(text)||text.length>155)return null;
    return {kind:'name',key:nameKey(text),label:text};
  }
  const validId=id=>typeof id==='string' && /^[a-z0-9_-]{10,110}$/i.test(id);
  const validTime=r=>/^\d{4}-\d\d-\d\d$/.test(r.date) && Number.isFinite(Date.parse(r.date)) &&
    new Date(r.date).toISOString().slice(0,10)===r.date && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time);
  const minute=r=>r.date+'T'+r.time;
  const incomplete=r=>!r.source?.doc||!r.source?.ref;
  const shiftDay=(day,delta)=>new Date(Date.parse(day+'T00:00:00Z')+delta*86400000).toISOString().slice(0,10);
  // Hasta 1.3 Actividad aportaba un día UTC y una hora de Buenos Aires
  // (UTC−3). Solo de 21:00 a 23:59 difieren. La marca acompaña a la
  // operación, incluso si un gestor antiguo agrega filas al mismo libro.
  const needsDateFix=row=>row && row.time>='21:00' && row.dateAR!==true;
  function localTime(row,local=false){
    if(!validTime(row))throw Error('format');
    if(!needsDateFix(row))return row;
    return {...row,date:local?row.date:shiftDay(row.date,-1),dateAR:true};
  }
  function localBook(book){
    if(!book)return book;
    let changed=false;
    function convert(row){
      const fixed=localTime(row);
      if(row!==fixed)changed=true;
      return fixed;
    }
    const entries=(book.entries||[]).map(convert);
    const ownHead=book.ownHead&&convert(book.ownHead);
    if(!changed)return book;
    return {...book,entries,...(ownHead?{ownHead}:{})};
  }
  function planFor(book){
    // Solo cuenta lo confirmado por el guardado del gestor. No usar la hora
    // del último intento, el orden del array ni los filtros del panel.
    const entries=book?.entries||[], rules=new Set((book?.exclusions||[]).map(ruleId));
    let latest=book?.ownHead ? {...book.ownHead,ids:[...book.ownHead.ids]} : null;
    for(const row of entries){
      if(!latest || minute(row)>minute(latest))latest={date:row.date,time:row.time,ids:[]};
      if(minute(row)===minute(latest))latest.ids.push(row.id);
    }
    if(latest){
      // Chrome puede seguir ejecutando 1.3 hasta la próxima recarga. En
      // esa versión los ingresos nocturnos anteriores podrían parecer
      // nuevos. Sus ID evitan volver a abrir los comprobantes.
      const ids=new Set(latest.ids);
      for(const row of entries){
        if(row.dateAR && shiftDay(row.date,1)+'T'+row.time>=minute(latest))ids.add(row.id);
      }
      if(book.ownHead?.dateAR && shiftDay(book.ownHead.date,1)+'T'+book.ownHead.time>=minute(latest)){
        for(const id of book.ownHead.ids)ids.add(id);
      }
      latest={date:latest.date,time:latest.time,ids:[...ids]};
    }
    const pending=entries.filter(r=>!r.own && !excluded(r,rules) && incomplete(r) && !(r.retryAfter>Date.now()))
      .sort((a,b)=>(a.lastTry||0)-(b.lastTry||0)).slice(0,1000).map(({id,name})=>({id,name}));
    if(!latest)return {latest,pending};
    // Comparar también los ID de las filas anteriores que ya aparecen en
    // la página de corte, sin pedir páginas ni comprobantes adicionales
    // de operaciones conocidas. No enviar documentos, bancos ni importes.
    const known=new Set(latest.ids);
    const prior=entries.filter(r=>!known.has(r.id)).sort((a,b)=>minute(b).localeCompare(minute(a)));
    const ids=prior.slice(0,50).map(r=>r.id);
    for(const id of book.verifiedOwnIds||[])if(!known.has(id))ids.push(id);
    return {latest,pending,recent:{after:prior.length>50?minute(prior[50]):'',ids}};
  }
  function validate(row) {
    if(!row || !validId(row.id) || typeof row.name!=='string'|| row.name.length>155 || row.name.trim().length<2 ||
      !validTime(row) || !Number.isSafeInteger(row.cents) || row.cents<=0 || !['ARS','USD'].includes(row.currency))throw Error('format');
    const {id,name,date,time,currency,cents}=row;
    const entry={id,name:name.trim(),date,time,currency,cents};
    if(row.source)entry.source=sourceData(row.source);
    return entry;
  }
  function reconcile(stored,result,requested) {
    // La migración y las novedades se confirman en la misma escritura.
    const book=localBook(stored);
    const {entries,patches=[],ownIds=[],verifiedOwnIds=[],head:rawHead,dateBasis}=result;
    if(dateBasis!==undefined && dateBasis!=='AR')throw Error('format');
    const local=dateBasis==='AR';
    const head=rawHead && localTime(rawHead,local);
    if(!Array.isArray(entries) || entries.length>1000 || !Array.isArray(patches) || patches.length>1000 ||
      !Array.isArray(ownIds) || !ownIds.every(validId) ||
      !Number.isSafeInteger(result.omitted) || result.omitted<0)throw Error('format');
    const existing=book?.entries||[], known=new Map(existing.map(r=>[r.id,r])), own=new Set(ownIds);
    if(!Array.isArray(verifiedOwnIds)||!verifiedOwnIds.every(id=>own.has(id)))throw Error('format');
    let enriched=0,added=0,changed=stored!==book;
    for(const input of entries) {
      const row=localTime(validate(input),local), previous=known.get(row.id);
      if(previous) {
        if(previous.cents!==row.cents || previous.currency!==row.currency || previous.date!==row.date ||
          previous.time!==row.time || fold(previous.name)!==fold(row.name))throw Error('changed');
        continue;
      }
      known.set(row.id,{...row,status:'pending'});
      added++;
    }
    for(const patch of patches){
      const row=known.get(patch?.id);
      if(!row || !requested.delete(row.id))throw Error('format');
      if(row.own || !incomplete(row))continue;
      const old=row.source||{}, extra=patch.source?sourceData(patch.source):{};
      if(['doc','ref'].some(k=>old[k] && extra[k] && old[k]!==extra[k]))throw Error('changed');
      const merged={...row,source:{...extra,...old}};
      delete merged.lastTry;
      delete merged.retryAfter;
      // Si el comprobante no presenta un dato, evitar reabrirlo en cada
      // actualización. Una lectura interrumpida se reintenta en la siguiente.
      if(incomplete(merged)){
        merged.lastTry=Date.now();
        if(patch.source)merged.retryAfter=merged.lastTry+86400000;
      }
      if(Object.keys(extra).some(k=>!old[k] && extra[k]))enriched++;
      known.set(row.id,merged);
      changed=true;
    }
    for(const id of own){
      const row=known.get(id);
      if(row&&!row.own&&!row.arca){known.set(id,{...row,own:true});enriched++}
    }
    // Si lo más reciente son traspasos propios basta conservar los ID de
    // ese minuto, sin importes ni nombres y sin agregarlos a las listas.
    let ownHead=book?.ownHead;
    if(head){
      if(!Array.isArray(head.ids)||!head.ids.every(validId))throw Error('format');
      const ids=head.ids.filter(id=>own.has(id));
      if(ids.length && (!ownHead||minute(head)>=minute(ownHead))){
        const prior=ownHead && minute(ownHead)===minute(head)?ownHead.ids:[];
        ownHead=localTime({date:head.date,time:head.time,ids:[...new Set([...prior,...ids])]},true);
        if(ownHead.ids.length!==prior.length)changed=true;
      }
      if(ownHead && minute(ownHead)<minute(head))ownHead=null;
    }
    // De los traspasos que solo se reconocen al abrir el comprobante, basta
    // recordar los últimos ID para no volver a consultar la misma ficha.
    const verified=[...new Set([...verifiedOwnIds,...(book?.verifiedOwnIds||[])])].slice(0,50);
    if(verified.some((id,i)=>id!==book?.verifiedOwnIds?.[i]))changed=true;
    if(!added&&!enriched&&!changed)return {added,enriched};
    const value={...book,entries:[...known.values()],updated:Date.now()};
    if(verified.length)value.verifiedOwnIds=verified;
    if(ownHead)value.ownHead=ownHead;else delete value.ownHead;
    const rules=new Set((value.exclusions||[]).map(ruleId));
    const visible=value.entries.slice(existing.length).filter(r=>!r.own&&!excluded(r,rules)).length;
    return {added:visible,enriched,value,corrected:stored!==book};
  }
  function read(plan) {
    return new Promise(resolve=>{
      const runtime=window.chrome?.runtime;
      if(typeof runtime?.sendMessage!=='function')return resolve({error:'missing'});
      const timeout=setTimeout(()=>resolve({error:'interrupted'}),235000);
      try{
        runtime.sendMessage(extension,{type:'cya.billing.read.v2',trigger:'refresh',dateBasis:'AR',...plan},response=>{
          clearTimeout(timeout);
          const error=runtime.lastError;
          resolve(error?{error:/receiving end|not exist|not establish/i.test(error.message)?'missing':/port closed|channel closed/i.test(error.message)?'upgrade':'interrupted'}:response||{error:'upgrade'});
        });
      }catch{clearTimeout(timeout);resolve({error:'missing'})}
    });
  }
  function mount(host,api){
    const {create,icon}=api;
    let epoch=0,reading=false,saving=false,problem='',checked=0,omitted=0,tab='pending',month=currentMonth(),query='',page=1,waitTimer,sourceIssue='';
    const rows=()=>(api.read()?.entries||[]).filter(r=>!r.own);
    const visible=()=>{
      const rules=new Set((api.read()?.exclusions||[]).map(ruleId));
      return rows().filter(r=>r.arca||!excluded(r,rules));
    };
    const arca=window.CyAArca?.create({
      api,extension,find:id=>visible().find(r=>r.id===id),blocked:()=>reading||saving,
      async save(value){
        const token=epoch;
        saving=true;update();
        try{return await api.save(value)}
        finally{if(token===epoch){saving=false;update()}}
      },
      notify(kind){
        if(kind==='approved'){
          tab='invoiced';page=1;query=get('q').value='';update();
          api.toast('Factura autorizada. Ya puede descargar el PDF.');
        }else api.toast('El ingreso sigue en Para facturar.');
      }
    });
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
    function accounts(preferred){
      if(saving||api.masked()||!api.ready())return;
      const token=epoch;
      const dialog=create('dialog','fa-rules');
      dialog.setAttribute('aria-labelledby','fa-rules-title');
      dialog.innerHTML='<div class="fa-rule-sheet"><header><h2 id="fa-rules-title">Cuentas excluidas</h2>'+
        '<button type="button" aria-label="Cerrar" class="fa-close">'+icon('close')+'</button></header>'+
        '<p>Las exclusiones ocultan ingresos anteriores y futuros en todas las listas y los descuentan de los totales.</p>'+
        '<form><label for="fa-account">Agregar exclusión</label><select id="fa-account" required></select>'+
        '<input id="fa-direct" autocomplete="off" maxlength="155" aria-label="Nombre exacto, documento o cuenta" placeholder="Nombre exacto, documento, CBU o CVU" hidden>'+
        '<p class="fa-rule-note"></p><button class="fa-button fa-main" type="submit">Guardar exclusión</button></form>'+
        '<p class="fa-rule-result" role="status"></p><div class="fa-rule-list"></div></div>';
      host.append(dialog);
      const q=s=>dialog.querySelector(s),select=q('select'),field=q('input'),form=q('form'),message=q('[role=status]');
      const list=q('.fa-rule-list'),add=form.querySelector('button');
      const all=()=>api.read()?.exclusions||[];
      let choices=[],pending=false;
      const current=()=>dialog.open&&token===epoch&&api.ready()&&!api.masked();
      function choice(){
        return select.value.startsWith('r')?choices[Number(select.value.slice(1))]:null;
      }
      function info(){
        const direct=select.value==='direct',item=choice();
        field.hidden=!direct;field.required=direct;
        if(!direct)field.value='';
        add.disabled=pending||(!item&&!direct);
        const count=item?rows().filter(r=>excluded(r,new Set([ruleId(item)]))).length:0;
        const scope=item?.kind==='account'?'Solo esta cuenta. Otros clientes del mismo banco seguirán visibles.':
          item?.kind==='doc'?'Sin CBU/CVU visible. Se ocultarán todas las cuentas con este documento.':
          item?'Sin cuenta ni documento visible. Se ocultará este nombre exacto, incluidos los homónimos.':
          direct?'Use los 22 dígitos de una cuenta, el documento completo o el nombre tal como figura en el ingreso.':
          'Seleccione un origen de cualquier mes o ingréselo a mano.';
        q('.fa-rule-note').textContent=scope+(item?' '+count+(count===1?' ingreso coincide.':' ingresos coinciden.'):'');
      }
      function render(preselect){
        const rules=all(), ids=new Set(rules.map(ruleId)), map=new Map();
        for(const row of rows()){
          const rule=ruleFor(row),id=ruleId(rule);
          if(!ids.has(id)&&!excluded(row,ids)&&rule.key&&!map.has(id))map.set(id,rule);
        }
        choices=[...map.values()].sort((a,b)=>a.label.localeCompare(b.label,'es'));
        select.replaceChildren(new Option('Seleccionar cuenta…',''),new Option('Ingresar a mano…','direct'));
        for(const [index,rule] of choices.entries()){
          const title=rule.sender?rule.label+' · '+rule.sender:rule.label+' · Nombre exacto';
          select.add(new Option(title,'r'+index));
        }
        const index=preselect?choices.findIndex(c=>ruleId(c)===preselect):-1;
        select.value=index>=0?'r'+index:choices.length?'':'direct';
        field.value='';
        info();
        list.replaceChildren(create('h3','',rules.length?'Exclusiones guardadas · '+rules.length:'Sin exclusiones guardadas'));
        for(const rule of rules){
          const line=create('div','fa-rule-line'),text=create('div');
          text.append(create('strong','',rule.label),create('small','',rule.sender||({name:'Nombre exacto',doc:'Todas las cuentas del titular',account:'Cuenta de origen'})[rule.kind]));
          const undo=action('Quitar','',()=>saveRules(rules.filter(r=>ruleId(r)!==ruleId(rule)),false),'fa-return');
          undo.setAttribute('aria-label','Quitar exclusión de '+rule.label);
          line.append(text,undo);list.append(line);
        }
      }
      async function saveRules(rules,adding){
        if(!current()||pending||saving)return;
        const book=api.read()||{entries:[]};
        pending=saving=true;
        dialog.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);
        message.textContent='Guardando…';
        try{
          if(!await api.save({...book,exclusions:rules}))throw Error();
          if(current()){
            render();
            message.textContent=adding?'Exclusión guardada.':'Exclusión quitada. Se actualizaron las listas.';
          }
        }catch{if(current())message.textContent=help.save}
        finally{
          if(token===epoch){
            saving=pending=false;
            if(current()){dialog.querySelectorAll('button,input,select').forEach(el=>el.disabled=false);info()}
            update();
          }
        }
      }
      form.onsubmit=async e=>{
        e.preventDefault();
        if(pending||saving)return;
        const text=field.value, original=select.value;
        let rule=choice();
        if(original==='direct'){
          try{rule=await manualRule(text)}catch{message.textContent='No se pudo comprobar el número de cuenta.';return}
        }
        if(!current()||text!==field.value||original!==select.value)return;
        if(!rule?.key){message.textContent='Revise el nombre o la cantidad de dígitos.';return}
        if(all().some(other=>ruleId(other)===ruleId(rule))){message.textContent='Esta exclusión ya está guardada.';return}
        await saveRules([...all(),rule],true);
      };
      select.onchange=()=>{message.textContent='';info()};
      field.oninput=()=>{message.textContent=''};
      q('.fa-close').onclick=()=>dialog.close();
      dialog.oncancel=e=>{if(pending)e.preventDefault()};
      dialog.onclose=()=>{field.value='';dialog.remove()};
      render(preferred?ruleId(ruleFor(preferred)):null);
      dialog.showModal();
    }
    function init(){
      if(host.firstElementChild)return;
      host.innerHTML='<div class="fa-source"><div class="fa-brand">'+icon('receipt')+'</div>'+
        '<div class="fa-context"><h2>Mercado Pago</h2><p data-fact="state" role="status"></p></div>'+
        '<div data-fact="arca"></div><div data-fact="accounts"></div><div data-fact="refresh"></div></div><div data-fact="notice" role="status" hidden></div>'+
        '<div class="fa-controls"><div data-fact="filters" role="group" aria-label="Estado"></div>'+
        '<div class="fa-tools"><label class="fa-search">'+icon('search')+'<input data-fact="q" type="search" placeholder="Buscar" autocomplete="off" aria-label="Buscar remitente"></label>'+
        '<select data-fact="month" aria-label="Período"></select></div></div>'+
        '<div class="fa-paper"><div data-fact="summary"></div><div data-fact="list"></div></div>'+
        '<div class="fa-bottom"><p>Solo transferencias aprobadas de terceros. Para emitir, elija un ingreso y confirme sus datos en Para facturar. Caja se mantiene sin cambios.</p></div>';
      const refresh=action('Actualizar','refresh',onRefresh,'fa-main');
      refresh.setAttribute('aria-label','Actualizar transferencias');
      refresh.title='Actualizar transferencias';
      get('refresh').append(refresh);
      const settings=action('ARCA','',e=>arca?.open(e),'fa-setup');
      settings.title='Configurar ARCA';settings.setAttribute('aria-label',settings.title);
      get('arca').append(settings);
      const manage=action('Cuentas excluidas','bank',()=>accounts(),'fa-manage');
      manage.title='Cuentas excluidas';manage.setAttribute('aria-label',manage.title);
      get('accounts').append(manage);
      for(const [key,title] of Object.entries(filters)){
        const b=action(title,'',()=>{tab=key;page=1;update()});
        b.dataset.status=key;
        get('filters').append(b);
      }
      get('q').oninput=e=>{query=e.target.value;page=1;renderList()};
      get('month').onchange=e=>{month=e.target.value;page=1;renderList()};
      host.querySelector('.fa-bottom').append(link('Ver Actividad',activity));
    }
    // Los datos ya guardados se pueden corregir sin abrir Mercado Pago.
    async function fixDates(event){
      if(!event?.isTrusted||host.hidden||!host.contains(event.currentTarget)||
         !api.ready()||api.masked()||reading||saving)return;
      if(api.busy())return api.toast('Termine la edición en curso y vuelva a intentarlo.','error');
      const token=epoch, before=api.read();
      try{
        const fixed=localBook(before);
        if(fixed===before)return;
        saving=true;update();
        if(!await api.save({...fixed,updated:Date.now()}))throw Error('save');
        if(token===epoch){
          problem='';
          api.toast('Fechas de las transferencias corregidas.');
        }
      }catch(e){
        if(token===epoch){
          problem=e.message==='format'?'format':'save';
          api.toast(help[problem],'error');
        }
      }finally{
        if(token===epoch){saving=false;update()}
      }
    }
    function renderStatus(){
      const saved=api.read()?.updated;
      host.dataset.sync=reading?'reading':problem?'issue':checked?'done':'idle';
      const state=get('state');
      state.textContent=reading?'Leyendo Actividad y datos de origen…':checked?'Última lectura · '+stamp(checked):
        saved?'Última actualización · '+stamp(saved):'Transferencias recibidas · Último mes';
      const refresh=get('refresh').firstElementChild;
      refresh.disabled=reading||saving;
      get('arca').firstElementChild.disabled=reading||saving||api.masked()||!arca;
      get('accounts').firstElementChild.disabled=api.masked()||saving;
      const notice=get('notice');
      notice.replaceChildren();
      notice.hidden=!problem&&!omitted&&!sourceIssue;
      if(problem) {
        notice.append(create('span','',help[problem]||help.format));
        if(['profile','session','format','changed'].includes(problem))notice.append(link('Abrir Mercado Pago',activity));
        if(problem==='missing'||problem==='setup'){
          const guide=create('details');
          guide.append(create('summary','','Cómo conectar'),create('p','',
            'En chrome://extensions active el modo de desarrollador, elija Cargar extensión sin empaquetar y seleccione «Extensión Facturación» dentro del proyecto. Guarde el titular, inicie sesión en Mercado Pago y actualice aquí.'));
          notice.append(guide);
        }
      }else if(sourceIssue){
        notice.append(create('span','',sourceIssue));
      }
      if(!problem && omitted){
        notice.append(create('span','',omitted===1?'Un movimiento no se pudo identificar y quedó fuera del panel.':omitted+' movimientos no se pudieron identificar y quedaron fuera del panel.'),link('Revisar Actividad',activity));
      }
      const book=api.read();
      const reserved=book?.entries?.find(r=>r.arca?.state==='reserved');
      if(reserved&&!reading&&!saving&&!api.masked()){
        notice.hidden=false;
        const show=action('Ver ingreso','',()=>{
          month=reserved.date.slice(0,7);tab='selected';query=get('q').value='';page=1;update();
        },'fa-return');
        notice.append(create('span','','Hay una autorización por verificar del '+reserved.date.split('-').reverse().join('/')+'. Use Consultar antes de emitir otra factura.'),show);
      }
      if(!reading&&!api.masked()&&(book?.entries?.some(needsDateFix)||needsDateFix(book?.ownHead))){
        notice.hidden=false;
        const fix=action('Corregir fechas','',fixDates,'fa-return');
        fix.disabled=saving;
        notice.append(create('span','','Hay transferencias nocturnas con la fecha del día siguiente. Puede ajustarlas a la hora argentina sin consultar Mercado Pago.'),fix);
      }
    }
    function movement(row){
      const line=create('div','fa-row'), sender=create('div','fa-from');
      const name=api.masked()?'Remitente oculto':row.name;
      sender.append(create('strong','',name));
      const caption=create('div','fa-caption');
      caption.append(create('time','',row.time+' h'));
      const source=row.source, documentCell=create('div','fa-document');
      if(!api.masked()){
        if(source?.bank)caption.append(create('span','fa-bank',source.bank));
        caption.append(link('Ver detalle',activity+'/detail/'+row.id));
        const exclude=action('Excluir cuenta','',()=>accounts(row),'fa-exclude');
        exclude.disabled=saving;
        exclude.setAttribute('aria-label','Excluir cuenta de '+name);
        if(!row.arca)caption.append(exclude);
        if(source?.doc){
          documentCell.append(create('small','',source.docType),create('span','',formatDoc(source.doc)));
        }else{
          documentCell.append(create('span','fa-no-doc',reading&&!source?'Leyendo…':'Sin dato'));
          documentCell.title='Documento de origen no disponible';
        }
      }else documentCell.textContent='••••••';
      if(!api.masked()&&row.arca?.invoice){
        const i=row.arca.invoice;
        const detail=row.arca.state==='approved'?window.CyAArca.label(i)+' · CAE '+i.cae:'Autorización por verificar · '+window.CyAArca.label(i);
        sender.append(create('span','fa-fiscal',detail));
        if(i.recipient.name!==name)sender.append(create('span','fa-receiver','Para '+i.recipient.name));
      }
      sender.append(caption);
      const buttons=create('div','fa-actions');
      const add=(status,label,glyph,cl)=>{
        const b=action(label,glyph,()=>move(row.id,status),cl);
        b.disabled=saving;
        b.setAttribute('aria-label',label+' · '+name+' · '+row.time);
        buttons.append(b);
      };
      if(row.arca?.state==='approved'){
        if(!api.masked()){
          const download=action('Descargar PDF','',()=>{
            if(api.ready()&&!api.masked()&&!window.CyAArca.download(row.arca.invoice))api.toast('No se pudo generar el PDF. Revise los datos de autorización.','error');
          },'fa-download');
          download.title='Descargar factura '+window.CyAArca.label(row.arca.invoice);
          buttons.append(download);
        }
      }else if(row.status==='selected'){
        const review=action(row.arca?'Consultar':'Facturar','',e=>arca?.open(e,row.id),'fa-issue');
        review.title=row.arca?'Consultar sin volver a emitir':'Revisar destinatario y fechas antes de emitir';
        review.disabled=!arca||saving||reading||api.masked();
        buttons.append(review);
        if(!row.arca){add('pending','Desmarcar','back','fa-return');buttons.lastChild.title='Desmarcar'}
      }else if(row.status==='pending'){
        add('selected','Elegir','check','fa-choose');
        add('ignored','Omitir','','fa-skip');
      }else add('pending',row.status==='ignored'?'Recuperar':'Desmarcar','back','fa-return');
      const amount=create('span','fa-amount');
      if(api.masked())amount.textContent='••••••';
      else amount.append(create('span','',row.currency==='USD'?'US$ ':'$ '),create('span','',number.format(row.cents/100)));
      line.append(sender,documentCell,amount,buttons);
      return line;
    }
    function renderList(){
      const all=visible(), search=fold(query), documentQuery=/^[.0-9\s-]+$/.test(search)?digits(search):'';
      const matches=all.filter(r=>(!month||r.date.startsWith(month))&&
        (!search||fold(r.name+' '+(r.source?.bank||'')+' '+(r.arca?.invoice?.recipient?.name||'')).includes(search)||
          (documentQuery&&r.source?.doc?.includes(documentQuery))));
      for(const b of get('filters').children){
        b.setAttribute('aria-pressed',String(b.dataset.status===tab));
        b.disabled=saving;
      }
      const selected=matches.filter(r=>r.status===tab).sort((a,b)=>Number(b.arca?.state==='reserved')-Number(a.arca?.state==='reserved')||b.date.localeCompare(a.date)||b.time.localeCompare(a.time)||a.id.localeCompare(b.id));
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
        const texts=search?['Sin resultados','Pruebe con otro remitente o período.']:
          reading?['Consultando transferencias','Se mostrarán al completar la lectura.']:
          month&&all.some(r=>r.status===tab)?['Sin movimientos este mes','Puede consultar los ingresos de otros meses.']:
          tab==='invoiced'?['Sin facturas emitidas','Cuando ARCA autorice una factura, podrá descargarla aquí.']:
          tab==='ignored'?['Sin omisiones','Puede recuperar los movimientos que omita.']:
          tab==='selected'?['Sin transferencias elegidas','Use Elegir en Pendientes para preparar la selección.']:
          !all.length&&!checked?['Sin transferencias guardadas','Pulse Actualizar para consultar los ingresos de Mercado Pago.']:
          ['Sin transferencias pendientes','Los nuevos ingresos de terceros aparecerán aquí.'];
        empty.append(create('strong','',texts[0]),create('p','',texts[1]));
        if(search)empty.append(action('Limpiar búsqueda','',()=>{query=get('q').value='';page=1;update()},'fa-choose'));
        else if(month&&all.some(r=>r.status===tab))empty.append(action('Ver todos los meses','',()=>{month='';page=1;update()},'fa-choose'));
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
      const periods=[...new Set([currentMonth(),...rows().map(r=>r.date.slice(0,7))])].sort().reverse();
      if(month&&!periods.includes(month))month=currentMonth();
      const select=get('month');
      select.replaceChildren(new Option('Todos los meses',''),...periods.map(m=>new Option(api.monthName(m,host.clientWidth>=530).replace(' de ',' '),m)));
      select.value=month;
      if(api.masked()){
        get('q').value=query='';
        host.querySelector('dialog.fa-rules')?.remove();
      }
      if(api.masked())arca?.reset();
      get('q').disabled=api.masked();
      renderStatus();renderList();
    }
    async function move(id,status){
      if(!api.ready() || saving || !Object.hasOwn(filters,status))return;
      const token=epoch, before=api.read();
      if(status==='invoiced'||!before?.entries.some(r=>r.id===id&&!r.arca&&r.status!=='invoiced'))return;
      saving=true;update();
      try{
        const entries=before.entries.map(r=>r.id===id?{...r,status}:r);
        if(!await api.save({...before,entries}))throw Error();
      }catch{if(token===epoch)api.toast(help.save,'error')}
      finally{if(token===epoch){saving=false;update()}}
    }
    function end(token,error){
      if(token!==epoch || !api.ready())return;
      reading=false;problem=error;update();
      if(error)api.toast(help[error]||help.format,'error');
    }
    async function apply(result,token,requested){
      if(token!==epoch || !api.ready())return;
      if(result.error)return end(token,Object.hasOwn(help,result.error)?result.error:'format');
      if(api.busy()||saving){
        problem='wait';update();
        waitTimer=setTimeout(()=>apply(result,token,requested),1000);
        return;
      }
      try{
        const {value,added,enriched,corrected}=reconcile(api.read(),result,requested);
        if(value){
          saving=true;update();
          const saved=await api.save(value);
          if(token!==epoch)return;
          saving=false;
          if(!saved)return end(token,'save');
        }
        checked=Date.now();omitted=result.omitted;
        sourceIssue=planFor(api.read()).pending.length?'Quedan datos de origen por verificar. La próxima lectura retomará los comprobantes pendientes.':'';
        end(token,'');
        api.toast(added?added===1?'Se incorporó una transferencia.':'Se incorporaron '+added+' transferencias.':corrected?'Fechas de las transferencias corregidas.':enriched?'Datos de origen actualizados.':'Sin transferencias nuevas.');
      }catch(e){
        if(token!==epoch)return;
        saving=false;
        end(token,['format','changed'].includes(e.message)?e.message:'save');
      }
    }
    async function onRefresh(event){
      // Solo el botón visible puede iniciar una lectura con un clic o el teclado.
      if(!event?.isTrusted || host.hidden || !host.contains(event.currentTarget))return;
      if(!api.ready()||reading||saving)return;
      const token=epoch;
      problem=sourceIssue='';omitted=0;reading=true;update();
      let plan;
      try{plan=planFor(localBook(api.read()))}
      catch{return end(token,'format')}
      await apply(await read(plan),token,new Set(plan.pending.map(r=>r.id)));
    }
    function reset(){
      arca?.reset();epoch++;clearTimeout(waitTimer);
      reading=saving=false;checked=omitted=0;tab='pending';month=currentMonth();sourceIssue=query=problem='';page=1;
      host.replaceChildren();
    }
    // El HTML anterior llama a start al iniciar sesión. Solo repintar los datos guardados.
    return {show:update,update,start:update,reset};
  }
  window.CyAFacturacion={mount};
})();
