'use strict';
(function(M){
  const {esc:e,normalize,valid,period,today}=M;
  const labels={sent:'Enviado',failed:'No enviado',pending:'En proceso',unknown:'Por verificar'};
  const svg={
    clip:'<path d="m20 12-8 8A6 6 0 0 1 3.5 11.5l9-9a4.2 4.2 0 0 1 6 6l-9 9a2.2 2.2 0 0 1-3.1-3.1l8.4-8.4"/>',
    send:'<path d="M21 3 3 10.5l7.5 3L14 21zM21 3 10.5 13.5"/>',
    desktop:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-4 0h8"/>',
    mobile:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18.5h2"/>',
    sliders:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
    code:'<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
    chevron:'<path d="m6 9 6 6 6-6"/>'
  };
  const kind=(t)=>t.stage?'Caja':t.pdf?'PDF':'Correo';
  const bytes=n=>n<1024*1024?Math.ceil(n/1024)+' KB':(n/1048576).toLocaleString('es-AR',{maximumFractionDigits:1})+' MB';
  const fold=s=>normalize(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const stamp=at=>new Date(at).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short'});
  const refMonth=()=>today().slice(0,7);
  const option=(v,title,chosen)=>`<option value="${e(v)}" ${chosen===v?'selected':''}>${e(title)}</option>`;
  const disabled=on=>on?'disabled':'';
  const templateCopy=t=>({...t,design:t.design||'nota',html:t.html||''});
  const contactsForPicker=c=>!c.archived&&['current','past','support'].includes(c.group);
  const selectedContact=c=>({id:c.id,name:c.name,email:normalize(c.email)});
  const previewExample={name:'María López',amount:'$ 120.000',detail:'Cuota 3 de 12'};
  const stepFor=(month,cfg)=>today()>M.dueDate(month,cfg.deadline)?'saldo':'aviso';
  const now=()=>Date.now();
  const statuses=h=>h.status==='pending'&&now()-h.at>=120000?'unknown':h.status;
  function mount(host,api){
    const $=q=>host.querySelector(q),all=q=>[...host.querySelectorAll(q)];
    const ico=k=>svg[k]?`<svg class="ic" aria-hidden="true" viewBox="0 0 24 24">${svg[k]}</svg>`:api.icon(k);
    const btn=(key,text,icon,cl='',attrs='')=>`<button type="button" class="co-btn ${cl}" data-co="${key}" ${attrs}>${icon?ico(icon):''}${text?'<span>'+e(text)+'</span>':''}</button>`;
    const sym=(key,label,icon,attrs='')=>btn(key,'',icon,'co-icon',`title="${e(label)}" aria-label="${e(label)}" ${attrs}`);
    const drop=(key,label,opts)=>`<span class="co-select">${ico('chevron')}<select id="co-${key}" aria-label="${label}">${opts}</select></span>`;
    const hint=(text)=>`<p class="co-hint">${e(text)}</p>`;
    const tell=(msg)=>api.toast(msg,'error');
    const devices=phone=>`<div class="co-tabs co-devices" role="group" aria-label="Tamaño de la vista previa">${sym('desktop','Computadora','desktop',`aria-pressed="${!phone}"`)}${sym('mobile','Celular','mobile',`aria-pressed="${phone}"`)}</div>`;
    const previewFrame=phone=>`<div class="co-frame" data-phone="${phone}"><iframe title="Vista previa del correo" sandbox="" referrerpolicy="no-referrer"></iframe></div>`;
    let cfg={...M.defaults},log=[],ready=new Set(),disconnected=false;
    const exampleConfig=()=>({...M.defaults,deadline:cfg.deadline,bank:'Alias de muestra · NO TRANSFERIR\nTitular de ejemplo · Cárdenas y Asociados'});
    let view='redactar',draft,editor=null,compact=false,sample=0,seq=0,sending=false,connecting=false,token='',expires=0;
    let month=refMonth(),phase=stepFor(month,cfg),checked=new Set(),lastSearch='',selectedId='',processing=false;
    let modal,queued,edited=false,focusField='body',filesReading=false;
    const connected=()=>!!token&&now()<expires;
    const available=()=>ready.size===2&&!disconnected&&api.ready()&&navigator.onLine;
    const items=()=>M.templates(cfg);
    const find=id=>items().find(t=>t.id===id)||items()[0];
    const rows=(m=month,s=phase)=>M.cases(api.balances(m),m,s,log);
    const current=()=>editor||draft.template;
    const personal=()=>draft.people;
    function fresh(id='nota',people=[],files=[],binding){
      draft={template:templateCopy(find(id)),people,files,binding,month,rev:cfg.v,generated:binding?files[0]:null};
      sample=0;edited=!!(files.length||people.length);
    }
    function openView(name){
      if(sending||processing||filesReading)return;
      if(editor?.dirty&&name!=='plantillas'){
        return api.confirm('Se descartarán los cambios de esta plantilla.',()=>{editor=null;openView(name)},'¿Salir de la plantilla?','Descartar');
      }
      editor=null;view=name;sample=0;lastSearch='';draw();api.top();
    }
    function replaceDraft(fn){
      if(editor?.dirty||edited)return api.confirm('El mensaje en edición se reemplazará. Los archivos adjuntos no se conservarán.',fn,'¿Preparar otro correo?','Continuar');
      fn();
    }
    function openComposer({id='nota',person,file,guard,turnCoupon=false}={}){
      const version=seq;
      replaceDraft(async()=>{
        if(version!==seq||!api.ready())return;
        try{
          const files=file?[await M.pdf(file)]:[];
          if(version!==seq||!api.ready())return;
          const people=person?[selectedContact(person)]:[];
          if(person&&!valid(people[0].email))return tell('Primero completá el correo en la ficha del cliente.');
          fresh(id,people,files,guard);
          if(turnCoupon&&person&&file&&guard){
            // Destinatario directo de una reserva pagada, aunque todavía no tenga ficha.
            draft.people[0]={...draft.people[0],id:crypto.randomUUID(),direct:true};
            draft.turnCoupon=true;
            draft.template=templateCopy({...M.base.find(t=>t.id==='nota'),pdf:true,
              title:'Beneficio por referido',subject:'Su cupón por referido · Cárdenas y Asociados',
              body:'Hola, {{nombre}}.\n\nGracias por recomendar al estudio. '+turnCoupon+'\n\nPuede conservar el PDF adjunto como constancia.'});
          }
          editor=null;view='redactar';api.open();draw();api.top();
        }catch(err){tell(err.message)}
      });
    }
    function openPending(m=refMonth(),s,template=''){
      preferred=template;
      month=m;phase=s||stepFor(m,cfg);checked.clear();editor=null;view='pendientes';
      api.open();draw();api.top();
    }
    function show(){if(!draft)fresh();else if(!edited&&draft.rev!==cfg.v)fresh(draft.template.id);draw()}
    function shell(){
      const pages=[['redactar','Redactar'],['pendientes','Pendientes'],['plantillas','Plantillas'],['historial','Historial']];
      host.innerHTML=`<div class="co-nav">
        <div class="co-tabs" role="group" aria-label="Secciones de correo">${pages.map(([k,n])=>btn('tab-'+k,n,'','',`aria-pressed="${view===k}"`)).join('')}</div>
        <div class="co-nav-tools">${sym('tab-ajustes','Configuración de correo','sliders',`aria-pressed="${view==='ajustes'}"`)}</div></div>
        <div class="co-live" role="status" hidden></div><div class="co-body"></div>`;
      status();
    }
    function status(){
      const panel=$('.co-live');if(!panel)return;
      let text='';
      if(disconnected||!navigator.onLine)text='Sin conexión con el estudio. Volvé a cargar antes de enviar.';
      else if(!available())text='Actualizando el correo del estudio…';
      else if(!api.fresh())text='El registro cambió. Recargá antes de enviar un mensaje.';
      panel.hidden=!text;panel.textContent=text;
    }
    function draw(){
      if(host.hidden||!draft||!api.ready()||modal?.open)return;
      shell();
      if(view==='redactar'||editor)compose();
      else if(view==='plantillas')library();
      else if(view==='pendientes')pending();
      else if(view==='ajustes')settings();
      else history();
    }
    function menu(field){
      if(!api.picker)return;
      api.picker(field);
      field.nextElementSibling.disabled=field.disabled;
    }
    function chooseTemplate(id){
      const t=find(id);
      if(t.stage&&t.stage!==draft.template.stage){openPending(refMonth(),t.stage,id);return}
      const next=()=>{
        draft.template=templateCopy(t);draft.rev=cfg.v;draft.changed=false;edited=!!(personal().length||draft.files.length);
        if(t.stage)preferred=t.id;
        sample=0;draw();
      };
      if(draft.changed){$('#co-template').value=draft.template.id;api.confirm('El texto actual se reemplazará. Se conservarán los destinatarios y los adjuntos.',next,'¿Cambiar de plantilla?','Cambiar')}
      else next();
    }
    function compose(){
      const t=current(),edit=!!editor,reminder=!!t.stage;
      const list=items().filter(x=>reminder?x.stage===t.stage:!x.stage);
      const tokens=M.vars.filter(x=>reminder||['nombre','datos_pago'].includes(x));
      const attach=`<input id="co-files" type="file" accept=".pdf,application/pdf" multiple hidden>
        <div class="co-files"></div>`;
      const pick=edit?`<label class="co-row"><span>Nombre</span><input id="co-name" value="${e(t.name)}" maxlength="65" autocomplete="off" placeholder="Nombre de la plantilla"></label>`:
        `<div class="co-row"><span>Para</span><div class="co-to"></div></div>
          <div class="co-row"><span>Plantilla</span>${drop('template','Plantilla',list.map(x=>option(x.id,x.name,t.id)).join(''))}</div>`;
      $('.co-body').innerHTML=`<div class="co-columns">
        <div class="co-paper co-composer">
          <div class="co-header"><h2>${edit?(t.new?'Nueva plantilla':'Editar plantilla'):reminder?'Recordatorio de pago':'Nuevo correo'}</h2>
          ${edit?sym('cancel-edit','Cancelar edición','close'):sym('clear','Descartar mensaje','trash')}</div>
          ${!edit?`<div class="co-row co-from"><span>De</span><div class="co-sender"><strong>${e(M.name)}</strong><span>${e(cfg.from)}</span></div>${btn('connect',connected()?'Conectado':'Conectar',connected()?'check':'','co-small')} </div>`:''}
          ${pick}
          <label class="co-row"><span>Asunto</span><input id="co-subject" maxlength="190" value="${e(t.subject)}" autocomplete="off" placeholder="Asunto del correo"></label>
          <label class="co-row"><span>Título</span><input id="co-title" maxlength="110" value="${e(t.title)}" autocomplete="off" placeholder="Título en el diseño"></label>
          <div class="co-message">
            <div class="co-tools"><label for="co-body">Mensaje</label>
              <div class="co-inline">${drop('token','Insertar variable',option('','Insertar dato','')+tokens.map(k=>option(k,({nombre:'Nombre',periodo:'Mes y año',importe:'Importe pendiente',cuota:'Cuota',vencimiento:'Vencimiento',dia:'Día de vencimiento',datos_pago:'Datos de pago'})[k])).join(''))}
              ${sym('html','Editar diseño HTML','code')}</div>
            </div>
            <textarea id="co-body" rows="7" aria-label="Mensaje" maxlength="12000" placeholder="Escribí el mensaje…">${e(t.body)}</textarea>
          </div>
          ${edit?'':attach}
          <div class="co-footer">${edit?btn('cancel-edit','Cancelar','','co-quiet')+btn('save-template','Guardar plantilla','check','co-primary'):
            `<div class="co-inline">${btn('attach','PDF','clip','co-quiet')}${sym('save-copy','Guardar como plantilla','copy')}</div>
            ${btn('review','Revisar envío','send','co-primary')}`}
          </div>
        </div>
        <div class="co-proof">
          <div class="co-header"><h2>Vista previa</h2>${devices(compact)}</div>
          <div id="co-example"></div>
          ${previewFrame(compact)}
          <p class="co-fault" role="alert" hidden></p>
        </div>
      </div>`;
      focusField='body';
      if(!edit){
        recipients();files();
        $('#co-template').disabled=reminder&&list.length===1||!!draft.binding;
        $('#co-template').onchange=ev=>chooseTemplate(ev.target.value);
        menu($('#co-template'));
        $('#co-files').onchange=async ev=>addFiles([...ev.target.files]);
      }
      for(const id of ['name','subject','title','body']){
        const field=$('#co-'+id);if(!field)continue;
        if(id!=='name')field.onfocus=()=>{focusField=id};
        field.oninput=()=>{t[id]=field.value;changed();preview()};
      }
      $('#co-token').onchange=ev=>{
        const field=$('#co-'+focusField),key=ev.target.value;
        if(!key)return;
        field.setRangeText('{{'+key+'}}',field.selectionStart,field.selectionEnd,'end');
        field.dispatchEvent(new Event('input'));ev.target.value='';queueMicrotask(()=>field.focus());
      };
      menu($('#co-token'));
      examples();preview();
    }
    function changed(){
      if(editor)editor.dirty=true;
      else{draft.changed=true;edited=true}
    }
    function recipients(){
      const list=personal(),pinned=!!draft.binding;
      $('.co-to').innerHTML=`<div>${list.slice(0,2).map(p=>`<span class="co-tag" title="${e(p.email)}">${e(p.name||p.email)}</span>`).join('')}${list.length>2?'<span class="co-tag">+'+(list.length-2)+'</span>':''}</div>${pinned?'':btn('people',list.length?'Editar':'Elegir destinatarios',list.length?'':'plus','co-flat')}`;
    }
    function examples(){
      const list=editor?[]:personal();
      $('#co-example').innerHTML=list.length>1?drop('sample','Ver correo de',list.map((r,i)=>option(String(i),r.name+' · '+(r.amount||r.email),String(sample))).join('')):
        hint(list.length?list[0].email:'Ejemplo con datos ficticios');
      if(list.length>1){
        $('#co-sample').onchange=ev=>{sample=+ev.target.value;preview()};
        menu($('#co-sample'));
      }
    }
    function showPreview(frame,result){
      // Mantener las reglas de diseño adaptable del mensaje en todas las vistas previas.
      const image=result.art?new URL(M.artPath(result.art),document.baseURI):null;
      const source=image?result.html.replace('src="cid:'+M.artCID(result.art)+'"','src="'+image.href+'"'):result.html;
      const guards=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${image?image.href:"'none'"}; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>html,body{margin:0;width:100%;padding:0}a{pointer-events:none}*{box-sizing:border-box;overflow-wrap:anywhere;-webkit-text-size-adjust:100%}table{max-width:100%}</style>`;
      const head=/<head(?:\s[^>]*)?>/i;
      frame.srcdoc=head.test(source)?source.replace(head,tag=>tag+guards):guards+source;
    }
    function preview(){
      const t=current(),r=editor?null:personal()[sample],error=$('.co-fault'),frame=$('.co-frame iframe');
      if(!frame)return;
      try{
        showPreview(frame,M.render(t,r||previewExample,editor?refMonth():draft.month,r?cfg:exampleConfig()));error.hidden=true;frame.hidden=false;
      }catch(err){frame.hidden=true;error.textContent=err.message;error.hidden=false}
    }
    function files(){
      $('.co-files').innerHTML=draft.files.map((f,i)=>`<div class="co-file">${ico('file')}<span>${e(f.name)} <small>${bytes(f.size)}</small></span>${sym('remove-'+i,'Quitar PDF','close')}</div>`).join('');
    }
    async function addFiles(list){
      if(!list.length)return;
      if(personal().length>1){
        $('#co-files').value='';return tell('Los PDF se envían a una persona por vez.');
      }
      const d=draft;filesReading=true;
      try{
        if([...d.files,...list].reduce((a,b)=>a+b.size,0)>10485760||d.files.length+list.length>8)throw Error('El máximo por correo es de 8 PDF y 10 MB en total.');
        const loaded=await Promise.all(list.map(M.pdf));
        if(d===draft){d.files.push(...loaded);edited=true;files()}
      }catch(err){tell(err.message)}finally{if($('#co-files'))$('#co-files').value='';filesReading=false}
    }
    function dialog(title,body,actions,wide=false){
      if(modal?.open)return;
      const d=document.createElement('dialog');modal=d;
      d.className='co-dialog'+(wide?' co-wide':'');d.setAttribute('aria-labelledby','co-dialog-title');
      d.innerHTML=`<div class="co-header"><h2 id="co-dialog-title" tabindex="-1" autofocus>${e(title)}</h2>${sym('dismiss','Cerrar','close')}</div><div class="co-scroll">${body}</div><div class="co-footer">${actions}</div>`;
      d.oncancel=ev=>{if(sending||processing)ev.preventDefault()};
      d.onclose=()=>{if(modal===d){modal=null;queued=null;refresh()}d.remove()};
      host.append(d);d.showModal();
      return d;
    }
    function close(){if(modal){const d=modal;modal=null;d.close();d.remove()}}
    const cancel=()=>btn('dismiss','Cancelar','','co-quiet');
    function markup(){
      dialog('Diseño HTML',`<p>El código define el diseño de este correo. Usá <b>{{titulo}}</b> y <b>{{mensaje}}</b> para ubicar el contenido. <b>{{membrete}}</b> inserta el encabezado del estudio.</p>
        <textarea id="co-code" aria-label="Código HTML" spellcheck="false" rows="13" maxlength="38000">${e(current().html||M.layoutFor(current()))}</textarea>
        ${hint('Se admiten tablas, texto, enlaces seguros y estilos en línea. Se filtran scripts, imágenes externas y estilos incompatibles.')}`,
        btn('reset-html','Restaurar diseño','','co-quiet')+btn('apply-html','Aplicar','check','co-primary'),true);
    }
    function applyHTML(){
      const raw=$('#co-code').value.trim();
      if(!raw)return tell('Ingresá un diseño o restaurá el original.');
      const t=current(),html=raw===M.layoutFor(t).trim()?'':raw;
      try{M.render({...t,html,title:t.title||'Título',subject:t.subject||'Asunto',body:t.body||'Mensaje'},previewExample,refMonth(),exampleConfig())}
      catch(err){return tell(err.message)}
      t.html=html;changed();close();preview();
    }


    function canReassign(list){
      const previous=personal()[0];
      if(!draft.files.length||!previous||list.length===1&&list[0].id===previous.id&&list[0].email===previous.email)return true;
      tell('Quitá los PDF antes de cambiar el destinatario.');return false;
    }
    function choosePeople(){
      if(draft.template.stage){
        month=draft.month;phase=draft.template.stage;preferred=draft.template.id;checked=new Set(personal().map(x=>x.id));
        openView('pendientes');return;
      }
      const chosen=new Map(personal().map(r=>[r.id,r]));
      const directory=api.contacts().filter(contactsForPicker);
      const book=[...chosen.values()].filter(r=>r.direct);
      const d=dialog('Destinatarios',`<div class="co-search">${ico('search')}<input id="co-query" type="search" autocomplete="off" aria-label="Buscar destinatarios" placeholder="Buscar por nombre o correo"></div>
        <div class="co-tools">${btn('everyone','Seleccionar activos','','co-flat')}${btn('none','Limpiar','','co-flat')}</div>
        <div id="co-list"></div>
        <details class="co-extra"><summary>Agregar otra dirección</summary>
        <label>Nombre<input type="text" id="co-other-name" autocomplete="off" maxlength="90"></label>
        <label>Correo electrónico<input type="email" id="co-other" autocomplete="off" maxlength="254"></label>
        ${btn('add-address','Agregar','plus','co-small')}</details>`,
        cancel()+btn('accept-people','Usar selección','','co-primary'));
      function paint(){
        const q=fold($('#co-query').value);
        const list=[...book,...directory.map(c=>({...selectedContact(c),group:c.group}))].filter(r=>fold(r.name+' '+r.email).includes(q));
        $('#co-list').innerHTML=list.map((r,i)=>`<label class="co-line"><input type="checkbox" data-index="${i}" ${chosen.has(r.id)?'checked':''} ${disabled(!valid(r.email))}>
          <span><strong>${e(r.name)}</strong><small>${e(r.email||'Sin correo')}${r.group==='past'?' · Anterior':r.group==='support'?' · Contacto':''}</small></span></label>`).join('')||hint('No se encontraron coincidencias.');
        $('#co-list').onchange=ev=>{
          const r=list[ev.target.dataset.index];
          if(ev.target.checked)chosen.set(r.id,r);else chosen.delete(r.id);counter();
        };
        counter();
      }
      function counter(){
        const ok=d.querySelector('[data-co=accept-people]');
        ok.textContent='Usar selección ('+chosen.size+')';
      }
      $('#co-query').oninput=paint;
      $('[data-co=everyone]').onclick=()=>{
        for(const c of directory)if(c.group==='current'&&valid(normalize(c.email)))chosen.set(c.id,selectedContact(c));
        $('#co-query').value='';paint();
      };
      $('[data-co=none]').onclick=()=>{chosen.clear();paint()};
      $('[data-co=add-address]').onclick=()=>{
        const email=normalize($('#co-other').value),name=$('#co-other-name').value.trim();
        if(!valid(email)||!name)return tell('Completá el nombre y un correo válido.');
        if([...chosen.values()].some(x=>x.email===email))return tell('La dirección ya está seleccionada.');
        const r={id:crypto.randomUUID(),email,name,direct:true};
        book.push(r);chosen.set(r.id,r);$('#co-other-name').value=$('#co-other').value=$('#co-query').value='';$('.co-extra').open=false;paint();
      };
      $('[data-co=accept-people]').onclick=()=>{
        const list=[...chosen.values()];
        if(new Set(list.map(r=>r.email)).size!==list.length)return tell('Hay fichas con el mismo correo. Elegí una por dirección.');
        if((draft.template.pdf||draft.files.length)&&list.length>1)return tell('Los documentos se envían a una persona por vez.');
        if(!canReassign(list))return;
        draft.people=list;edited=true;sample=0;close();recipients();examples();preview();
      };
      paint();
    }
    function pending(){
      const list=rows(),due=list.filter(r=>!r.paid),eligible=due.filter(r=>!r.reason);
      const paid=list.length-due.length;
      const allowed=month<=refMonth()&&(phase!=='saldo'||today()>M.dueDate(month,cfg.deadline));
      const template=preferred&&find(preferred).stage===phase?preferred:phase;
      const same=draft.template.stage===phase&&draft.month===month&&(!preferred||draft.template.id===template);
      checked=new Set(eligible.filter(r=>checked.has(r.id)).map(r=>r.id));
      const disabledRows=due.filter(r=>r.reason);
      const displayed=[...eligible,...disabledRows];
      const width=Math.max(5,...displayed.map(r=>/^\$\s*[\d.,]+$/.test(r.amount)?r.amount.replace(/^\$\s*/,'').length:0));
      const amount=r=>/^\$\s*[\d.,]+$/.test(r.amount)?`<span class="co-pesos" style="min-width:${width+2}ch"><span>$</span>${e(r.amount.replace(/^\$\s*/,''))}</span>`:e(r.amount||'—');
      const line=(r,i)=>`<div class="co-line">
        <div class="co-contact"><label>${r.reason?ico('mail'):`<input type="checkbox" data-pending="${i}" ${checked.has(r.id)?'checked':''}>`}
          <span><strong>${e(r.name)}</strong><small>${e(r.reason||r.email)}</small></span></label>
          ${r.reason&& !['Aviso enviado','Revisar historial'].includes(r.reason)?btn('contact-'+i,'Ver ficha','','co-small'):''}</div>
        <div class="co-value">${amount(r)}<small>${e(r.detail)}</small></div></div>`;
      $('.co-body').innerHTML=`<div class="co-paper co-wrap">
        <div class="co-header"><div><h2>Honorarios del mes</h2>${hint('Solo se incluyen cuotas impagas de clientes activos. Los cobros se marcan en Caja.')}</div>
          <label class="co-month"><input type="month" value="${month}" min="1900-01" max="2199-12" id="co-period" aria-label="Mes de Caja"></label></div>
        <div class="co-tools co-split"><div class="co-tabs" role="group" aria-label="Tipo de aviso">
          ${btn('phase-aviso','Recordatorio','','',`aria-pressed="${phase==='aviso'}"`)}
          ${btn('phase-saldo','Pago pendiente','','',`aria-pressed="${phase==='saldo'}"`)}</div>
          ${btn('cash','Ir a Caja','wallet','co-flat')}</div>
        ${allowed?'':hint(month>refMonth()?'Este mes todavía no comenzó.':'El aviso de pago pendiente se habilita después del día '+cfg.deadline+'.')}
        <div class="co-count"><strong>${eligible.length} para enviar</strong><span>${paid} con pago registrado · ${disabledRows.length} ${disabledRows.length===1?'excluido':'excluidos'}</span></div>
        ${eligible.length?`<label class="co-all"><input id="co-all" type="checkbox">Seleccionar todos los disponibles</label>`:''}
        <div class="co-pending">${displayed.map(line).join('')||empty('check',paid?'Todo cobrado':'Sin cuotas para este mes',paid?'No quedan pagos pendientes.':'Los planes vigentes de los clientes aparecerán aquí.')}</div>
        <div class="co-footer">${hint('Vencimiento · '+cfg.deadline+' de '+period(month))}${btn('batch','Preparar correos','mail','co-primary')}</div></div>`;
      function counter(){
        if($('#co-all')){
          $('#co-all').checked=checked.size===eligible.length;$('#co-all').indeterminate=checked.size>0&&checked.size<eligible.length;
        }
        const b=$('[data-co=batch]');b.disabled=!allowed||!checked.size||!available()||!api.fresh();
        b.querySelector('span').textContent=checked.size?'Preparar ('+checked.size+')':'Preparar correos';
      }
      $('#co-period').onchange=ev=>{
        if(ev.target.validity.valid&&/^(19|20|21)\d\d-(0[1-9]|1[0-2])$/.test(ev.target.value)){month=ev.target.value;phase=stepFor(month,cfg);checked.clear();draw()}
        else ev.target.value=month;
      };
      if($('#co-all'))$('#co-all').onchange=ev=>{
        checked=ev.target.checked?new Set(eligible.map(r=>r.id)):new Set();
        for(const node of all('[data-pending]'))node.checked=ev.target.checked;counter();
      };
      for(const box of all('[data-pending]'))box.onchange=()=>{
        const id=displayed[box.dataset.pending].id;
        box.checked?checked.add(id):checked.delete(id);counter();
      };
      displayed.forEach((r,i)=>{
        const b=$('[data-co=contact-'+i+']');if(b)b.onclick=()=>api.person(r.id);
      });
      $('[data-co=batch]').onclick=()=>{
        const prepare=()=>{
          const data=rows().filter(r=>checked.has(r.id)&&!r.reason);
          if(!allowed||!available()||!data.length||data.length!==checked.size){draw();return tell('La lista cambió. Revisá los pendientes.')}
          if(same){
            if(!canReassign(data))return;
            draft.people=data;sample=0;draft.rev=cfg.v;
          }
          else fresh(template,data);
          openView('redactar');
        };
        if(same)prepare();else replaceDraft(prepare);
      };
      counter();
    }
    function empty(icon,title,info){
      return `<div class="co-empty">${ico(icon)}<h3>${e(title)}</h3>${hint(info)}</div>`;
    }
    function library(){
      const list=items(),fields=M.fields(previewExample,refMonth(),exampleConfig());
      const excerpt=t=>{
        const text=t.body.replace(/^\s*(?:hola|estimad[oa](?:\/a)?)\s*,?\s*\{\{\s*nombre\s*\}\}[.:,]?\s*\n+/i,'').trim()||t.body;
        return text.replace(/\{\{\s*(\w+)\s*\}\}/g,(token,key)=>Object.hasOwn(fields,key)?fields[key]:token);
      };
      $('.co-body').innerHTML=`<div class="co-wrap"><div class="co-header"><h2>Plantillas del estudio</h2>
        ${btn('new','Nueva','plus','co-primary')}</div>
        <div class="co-library">${list.map((t,i)=>`<article class="co-paper">
          <div class="co-tools"><span class="co-type">${ico(t.stage?'wallet':t.pdf?'file':'mail')}${kind(t)}</span>
          <div class="co-inline">${sym('edit-'+i,'Editar '+t.name,'edit')}${sym('copy-'+i,'Duplicar '+t.name,'copy')}
          ${cfg.templates.some(row=>row.id===t.id)?sym('delete-'+i,M.base.some(b=>b.id===t.id)?'Restaurar original':'Eliminar plantilla',M.base.some(b=>b.id===t.id)?'refresh':'trash'):''}</div></div>
          <h3>${e(t.name)}</h3><p>${e(excerpt(t))}</p>
          <div class="co-template-actions">
            ${btn('preview-'+i,'Vista previa','eye','co-quiet',`aria-haspopup="dialog" aria-label="Vista previa de ${e(t.name)}"`)}
            ${btn('use-'+i,t.stage?'Ver pendientes':'Usar plantilla','','co-small')}
          </div></article>`).join('')}</div></div>`;
    }
    function inspectTemplate(t){
      if(modal?.open)return;
      let result;
      try{result=M.render(t,previewExample,refMonth(),exampleConfig())}
      catch(err){return tell(err.message)}
      const phone=window.innerWidth<620,version=cfg.v;
      const d=dialog('Vista previa',`<div class="co-subject"><span class="co-hint">Asunto</span><strong>${e(result.subject)}</strong></div>
        ${previewFrame(phone)}`,'');
      d.classList.add('co-inspect');
      d.querySelector('h2').insertAdjacentHTML('afterend',devices(phone));
      d.querySelector('h2').insertAdjacentHTML('beforeend','<span class="co-hint">Datos ficticios</span>');
      const holder=d.querySelector('.co-frame'),frame=holder.querySelector('iframe');
      frame.title='Vista previa de '+t.name;
      // En un teléfono se escala el ancho de escritorio, sin cambiar el diseño del mensaje.
      function fit(){
        const width=holder.clientWidth;
        if(width)holder.style.setProperty('--co-scale',Math.min(1,width/680));
      }
      const observer=window.ResizeObserver?new ResizeObserver(fit):null;
      observer?.observe(holder);fit();
      d.addEventListener('close',()=>{
        observer?.disconnect();
        if(view!=='plantillas'||editor||host.hidden||modal)return;
        if(version!==cfg.v)refresh();
        const i=items().findIndex(item=>item.id===t.id);
        $('[data-co=preview-'+i+']')?.focus({preventScroll:true});
      },{once:true});
      showPreview(frame,result);
    }
    function editTemplate(t,copy=false){
      editor=templateCopy(t);
      if(copy||!t.id){editor.id=crypto.randomUUID();editor.new=true;editor.name=t.name?'Copia de '+t.name:''}
      editor.version=cfg.v;view='plantillas';draw();api.top();
    }
    async function save(config,after){
      if(!available()||processing)return tell('Esperá la sincronización del correo.');
      const version=seq;processing=true;
      try{
        await api.work().saveMail(config,config.v);
      }catch(err){
        if(version===seq)tell(err.message==='size'?'Las plantillas ocupan demasiado espacio. Reducí el código HTML.':'No se guardó. Revisá si hubo cambios en otro dispositivo.');
        return;
      }finally{processing=false}
      if(version===seq){after();api.toast('Cambios guardados.')}
    }
    function saveTemplate(){
      if(editor.version!==cfg.v)return tell('Las plantillas cambiaron. Volvé a abrir el editor.');
      const {id,name,title,subject,body,stage,html,pdf,design}=editor;
      if(!name.trim())return tell('Ingresá el nombre de la plantilla.');
      const template={id,name:name.trim(),title,subject,body,stage,html,pdf,design};
      if(items().some(t=>t.id!==id&&fold(t.name)===fold(template.name)))return tell('Ya hay una plantilla con ese nombre.');
      try{M.render(template,stage?previewExample:{name:previewExample.name},refMonth(),exampleConfig())}
      catch(err){return tell(err.message)}
      save({...cfg,templates:[...cfg.templates.filter(t=>t.id!==id),template]},()=>{
        if(!edited&&draft.template.id===id)fresh(id);
        editor=null;draw();
      });
    }
    function settings(){
      const origin=cfg.v;
      const number=(id,label)=>`<label>${label}<input id="co-${id}" type="number" step="1" min="1" max="28" required value="${cfg[id]}" inputmode="numeric"></label>`;
      $('.co-body').innerHTML=`<form class="co-wrap co-paper co-settings">
        <div class="co-header"><div><h2>Cuenta de envío</h2>${hint(api.account())}</div>
        ${btn(connected()?'disconnect':'connect',connected()?'Desconectar':'Conectar Gmail',connected()?'check':'mail','co-small')}</div>
        <label>Remitente<input type="text" id="co-from" readonly value="${e(M.office)}"></label>
        ${hint('El nombre visible es '+M.name+'. Las respuestas se dirigen a '+M.contact+'.')}
        <label>Datos para transferir (opcional)<textarea id="co-bank" maxlength="500" rows="2" placeholder="Alias, titular y banco. Puede usar una línea por dato.">${e(cfg.bank)}</textarea></label>
        ${hint('Se agregan automáticamente a Próximo vencimiento y Pago pendiente. En otras plantillas, usá Insertar dato y elegí Datos de pago.')}
        <div class="co-header co-rule"><div><h2>Avisos internos</h2>${hint('En la campana del gestor, solo si hay cuotas pendientes.')}</div>
          <label class="co-switch"><input type="checkbox" role="switch" id="co-alerts" aria-label="Activar avisos internos" ${cfg.alerts?'checked':''}><span></span></label>
        </div>
        <div class="co-dates">${number('before','Recordatorio')+number('deadline','Vencimiento')+number('after','Pago pendiente')}</div>
        ${hint('Días del mes, según la hora de Buenos Aires. Los correos siempre requieren revisión y confirmación.')}
        <div class="co-footer"><span></span><button class="co-btn co-primary" type="submit">Guardar cambios</button></div>
      </form>`;
      $('.co-settings').onsubmit=ev=>{
        ev.preventDefault();
        if(origin!==cfg.v)return tell('Cambió la configuración. Volvé a abrir los ajustes.');
        const next={...cfg,from:M.office,bank:$('#co-bank').value.trim(),alerts:$('#co-alerts').checked};
        for(const key of ['deadline','before','after'])next[key]=Number($('#co-'+key).value);
        if(!(next.before<next.deadline&&next.deadline<next.after))return tell('El recordatorio debe ser anterior al vencimiento y el aviso de saldo, posterior.');
        save(next,()=>{
          if(!edited)fresh(draft.template.id);
          openView('redactar');
        });
      };
    }
    function history(){
      $('.co-body').innerHTML=`<div class="co-paper co-wrap">
        <div class="co-header"><h2>Historial de envíos</h2>
          <div class="co-search">${ico('search')}<input id="co-search" type="search" value="${e(lastSearch)}" placeholder="Buscar por cliente o asunto" aria-label="Buscar envíos"></div></div>
        <div class="co-history"></div>${hint('Envíos de esta sección. Se guarda un resumen de hasta 500 intentos, sin los archivos adjuntos.')}</div>`;
      $('#co-search').oninput=ev=>{lastSearch=ev.target.value;displayHistory()};
      displayHistory();
    }
    function displayHistory(){
      const filtered=log.filter(x=>fold(x.name+' '+x.email+' '+x.subject+' '+x.amount).includes(fold(lastSearch)));
      $('.co-history').innerHTML=filtered.map((x,i)=>`<button class="co-line" type="button" data-result="${i}">
        <span><strong>${e(x.name)}</strong><small>${e(x.email)}</small></span>
        <span>${e(x.subject)}<small>${e(stamp(x.at))}${x.amount?' · '+e(x.amount):''}</small></span>
        <span class="co-status" data-state="${statuses(x)}">${labels[statuses(x)]}</span></button>`).join('')||
        empty('mail',log.length?'Sin coincidencias':'Todavía no hay envíos',log.length?'Probá con otro nombre o asunto.':'Los correos que prepares y envíes desde el gestor aparecerán acá.');
      all('[data-result]').forEach(b=>b.onclick=()=>historyDetail(filtered[Number(b.dataset.result)]));
    }
    function historyDetail(x){
      const uncertain=statuses(x)==='unknown';
      dialog(labels[statuses(x)],`<h3>${e(x.subject)}</h3><p>${e(x.name)} · ${e(x.email)}</p>
        ${hint(stamp(x.at)+' · '+x.from)}${x.amount?`<p>${e(x.amount)}</p>`:''}
        ${x.attachments.length?hint('PDF · '+x.attachments.join(', ')):''}
        ${x.reason?hint(x.reason):''}${x.manual?hint('Estado actualizado manualmente.'):''}
        ${uncertain?'<p>Revisá Enviados en Gmail antes de actualizar el estado. Solo marcá «No salió» si confirmaste que el mensaje no fue enviado.</p>':''}`,
        uncertain?btn('failed','No salió','','co-small')+btn('sent','Confirmar enviado','check','co-primary'):btn('dismiss','Cerrar','','co-primary'));
      if(uncertain)for(const key of ['failed','sent'])$('[data-co='+key+']').onclick=async()=>{
        try{await api.work().finishMail(x.id,key,'','',true);close();draw()}catch{tell('Revisá el estado actualizado del envío.')}
      };
    }


    async function connect(){
      if(connecting||sending||!api.ready())return;
      const version=seq;connecting=true;
      const active=modal,b=(active||host).querySelector('[data-co=connect]');if(b)b.disabled=true;
      try{
        const result=await api.authorize();
        if(seq!==version||!api.ready()||active&&active!==modal)return;
        if(!result)throw Error('account');
        token=result;expires=now()+50*60000;
        if(modal?.open){
          const confirm=$('[data-co=deliver]');
          if(confirm){
            confirm.disabled=false;b?.remove();$('.co-connect-help')?.remove();
            const sender=$('.co-from [data-co=connect]');
            if(sender)sender.innerHTML=ico('check')+'<span>Conectado</span>';
          }
        }else if(view==='ajustes'){
          if(b){b.disabled=false;b.dataset.co='disconnect';b.textContent='Desconectar'}
        }else draw();
        if(!modal?.open)api.toast('Gmail conectado para esta sesión.');
      }catch(error){
        if(version!==seq)return;
        const message=error.message==='account'?'Elegí la cuenta del estudio.':error.code==='auth/popup-blocked'?'Permití ventanas emergentes para conectar Gmail.':'No se completó el permiso de envío de Gmail.';
        tell(message+' No se envió ningún correo.');
      }finally{connecting=false;if(b)b.disabled=false}
    }
    function checkedRecipients(){
      if(!available()||!api.fresh())throw Error('Actualizá el gestor antes de enviar.');
      const t=draft.template,m=draft.month;
      if(!draft.people.length)throw Error('Elegí al menos un destinatario.');
      if(cfg.from!==M.office)throw Error('Revisá el remitente.');
      if(draft.binding&&!draft.binding())throw Error(draft.turnCoupon?'El beneficio cambió. Volvé a abrir el cupón desde Referidos.':'El plan cambió. Volvé a generar el documento desde Caja.');
      if(draft.turnCoupon&&!draft.files.includes(draft.generated))throw Error('Volvé a generar el cupón desde Referidos para adjuntarlo.');
      if(t.pdf&&!draft.files.length)throw Error('Adjuntá el documento en PDF.');
      if((draft.files.length||draft.binding)&&personal().length!==1)throw Error('Los PDF se envían a un único destinatario por vez.');
      if(t.stage&&(m>refMonth()||t.stage==='saldo'&&today()<=M.dueDate(m,cfg.deadline)))throw Error('Revisá el mes y el día de vencimiento.');
      const source=t.stage?rows(m,t.stage):api.contacts().filter(contactsForPicker).map(selectedContact);
      const seen=new Set();
      return personal().map(p=>{
        const row=p.direct&&!t.stage?p:source.find(x=>x.id===p.id);
        if(!row||row.reason||p.name!==row.name||p.email!==row.email||p.amount!==row.amount||p.detail!==row.detail)
          throw Error(t.stage?'Caja o el historial cambió. Volvé a Pendientes y actualizá la selección.':'La ficha cambió. Volvé a elegir el destinatario.');
        if(!valid(row.email)||seen.has(row.email))throw Error('Revisá las direcciones repetidas o inválidas.');
        seen.add(row.email);return row;
      });
    }
    function review(){
      if(filesReading||processing||sending||connecting)return;
      try{
        const recipients=checkedRecipients();
        const entries=recipients.map(row=>({row,message:M.render(draft.template,row,draft.month,cfg)}));
        const n=entries.length;
        queued={entries,book:api.work().mailVersion,version:cfg.v,from:cfg.from};
        const dialogText=`<div class="co-review-top">${hint('De · '+M.name+' <'+cfg.from+'>')}
          <p>${n===1?'Se enviará un correo individual.':'Se enviarán '+n+' mensajes por separado. Cada persona verá únicamente su propio correo.'}</p>
          ${draft.files.length?hint('Adjuntos · '+draft.files.map(f=>f.name).join(', ')):''}
          ${draft.template.id==='carta'&&draft.generated&&draft.files.includes(draft.generated)?hint('La carta generada por Caja es un PDF sin firma.'):''}
          </div>
          <div class="co-review"><div class="co-list">${entries.map(({row},i)=>`<button type="button" class="co-line" aria-pressed="${i===0}" data-preview="${i}"><span><strong>${e(row.name)}</strong><small>${e(row.email)}</small></span><b>${e(row.amount||'')}</b></button>`).join('')}</div>
          <div class="co-final"><strong></strong><iframe title="Mensaje a enviar" sandbox="" referrerpolicy="no-referrer"></iframe></div></div>
          ${!connected()?'<p class="co-connect-help">Conectá Gmail con la cuenta del estudio. El envío se confirma por separado.</p>':''}`;
        dialog('Revisar envío',dialogText,cancel()+(!connected()?btn('connect','Conectar Gmail','mail','co-small'):'')+
          btn('deliver',n===1?'Enviar correo':'Enviar '+n+' correos','send','co-primary',disabled(!connected())),true);
        const list=all('[data-preview]');
        function focus(i){
          list.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
          $('.co-final strong').textContent=entries[i].message.subject;
          showPreview($('.co-final iframe'),entries[i].message);
        }
        list.forEach((b,i)=>b.onclick=()=>focus(i));focus(0);
      }catch(err){tell(err.message)}
    }
    async function deliver(){
      if(sending||processing||!queued||!modal?.open)return;
      if(!connected()){close();review();return}
      const {entries,book,version,from}=queued;queued=null;
      const epoch=seq,work=api.work(),files=draft.files,stage=draft.template.stage;
      let count=0,stopped='',uncertain=false;
      const live=()=>epoch===seq&&api.ready();
      const safe=()=>live()&&available()&&api.fresh()&&work===api.work()&&book===work.mailVersion&&version===cfg.v&&connected();
      try{
        checkedRecipients();
        if(!safe())throw Error('Hubo cambios. Revisá el mensaje otra vez.');
      }catch(err){close();draw();return tell(err.message)}
      sending=true;
      modal.querySelectorAll('button').forEach(b=>b.disabled=true);
      const progress=$('[data-co=deliver]');
      try{
        // La imagen es común a la tanda. Obtenerla antes de reservar el primer envío.
        let image;
        try{image=await M.inlineArt(entries[0].message)}
        catch{stopped='No se pudo cargar el membrete del estudio. Revisá la conexión y volvé a intentarlo.';throw Error(stopped)}
        if(!live())return;
        checkedRecipients();
        for(const {row:r,message} of entries){
          if(!safe()){stopped='Cambió el registro o la conexión. Revisá los destinatarios restantes.';break}
          progress.textContent='Enviando '+(count+1)+' de '+entries.length;
          const raw=M.mime(message,r.email,from,files,image);
          const entry={id:crypto.randomUUID(),key:stage?r.key:await M.fingerprint(r.email,message,files),at:now(),reminder:stage||'',
            email:r.email,name:r.name,subject:message.subject,from,amount:r.amount||'',month:draft.month,attachments:files.map(f=>f.name)};
          if(!safe()){stopped='Se actualizó el registro. Revisá antes de continuar.';break}
          try{await work.reserveMail(entry,book,version)}
          catch(err){
            stopped=err.message==='duplicate'?'Ya existe un envío igual o en proceso. Revisá el historial.':
              err.message==='stale'?'Se actualizaron Caja o las preferencias. Volvé a revisar la lista.':'No se pudo registrar el intento. Verificá el historial antes de continuar.';break;
          }
          let status='unknown',gmailId='',reason='Gmail no confirmó el resultado. Revisá Enviados.';
          if(!safe()){status='failed';reason='Cambió la sesión o el registro antes del envío.'}
          else try{
            const response=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
              method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},credentials:'omit',
              referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',body:JSON.stringify({raw}),signal:AbortSignal.timeout(45000)
            });
            if(response.ok){
              const data=await response.json();
              if(data.id){gmailId=data.id;status='sent';reason='';count++}
            }else if([400,401,403,404,413,429].includes(response.status)){
              status='failed';
              if([401,403].includes(response.status)){token='';expires=0}
              reason=response.status===429?'Gmail alcanzó un límite. Esperá antes de reintentar.':
                response.status===401?'La conexión venció. Volvé a conectar Gmail.':
                response.status===403?'Gmail no autorizó el envío. Revisá el permiso de envío y la cuota.':
                'Gmail rechazó el mensaje. Revisá el remitente, la dirección y los adjuntos.';
            }
          }catch{/* No repetir una petición cuyo resultado es incierto. */}
          uncertain=status==='unknown';
          try{await work.finishMail(entry.id,status,gmailId,reason)}
          catch{stopped='No se pudo confirmar el historial. Verificá Enviados en Gmail antes de reintentar.';break}
          if(status!=='sent'){stopped=reason;break}
          if(count<entries.length)await new Promise(resolve=>setTimeout(resolve,1100));
        }
      }catch{stopped=stopped||'Se interrumpió el envío. Revisá el historial antes de continuar.'}
      finally{sending=false}
      if(!live())return;
      close();
      if(!stopped){fresh();edited=false;checked.clear();view='historial';lastSearch=''}
      else if(count||uncertain){
        draft.people=personal().slice(count+Number(uncertain));sample=0;
        if(!draft.people.length){fresh();view='historial';lastSearch=''}
      }
      draw();api.top();
      const summary=count===1?'1 correo aceptado por Gmail.':count+' correos aceptados por Gmail.';
      if(stopped)dialog('Envío detenido',`<p>${e(summary)}</p><p>${e(stopped)}</p>`,btn('dismiss','Cerrar','','co-primary'));
      else api.toast(summary);
    }
    function fromLibrary(action,index){
      const t=items()[index];if(!t)return;
      if(action==='preview')return inspectTemplate(t);
      if(action==='edit'||action==='copy')return editTemplate(t,action==='copy');
      if(action==='delete'){
        const reset=M.base.some(x=>x.id===t.id);
        const config={...cfg,templates:cfg.templates.filter(x=>x.id!==t.id)};
        api.confirm(reset?'Se recuperará el texto y el diseño original.':'Los envíos anteriores se conservarán en el historial.',
          ()=>save(config,()=>{if(!edited&&draft.template.id===t.id)fresh();draw()}),reset?'¿Restaurar plantilla?':'¿Eliminar plantilla?',reset?'Restaurar':'Eliminar');
      }else if(action==='use'){
        if(t.stage){openPending(refMonth(),t.stage,t.id);return}
        replaceDraft(()=>{fresh(t.id);openView('redactar')});
      }
    }
    let preferred='';
    host.addEventListener('click',ev=>{
      const b=ev.target.closest('[data-co]');if(!b||b.disabled||sending||processing||filesReading)return;
      const k=b.dataset.co;
      if(k.startsWith('tab-')){if(k!=='tab-plantillas'||!editor)openView(k.slice(4));return}
      if(k.startsWith('phase-')){phase=k.slice(6);preferred='';checked.clear();draw();return}
      if(k.startsWith('remove-')){
        draft.files.splice(Number(k.slice(7)),1);files();return;
      }
      const match=k.match(/^(use|edit|delete|copy|preview)-(\d+)$/);
      if(match)return fromLibrary(match[1],Number(match[2]));
      const actions={
        clear:()=>replaceDraft(()=>{fresh();draw()}),people:choosePeople,attach:()=>$('#co-files').click(),
        html:markup,'apply-html':applyHTML,'reset-html':()=>{$('#co-code').value=M.layoutFor(current())},
        desktop:()=>device(false),mobile:()=>device(true),cash:()=>api.cash(month),
        new:()=>editTemplate({title:'',subject:'',body:'',name:''}),'save-copy':()=>editTemplate(draft.template,true),
        'cancel-edit':()=>{
          const cancel=()=>{editor=null;draw()};
          if(editor.dirty)api.confirm('La plantilla no se modificará.',cancel,'¿Descartar cambios?','Descartar');else cancel();
        },
        'save-template':saveTemplate,connect:()=>connected()?openView('ajustes'):connect(),
        disconnect:()=>{token='';expires=0;draw()},review,deliver,dismiss:()=>{queued=null;close();status()}
      };
      actions[k]?.();
    });
    function device(phone){
      const root=modal||host;
      if(!modal)compact=phone;
      root.querySelector('.co-frame').dataset.phone=String(phone);
      for(const id of ['mobile','desktop'])root.querySelector('[data-co='+id+']').setAttribute('aria-pressed',String((id==='mobile')===phone));
    }
    function refresh(){
      if(host.hidden||!draft||!api.ready()||modal?.open)return;
      status();
      if(['pendientes','historial'].includes(view)||view==='plantillas'&&!editor)draw();
      else if(view==='redactar'){
        if(!edited&&draft.rev!==cfg.v){fresh(draft.template.id);draw();return}
        if($('.co-sender span'))$('.co-sender span').textContent=cfg.from;
        examples();preview();
      }
    }
    window.addEventListener('online',refresh);window.addEventListener('offline',refresh);
    return {
      show,openComposer,openPending,refresh,
      sync(name,value){
        if(name==='correo'){
          const first=!ready.has(name);cfg={...M.defaults,...value[0],from:M.office};
          if(first&&view!=='pendientes')phase=stepFor(month,cfg);
        }else log=value;
        ready.add(name);disconnected=false;refresh();
      },
      failed(name){ready.delete(name);disconnected=true;refresh()},
      notification(day){return ready.size===2&&cfg.alerts?M.notice(day,cfg,api.balances(day.slice(0,7)),log):null},
      get sending(){return sending},
      get unsaved(){return edited||editor?.dirty||sending},
      reset(){
        seq++;close();queued=null;token='';expires=0;ready.clear();log=[];cfg={...M.defaults};
        draft=editor=null;edited=false;checked.clear();view='redactar';preferred='';month=refMonth();phase=stepFor(month,cfg);
        disconnected=false;host.replaceChildren();
      }
    };
  }
  window.CyACorreo={mount};
})(window.CyACorreoModelo);
