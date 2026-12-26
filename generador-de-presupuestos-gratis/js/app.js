'use strict';
(()=>{
  const workerURL='./sw.js'+new URL(document.currentScript.src).search;
  const $=id=>document.getElementById(id), all=selector=>document.querySelectorAll(selector);
  const icon=name=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
  const safe=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const db=StorageDB, M=Model;
  let p,d,year,counter,viewRecord,records=[],page=0,pages=[],debounce,toastTimer,issuing=false;
  function notify(message){
    clearTimeout(toastTimer);
    $('toast').textContent=message;$('toast').hidden=false;
    toastTimer=setTimeout(()=>$('toast').hidden=true,3600);
  }
  function problem(message){$('problem').hidden=false;$('problem').textContent=message}
  function dialog(title,body,actions=[]){
    $('dialogTitle').textContent=title;$('dialogBody').innerHTML=body;
    const actionsEl=$('actions');actionsEl.replaceChildren();
    for(const [label,callback,style='outline'] of actions){
      const button=document.createElement('button');button.className=style;button.textContent=label;
      button.onclick=()=>{$('modal').close();if(callback)callback()};
      actionsEl.append(button);
    }
    if(!$('modal').open)$('modal').showModal();
  }
  function expand(id,open){
    const el=$(id),btn=document.querySelector('[aria-controls="'+id+'"]');
    el.hidden=!open;btn?.setAttribute('aria-expanded',String(open));
    if(id==='profileFields')$('profileSummary').hidden=open;
    if(['extraP','extraC','cfgExtra'].includes(id))btn.firstChild.textContent=open?'Menos datos':'Más datos';
  }
  function clearError(el){
    if(!el?.hasAttribute('aria-invalid'))return;
    el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');
    if(el.id==='start')el.setAttribute('aria-describedby','numberHelp');
    if(el.hasAttribute('data-temp-label')){
      el.removeAttribute('aria-label');el.removeAttribute('data-temp-label');
    }
    $('fieldError')?.remove();
  }
  function error(id,msg){
    if($('zoom').open)$('zoom').close();
    const el=$(id);
    if(!el){notify(msg);return false}
    clearError(document.querySelector('[aria-invalid=true]'));
    for(let a=el.parentElement;a&&a!==document.body;a=a.parentElement)if(a.hidden)expand(a.id,true);
    // Evita que el mensaje pase a formar parte del nombre accesible del campo.
    if(!el.hasAttribute('aria-label')&&el.labels?.length){
      el.setAttribute('aria-label',el.labels[0].innerText.trim());
      el.setAttribute('data-temp-label','');
    }
    $('toast').hidden=true;
    const hint=document.createElement('span');
    hint.id='fieldError';hint.setAttribute('role','alert');hint.textContent=msg;
    (el.closest('[data-row],.inputgroup')||el).after(hint);
    el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby',hint.id);
    el.focus({preventScroll:true});el.scrollIntoView({block:'center'});
    return false;
  }
  function personFields(prefix){
    const customer=prefix==='c',cfg=prefix==='cfg';
    const bind=k=>' id="'+prefix+'-'+k+'" '+(cfg?'data-conf="'+k+'"':'data-bind="'+prefix+'.'+k+'"');
    const tax=customer?'<div class="formlabel">Documento<div class="inputgroup"><button type="button" data-choice="docType" aria-label="Tipo de documento"'+bind('docType')+'></button><input'+bind('doc')+' inputmode="numeric" aria-label="Número de documento" placeholder="Número" maxlength="14"></div></div>':
      '<label>CUIT<input '+bind('taxId')+' inputmode="numeric" placeholder="11 dígitos" maxlength="14"></label>';
    const phoneLabel=customer?'WhatsApp del cliente':cfg?'WhatsApp':'Tu WhatsApp';
    return '<label>'+phoneLabel+'<input type="tel" '+bind('phone')+' maxlength="35" placeholder="Código de área y número"></label>'+
      '<label>Correo electrónico<input type="email" '+bind('email')+' maxlength="120" placeholder="nombre@ejemplo.com" autocapitalize="none"></label>'+
      '<label class="all">Dirección<input '+bind('address')+' placeholder="Calle, número y localidad" maxlength="160"></label>'+
      tax+'<label>Condición frente al IVA<button type="button" data-choice="iva" aria-label="Condición frente al IVA"'+bind('iva')+'></button></label>';
  }
  function renderItems(){
    $('items').innerHTML=d.items.map((r,i)=>{
      const n=i+1;
      return '<div class="itemgrid" data-row="'+i+'">'+
       '<label class="concept"><textarea id="item-'+i+'" aria-label="Concepto '+n+'" data-key="name" rows="1" maxlength="450" placeholder="Producto o servicio" enterkeyhint="next">'+safe(r.name)+'</textarea></label>'+
       '<label class="quantity"><span>Cantidad</span><input id="qty-'+i+'" aria-label="Cantidad '+n+'" inputmode="decimal" data-number="quantity" data-key="q" value="'+safe(Numbers.display(r.q,'quantity'))+'" maxlength="24" enterkeyhint="next"></label>'+
       '<label class="unit"><span>Precio unitario</span><span class="pricebox"><span class="symbol" aria-hidden="true"></span><input id="price-'+i+'" aria-label="Precio unitario '+n+'" data-number="money" data-key="value" value="'+safe(Numbers.display(r.value,'money'))+'" maxlength="32" inputmode="decimal" placeholder="0,00" enterkeyhint="done"></span></label>'+
       '<label class="subtract"><input type="checkbox" aria-label="Restar concepto '+n+'" data-key="sub" '+(r.sub?'checked':'')+'>Restar del total</label>'+
       '<output id="amount-'+i+'" aria-label="Importe '+n+'"></output>'+
       (d.items.length>1?'<button class="icon" data-action="del" aria-label="Eliminar concepto '+n+'" title="Eliminar">'+icon('trash-2')+'</button>':'')+'</div>';
    }).join('');
  }
  const getRecord=()=>({p,d,ts:Date.now(),year,number:counter.next});
  function preview(){
    const empty=!viewRecord&&!d.client.name.trim()&&!d.client.doc&&!d.client.address&&!d.client.iva&&!d.client.email&&!d.client.phone;
    pages=QuotePDF.layout(viewRecord||getRecord(),empty&&!p.name.trim());
    page=Math.min(pages.length-1,page);
    turn(0);
  }
  function turn(step){
    page=Math.min(pages.length-1,Math.max(0,page+step));
    if(!viewRecord&&wide.matches)$('paper').replaceChildren(QuotePDF.svg(pages[page]));
    if($('zoom').open){
      $('large').replaceChildren(QuotePDF.svg(pages[page]));$('zoomArea').scrollTop=0;
    }
    all('.pagination').forEach(el=>el.hidden=pages.length===1);
    all('.pager').forEach(el=>el.textContent=(page+1)+' / '+pages.length);
    all('[data-page]').forEach(el=>el.disabled=+el.dataset.page<0?page===0:page===pages.length-1);
  }
  const wide=matchMedia('(min-width: 901px)');
  function setZoom(big){
    $('large').classList.toggle('big',big);
    $('zoomScale').setAttribute('aria-pressed',String(big));
    $('zoomScale').setAttribute('aria-label',big?'Ajustar página':'Ampliar página');
    $('zoomScale').innerHTML=icon(big?'minimize-2':'maximize-2');
  }
  function zoom(record=null){
    viewRecord=record;page=record?0:page;
    setZoom(false);$('zoom').showModal();preview();
    $('zoomArea').scrollLeft=0;
  }
  function hasDraft(){
    const empty=JSON.stringify(M.draft(p));
    if(JSON.stringify(d)!==empty)return true;
    // El historial puede haber quedado abierto mientras se editaba en otra pestaña.
    try{
      const stored=db.get('draft');
      return !!stored&&JSON.stringify(stored)!==empty;
    }catch{return true}
  }
  // En navegadores sin field-sizing, la descripción del concepto también crece al escribir.
  function fitConcept(el){
    if(!el.clientWidth)return;
    el.style.height='auto';
    el.style.height=(el.scrollHeight+2)+'px';
  }
  const autoHeight=CSS.supports('field-sizing','content');
  function fitItems(){
    if(!autoHeight)all('.concept textarea').forEach(fitConcept);
  }
  function update(instant=false){
    // Se puede abrir directamente Historial o Configuración antes de crear las filas.
    if($('nuevo').hidden||!counter||!$('amount-0'))return;
    const calc=M.calculate(d);
    const invalidPrice=document.querySelector('[data-key="value"][aria-invalid=true]');
    if(invalidPrice&&!calc.issues.some(([id])=>id===invalidPrice.id))clearError(invalidPrice);
    $('number').innerHTML='N° '+M.serial(counter.next,year)+icon('pencil');
    $('today').textContent=matchMedia('(max-width: 580px)').matches?M.date(Date.now()):new Date().toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric'});
    $('totalcode').textContent=d.code;
    $('paymentSummary').textContent=[d.payment,M.validity(d),calc.fee?'Recargo '+M.percent(calc.fee):''].filter(Boolean).join(' · ');
    $('workSummary').textContent=d.work.trim().slice(0,120);
    const money=x=>M.currency(x,d.code);
    $('total').textContent=money(calc.total);$('total').classList.toggle('long',money(calc.total).length>=14);
    $('exchange').hidden=d.code!=='USD';$('feeField').hidden=!M.card(d.payment);
    all('[data-currency]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.currency===d.code)));
    const multiple=d.items.length>1;
    $('items').classList.toggle('multiple',multiple);
    $('concepts').classList.toggle('usd',d.code==='USD');
    let n=0;
    d.items.forEach((row,i)=>{
      const empty=!row.name.trim()&&!row.value.trim()&&row.q==='1'&&!row.sub;
      const total=empty?0:calc.rows[n++].amount;
      const amount=$('amount-'+i),line=amount.closest('[data-row]');
      amount.textContent=money(total);
      amount.classList.toggle('long-amount',amount.textContent.length>14);
      line.classList.toggle('long-qty',$('qty-'+i).value.length>5);
      line.querySelector('.pricebox').classList.toggle('compact',$('price-'+i).value.length>10);
      line.querySelector('.symbol').textContent=d.code==='USD'?'US$':'$';
      line.querySelector('.subtract').hidden=!multiple&&!row.sub;
      line.classList.toggle('simple',!multiple&&!row.sub&&row.q==='1'&&!calc.disc&&!calc.fee);
      line.classList.toggle('negative',!!row.sub);
    });
    $('discountBtn').querySelector('span').textContent=calc.disc?'Descuento '+M.percent(calc.disc).replace(' ',''):'Descuento';
    const breakdown=$('breakdown');
    breakdown.hidden=!calc.disc&&!calc.fee;
    breakdown.replaceChildren();
    const entry=(name,value)=>breakdown.insertAdjacentHTML('beforeend','<div class="row"><span>'+name+'</span><b>'+money(value)+'</b></div>');
    if(!breakdown.hidden){
      entry('Subtotal',calc.subtotal);
      if(calc.disc)entry('Descuento · '+M.percent(calc.disc),-calc.discounted);
      if(calc.fee)entry('Recargo · '+M.percent(calc.fee),calc.surcharge);
    }
    clearTimeout(debounce);
    if(wide.matches||$('zoom').open){
      if(instant)preview();else debounce=setTimeout(preview,145);
    }
  }
  const issuerFields=['name','phone','email','address','taxId','iva'];
  function savedMark(config=false){
    let stored;
    try{stored=db.get('profile')}catch{stored=null}
    const saved=stored?.name?.trim()&&issuerFields.every(key=>{
      const value=config?$('cfg-'+key).value:p[key];
      return value===(stored[key]??'');
    });
    all(config?'#cfgIssuer .saved-mark':'#issuer .saved-mark').forEach(el=>el.hidden=!saved);
  }
  // Un cambio en el cliente o los conceptos no debe sobrescribir al emisor.
  const pending=new Set();
  function persist(which='both'){
    if(which!=='draft')pending.add('profile');
    if(which!=='profile')pending.add('draft');
    try{
      for(const key of pending){
        db.set(key,key==='profile'?p:d);
        pending.delete(key);
        if(key==='profile')savedMark(!$('configuracion').hidden);
      }
      $('problem').hidden=true;
      return true;
    }catch{
      savedMark(!$('configuracion').hidden);
      problem('No se pudieron guardar los cambios en este navegador. Revisá el espacio disponible antes de salir.');
      return false;
    }
  }
  function changed(instant=false){persist('draft');update(instant)}
  function setField(el,value){
    clearError(el);
    Choices.set(el,el.dataset.number?Numbers.display(value,el.dataset.number):value);
  }
  function editIssuer(key,value){
    p[key]=value;
    persist('profile');
  }
  function loadProfile(){
    const profile={...M.profile(),...db.get('profile')};
    if('share' in profile){
      delete profile.share;
      try{db.set('profile',profile)}catch{pending.add('profile')}
    }
    return profile;
  }
  function fillForm(){
    page=0;
    clearError(document.querySelector('[aria-invalid=true]'));
    savedMark();
    $('profileName').textContent=p.name.trim();
    expand('profileFields',wide.matches||!p.name.trim());
    expand('extraP',false);expand('extraC',false);
    expand('paymentFields',d.payment==='Otro'&&!d.terms.trim());
    expand('workFields',false);
    all('[data-bind]').forEach(el=>{
      const [parent,key]=el.dataset.bind.split('.');
      setField(el,({d,p,c:d.client})[parent][key]);
    });
    renderItems();expand('discountFields',!!d.discount);
    update(true);fitItems();
  }
  function input(event){
    const el=event.target;clearError(el);
    if(el.id==='c-docType')clearError($('c-doc'));
    if(el.id==='payment'){
      clearError($('terms'));
      if(!M.card(el.value))clearError($('fee'));
    }
    if(event.isComposing&&el.dataset.number)return;
    const subtract=Numbers.input(event);
    if(el.dataset.bind){
      const [root,key]=el.dataset.bind.split('.');
      if(root==='p'){
        editIssuer(key,el.value);update();return;
      }
      (root==='d'?d:d.client)[key]=Numbers.read(el);
    }else if(el.dataset.key){
      const i=+el.closest('[data-row]').dataset.row;
      if(!autoHeight&&el.dataset.key==='name')fitConcept(el);
      if(el.dataset.key==='value'&&subtract){
        d.items[i].sub=true;
        el.closest('[data-row]').querySelector('[data-key=sub]').checked=true;
      }
      d.items[i][el.dataset.key]=el.type==='checkbox'?el.checked:Numbers.read(el);
    }else return;
    changed();
  }
  function validateParty(prefix,person,required=false){
    if(required&&!person.name.trim())return error(prefix+'-name','Escribí tu nombre o el de tu negocio.');
    if(!$(prefix+'-email').validity.valid)return error(prefix+'-email','Revisá el correo electrónico.');
    const doc=person.doc||person.taxId||'';
    const dni=person.docType==='DNI';
    if(doc.trim()&&!(dni?/^\d{6,8}$/:/^\d{11}$/).test(doc.replace(/[.\s-]/g,'')))
      return error(prefix+(prefix==='c'?'-doc':'-taxId'),dni?'El DNI debe tener entre 6 y 8 dígitos.':'El CUIT debe tener 11 dígitos.');
    return true;
  }
  function validDays(el,value){
    return /^[1-9]\d{0,3}$/.test(value)||error(el,'Ingresá entre 1 y 9999 días de vigencia.');
  }
  function validate(){
    if(!validateParty('p',p,true)||!validateParty('c',d.client))return false;
    const issue=M.calculate(d).issues[0];
    if(issue)return error(...issue);
    if(!validDays('days',d.days))return false;
    if(d.payment==='Otro'&&!d.terms.trim())return error('terms','Detallá la forma de pago.');
    return true;
  }
  function download(file,record){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(file);
    a.download='Presupuesto-'+record.year+'-'+M.pad(record.number)+'.pdf';
    a.rel='noopener';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),120000);
  }
  async function copyPDF(record,share=false){
    try{
      const file=await db.blob(record.key)||QuotePDF.pdf(record);
      if(share){
        const files=[new File([file],'Presupuesto-'+record.year+'-'+M.pad(record.number)+'.pdf',{type:'application/pdf'})];
        if(navigator.canShare?.({files}))return await navigator.share({files,title:'Presupuesto'});
        return notify('Para compartir, descargá el PDF y abrilo desde tus archivos.');
      }
      download(file,record);
    }catch(e){if(e.name!=='AbortError')notify('No se pudo recuperar el PDF en este dispositivo.')}
  }
  async function refreshCounter(){
    const current=new Date().getFullYear();
    const sequence=await db.counter(current);
    year=current;counter=sequence;
  }
  function configNumber(keepEdit=false){
    const field=$('start');
    if(!keepEdit||field.value===field.defaultValue)field.value=counter.next;
    field.defaultValue=counter.next;
    $('year').textContent='· '+year;
  }
  async function refreshConfigNumber(){
    await refreshCounter();
    configNumber(true);
  }
  async function issue(){
    if(issuing)return;
    if(viewRecord)return copyPDF(viewRecord);
    if(!validate())return;
    issuing=true;all('.issue').forEach(el=>el.disabled=true);
    try{
      if(year!==new Date().getFullYear())await refreshCounter();
      const rec=structuredClone(getRecord());
      rec.key=year+'-'+rec.number;
      const file=QuotePDF.pdf(rec);
      if(!file||file.size<1000)throw new Error('No se pudo generar el PDF.');
      await db.issue(rec,file,Metrics.enabled);
      if($('zoom').open)$('zoom').close();
      Metrics.schedule(0);
      counter={next:rec.number+1,min:rec.number+1};
      // Durante la emisión otra pestaña puede haber guardado un presupuesto distinto.
      d=M.draft(p);
      try{
        const stored=db.get('draft');
        if(!stored||JSON.stringify(stored)===JSON.stringify(rec.d))persist('draft');
        else pending.delete('draft');
      }catch{persist('draft')}
      fillForm();window.scrollTo(0,0);
      let ok=true;try{download(file,rec)}catch{ok=false}
      navigator.storage?.persist?.().catch(()=>{});
      const actions=[['Volver a descargar',()=>copyPDF(rec)]];
      if(navigator.share)actions.push(['Compartir',()=>copyPDF(rec,true)]);
      actions.push(['Nuevo presupuesto',()=>window.scrollTo(0,0),'primary']);
      dialog('Presupuesto emitido','<p>Guardamos el <b>N° '+M.serial(rec.number,year)+'</b> en el historial de este dispositivo.'+(ok?'':' Si la descarga no comenzó, tocá «Volver a descargar».')+'</p>',actions);
    }catch(e){
      if($('zoom').open)$('zoom').close();
      await refreshCounter();update();
      dialog('No se pudo emitir','<p>'+safe(e.name==='QuotaExceededError'?'El almacenamiento del navegador está lleno. Guardá tus PDF y liberá espacio.':e.message)+'</p>',[['Entendido',null,'primary']]);
    }finally{issuing=false;all('.issue').forEach(el=>el.disabled=false)}
  }
  const preferences=['payment','days','dayType','clauses','fee'];
  const initialValues=new Map();
  function fillSettings(keepEdits=false){
    all('[data-conf]').forEach(el=>{
      const key=el.dataset.conf;
      if(keepEdits&&preferences.includes(key)&&Numbers.read(el)!==initialValues.get(key))return;
      if(!keepEdits||Numbers.read(el)!==p[key])setField(el,p[key]);
      initialValues.set(key,Numbers.read(el));
    });
  }
  function fillConfig(){
    fillSettings();
    configNumber();
    savedMark(true);
  }
  async function saveConfig(){
    try{await refreshConfigNumber()}catch{return error('start','No se pudo consultar la numeración. Volvé a intentar.')}
    if(!pending.has('profile')){
      try{p=loadProfile();fillSettings(true)}
      catch{problem('No se pudo consultar la configuración guardada. Volvé a intentar.');return}
    }
    const next={...p};
    all('[data-conf]').forEach(el=>next[el.dataset.conf]=Numbers.read(el).trim());
    if(!validateParty('cfg',next))return;
    const n=$('start').value.trim();
    const changedNumber=n!==$('start').defaultValue;
    if(changedNumber&&(!/^\d{1,9}$/.test(n)||+n<counter.min))return error('start','Usá un número desde '+counter.min+' hasta 999999999.');
    if(!validDays('cfg-days',next.days))return;
    if(M.decimal(next.fee||'0',2,10000)===null)return error('cfg-fee','Ingresá un porcentaje entre 0 y 100.');
    try{
      // Un guardado de preferencias nunca debe reescribir una secuencia ajena.
      if(changedNumber)await db.start(year,+n);
      // Configuración puede seguir abierta mientras se edita en otra pestaña.
      if(!pending.has('draft'))d=db.get('draft')||d;
      for(const key of preferences){
        if(d[key]===undefined||d[key]===p[key])d[key]=next[key];
      }
      p=next;counter.next=+n;
      if(!persist())return;
      navigator.storage?.persist?.().catch(()=>{});
      location.hash='nuevo';notify('Configuración guardada');
    }catch(e){error('start',e.message)}
  }
  function duplicate(value){
    const copy=()=>{d=structuredClone(value);persist('draft');location.hash='nuevo'};
    if(hasDraft())
      dialog('¿Reemplazar el borrador?','<p>Se perderán los cambios del presupuesto actual. Tus datos y el historial se conservan.</p>',[['Cancelar'],['Reemplazar',copy,'primary']]);
    else copy();
  }
  function list(){
    const q=$('search').value.toLowerCase().trim();
    $('records').replaceChildren();
    const visible=records.filter(r=>(r.d.client.name+' '+M.serial(r.number,r.year)).toLowerCase().includes(q));
    if(!visible.length){
      $('records').innerHTML='<div class="empty">'+icon('file-text')+'<h2>'+(q?'Sin resultados':'Todavía no emitiste presupuestos')+'</h2><p>'+(q?'Probá con otro nombre o número.':'Cuando descargues tu primer PDF, lo vas a encontrar acá.')+'</p></div>';return;
    }
    for(const r of visible){
      const div=document.createElement('div');div.className='record';
      div.innerHTML='<div class="record-info"><h3>'+safe(r.d.client.name.trim()||'Sin cliente')+'</h3><small>N° '+M.serial(r.number,r.year)+' · '+M.date(r.ts)+'</small></div><strong>'+M.currency(M.calculate(r.d).total,r.d.code)+'</strong>';
      const tools=document.createElement('div');tools.className='tools';
      const actions=[['eye','Ver',()=>zoom(r)],['download','Descargar PDF',()=>copyPDF(r)],['copy','Duplicar',()=>duplicate(r.d)]];
      if(navigator.share)actions.push(['share','Compartir PDF',()=>copyPDF(r,true)]);
      actions.push(['trash-2','Eliminar copia local',()=>dialog('¿Eliminar del historial?','<p>Se borrará el presupuesto '+M.serial(r.number,r.year)+' de este dispositivo. El número ya emitido no se reutilizará.</p>',[['Cancelar'],['Eliminar',async()=>{await db.remove(r.key);records=await db.all();list()},'primary']])]);
      for(const [ico,label,fn] of actions){
        const b=document.createElement('button');b.className='icon';b.title=label;
        b.setAttribute('aria-label',label);b.innerHTML=icon(ico)+'<span>'+label.split(' ')[0]+'</span>';b.onclick=fn;tools.append(b);
      }
      div.append(tools);$('records').append(div);
    }
  }
  const legalPage='terminos-y-privacidad';
  let screen='',returnToConfig=false,configY=0;
  async function route(){
    Choices.close();
    const names=['nuevo','historial','configuracion',legalPage],target=location.hash.slice(1);
    const name=names.includes(target)?target:'nuevo';
    const legal=name===legalPage,back=screen===legalPage&&returnToConfig&&name==='configuracion';
    if(legal){
      returnToConfig=screen==='configuracion';
      configY=window.scrollY;
    }
    screen=name;
    document.querySelector('.site').hidden=legal;
    document.title=legal?$('legalTitle').textContent:'Generador de presupuestos';
    clearError(document.querySelector('[aria-invalid=true]'));
    all('dialog[open]').forEach(el=>el.close());
    names.forEach(k=>$(k).hidden=k!==name);
    all('nav a').forEach(a=>a.hash==='#'+name?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    if(legal){
      window.scrollTo(0,0);$('legalTitle').focus({preventScroll:true});return;
    }
    if(back){
      // Consultar el texto no descarta preferencias en edición.
      window.scrollTo(0,configY);$('legalLink').focus({preventScroll:true});return;
    }
    await refreshCounter();
    if(name==='configuracion')fillConfig();
    if(name==='historial'){records=await db.all();list()}
    if(name==='nuevo')fillForm();
    window.scrollTo(0,0);
  }
  async function install(){
    const button=$('install'),request=window.installOffer;
    if(button.hidden||button.disabled)return;
    if(request){
      button.disabled=true;
      window.installOffer=null;
      try{
        await request.prompt();
        const choice=await request.userChoice;
        if(!button.hidden&&choice.outcome==='accepted')notify('Instalación solicitada.');
        return;
      }catch{if(button.hidden)return}
      finally{button.disabled=false}
    }
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const msg=location.protocol==='file:'?'Para instalar la aplicación, abrí el generador desde su sitio web con HTTPS.':
      ios?'Abrí esta página en Safari. Tocá Compartir, elegí «Agregar a inicio» o «Añadir a la pantalla de inicio» y confirmá con «Agregar».':
      /android/i.test(navigator.userAgent)?'En Chrome, abrí el menú de los tres puntos y elegí «Instalar aplicación» o «Agregar a la pantalla principal».':
      'En Chrome o Edge, usá el ícono de instalación en la barra de direcciones o elegí «Instalar» en el menú del navegador. En Safari para Mac, usá Archivo y «Agregar al Dock».';
    dialog('Instalar aplicación','<p>'+msg+'</p>',[['Entendido',null,'primary']]);
  }
  function registerEvents(){
    all('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon));
    $('extraP').innerHTML=personFields('p');$('extraC').innerHTML=personFields('c');$('cfgExtra').innerHTML=personFields('cfg');
    Choices.init(icon);
    Numbers.init(document.querySelector('main'));
    all('[aria-controls]:not([data-choice])').forEach(btn=>btn.onclick=()=>{
      const key=btn.getAttribute('aria-controls');expand(key,$(key).hidden);
      if(key==='discountFields'&&!$(key).hidden)$('discount').focus();
      if(key==='profileFields')$('p-name').focus();
      if(key==='workFields'&&!$(key).hidden)$('work').focus();
    });
    all('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
    all('dialog').forEach(el=>el.addEventListener('click',e=>{
      if(e.target!==el)return;
      const r=el.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY>r.bottom||e.clientY<r.top)el.close();
    }));
    $('nuevo').addEventListener('input',input);
    $('configuracion').addEventListener('input',e=>{
      const el=e.target;
      clearError(el);
      Numbers.input(e);
      if(issuerFields.includes(el.dataset.conf))editIssuer(el.dataset.conf,el.value);
    });
    window.addEventListener('storage',e=>{
      if(e.key!==null&&e.key!==db.base+':profile')return;
      if(e.newValue&&!pending.has('profile')){
        p=loadProfile();
        if(screen==='configuracion'||(screen===legalPage&&returnToConfig))fillSettings(true);
        for(const key of issuerFields){
          const field=$('p-'+key);
          if(field.value!==p[key])setField(field,p[key]);
        }
        $('profileName').textContent=p.name.trim();
        if(!p.name.trim())expand('profileFields',true);
        if(!$('nuevo').hidden)update();
      }
      savedMark(!$('configuracion').hidden);
    });
    $('items').onclick=e=>{
      const btn=e.target.closest('button');if(!btn)return;
      e.preventDefault();
      const i=+btn.closest('[data-row]').dataset.row;
      d.items.splice(i,1);
      renderItems();changed(true);fitItems();
    };
    $('nuevo').addEventListener('keydown',e=>{
      if(e.key!=='Enter'||e.isComposing)return;
      const el=e.target;
      if(el.getAttribute('enterkeyhint')==='next'){
        const fields=[...all('#nuevo input:not([type=checkbox]),#nuevo textarea')].filter(field=>field.getClientRects().length);
        e.preventDefault();fields[fields.indexOf(el)+1]?.focus();
      }else if(el.dataset.key==='value'){
        e.preventDefault();
        if(wide.matches)$('add').click();else el.blur();
      }
    });
    $('items').addEventListener('focusin',e=>{
      if(e.target.dataset.key==='q'&&e.target.value==='1')e.target.select();
    });
    $('add').onclick=()=>{
      d.items.push(M.emptyRow());renderItems();changed();fitItems();$('item-'+(d.items.length-1)).focus();
    };
    all('[data-currency]').forEach(btn=>btn.onclick=()=>{
      if(d.code===btn.dataset.currency)return;
      if(btn.dataset.currency!=='USD')clearError($('rate'));
      d.code=btn.dataset.currency;changed(true);
      if(d.code==='USD')$('rate').focus();
      if(d.items.some(r=>r.value))notify('Cambió la moneda. Los precios no se convierten.');
    });
    $('number').onclick=()=>{location.hash='configuracion';setTimeout(()=>{if(!$('configuracion').hidden)$('start').focus()},180)};
    $('save').onclick=saveConfig;
    $('legalBack').onclick=e=>{
      if(returnToConfig){e.preventDefault();history.back()}
      else{e.preventDefault();location.replace('#configuracion')}
    };
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&screen===legalPage)$('legalBack').click();
    });
    $('search').oninput=list;
    $('expand').onclick=$('mobilePreview').onclick=$('paper').onclick=()=>zoom();
    $('zoom').onclose=()=>{viewRecord=null;page=0;$('large').replaceChildren();if(wide.matches&&!$('nuevo').hidden)preview()};
    $('zoomScale').onclick=()=>setZoom(!$('large').classList.contains('big'));
    all('[data-page]').forEach(el=>el.onclick=()=>turn(+el.dataset.page));
    all('.issue').forEach(b=>b.onclick=issue);
    $('install').hidden=Metrics.standalone();$('install').onclick=install;
    window.addEventListener('appinstalled',()=>{$('install').hidden=true;window.installOffer=null});
    window.addEventListener('hashchange',route);
    matchMedia('(max-width: 580px)').addEventListener('change',()=>{if(!viewRecord)update()});
    wide.addEventListener('change',()=>{
      if(wide.matches)expand('profileFields',true);
      if(!viewRecord)update(true);
    });
    if(!autoHeight)window.addEventListener('resize',fitItems);
    // En celulares el teclado puede reducir solo el área visible, sin mover la barra inferior.
    function revealField(){
      const field=document.activeElement;
      if(!$('historial').hidden||wide.matches||!field?.matches('main input:not([type=checkbox]),main textarea,main [data-choice]'))return;
      const viewport=window.visualViewport;
      const top=viewport?.offsetTop||0;
      const bar=document.querySelector($('nuevo').hidden?'.savebar':'.summary');
      const bottom=Math.min(top+(viewport?.height||innerHeight),bar.getBoundingClientRect().top);
      const rect=field.getBoundingClientRect();
      if(rect.height>bottom-top-16)return;
      if(rect.bottom>bottom-8)window.scrollBy(0,rect.bottom-bottom+12);
      else if(rect.top<top+8)window.scrollBy(0,rect.top-top-12);
    }
    document.addEventListener('focusin',()=>requestAnimationFrame(revealField));
    window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(revealField));
    document.addEventListener('visibilitychange',async()=>{
      if(!document.hidden&&!$('configuracion').hidden){
        try{await refreshConfigNumber()}catch{problem('No se pudo actualizar la numeración.')}
      }
      if(!document.hidden&&!$('nuevo').hidden&&!issuing){
        await refreshCounter();if(!viewRecord)update();
      }
    });
  }
  async function boot(){
    try{
      await Promise.all([db.open(),QuotePDF.prepare()]);
      p=loadProfile();d=db.get('draft')||M.draft(p);
      registerEvents();await route();Metrics.prepare();
      if('serviceWorker' in navigator&&location.protocol!=='file:'){
        navigator.serviceWorker.register(workerURL,{updateViaCache:'none'}).catch(()=>notify('No se pudo activar el uso sin conexión.'));
      }
    }catch(e){
      console.error(e);problem('No se pudo iniciar el generador. Revisá que tu navegador permita guardar datos en este sitio y recargá la página.');
    }finally{
      setTimeout(()=>{$('splash').classList.add('done');setTimeout(()=>$('splash').remove(),220)},Math.max(0,300-performance.now()));
    }
  }
  boot();
})();
