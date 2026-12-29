(() => {
  'use strict';
  const one = (selector, root=document) => root.querySelector(selector);
  const all = (selector, root=document) => Array.from(root.querySelectorAll(selector));
  const code = one('meta[name="cya-ref"]').content;
  const menu = one('.temario');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let onResults = ()=>{};
  const dialogs = all('dialog');
  const portable = location.protocol === 'file:';
  const newEl = (tag, text, cl) => {
    const item = document.createElement(tag);
    item.textContent = text;
    if (cl) item.className = cl;
    return item;
  };
  let noticeTimer;
  function notify(message) {
    const node = one('.aviso');
    clearTimeout(noticeTimer);
    node.textContent = message;
    noticeTimer = setTimeout(() => { node.textContent = ''; }, 2850);
  }
  // No se adjuntan textos de búsqueda, documentación, zona ni respuestas del lector.
  function signal(name, origin) {
    window.dataLayer?.push({event:'alertas_'+name, alerta:code, ubicacion:origin});
  }
  function openDialog(box) {
    menu.open = false;
    if (!box.open) box.showModal();
  }
  for (const box of dialogs) {
    one('[data-cerrar]',box).addEventListener('click', () => box.close());
    box.addEventListener('click', event => {
      if (event.target !== box) return;
      const b = box.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right ||
          event.clientY < b.top || event.clientY > b.bottom) box.close();
    });
  }
  const closeMenu = () => { menu.open = false; one('summary',menu).focus(); };
  one('[data-cerrar-temas]').addEventListener('click',closeMenu);
  document.addEventListener('click',e => { if(!menu.contains(e.target)) menu.open=false; });
  document.addEventListener('focusin',e => { if(!menu.contains(e.target)) menu.open=false; });
  document.addEventListener('keydown',e => {
    if (e.key==='Escape' && menu.open) { e.preventDefault();closeMenu(); }
  });

  // El vínculo a WhatsApp solo existe con las dos confirmaciones válidas y el diálogo abierto.
  const contact = one('#contactar');
  const form = one('form',contact);
  const wa = one('[data-wa-final]',contact);
  const hint = one('#estado-wa');
  const floating = one('.wa-float');
  const originalHint = hint.textContent;
  const validCode = /^ALERTA-\d{3,5}$/.test(code) && one('.referencia',contact).textContent===code;
  let source = '';
  function syncContact() {
    const zone = form.elements.zona.value;
    const accepted = form.elements.arancel.checked;
    const ok = contact.open && ['CABA','PBA'].includes(zone) && accepted && validCode;
    wa.setAttribute('aria-disabled', String(!ok));
    wa.tabIndex = ok ? 0 : -1;
    hint.textContent = ok ? 'Se abre un borrador. Vos decidís si lo enviás.' :
      !zone && !accepted ? originalHint : !zone ? 'Elegí tu zona para continuar.' :
      !accepted ? 'Confirmá que la consulta es arancelada.' : 'Volvé a abrir la consulta.';
    if (!ok) { wa.removeAttribute('href'); return false; }
    const origin = window.cyaAlertas?.heading;
    const heading = origin?.includes('*'+code+'*') ? origin : '¡Hola! *'+code+'*';
    const body = 'Soy de '+(zone==='CABA' ? zone : 'Provincia de Buenos Aires')+
      '. Quisiera conocer los honorarios y la disponibilidad para coordinar una asesoría jurídica arancelada con Cárdenas & Asociados.';
    const message = heading+'\n\n'+body;
    wa.href='https://api.whatsapp.com/send?phone=5491131166233&text='+encodeURIComponent(message);
    return true;
  }
  all('[data-contacto]').forEach(trigger => trigger.addEventListener('click', event => {
    if (!contact.showModal || (trigger.matches('a') && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey))) return;
    event.preventDefault();
    source = trigger.dataset.contacto;
    form.reset();
    openDialog(contact);
    syncContact();
    signal('consulta_abierta',source);
  }));
  if (contact.showModal && validCode) floating.hidden=false;
  // Mantener a la vista los controles al avanzar con Tab en una pantalla angosta.
  document.addEventListener('focusin',({target})=>{
    if (floating.hidden || target===floating || !target.matches(':focus-visible') ||
        target.closest('dialog, .cabecera, .atajos') || !target.matches('a, button, input, select, summary')) return;
    const b=floating.getBoundingClientRect(), r=target.getBoundingClientRect();
    if (r.bottom>b.top-6 && r.top<b.bottom+6 && (one('.atajos').offsetHeight||r.right>b.left-6 && r.left<b.right+6))
      target.scrollIntoView({block:'center',behavior:'instant'});
  });
  form.addEventListener('submit',e => e.preventDefault());
  form.addEventListener('change',syncContact);
  contact.addEventListener('close', () => {
    if(!contact.open){form.reset();syncContact();}
  });
  wa.addEventListener('click', e => {
    if (!syncContact()) { e.preventDefault();return; }
    // Un clic indica intención de contacto. El envío ocurre fuera del sitio.
    signal('whatsapp_click',source);
    contact.close();
    // Conservar el enlace hasta que el navegador abra el borrador.
    setTimeout(()=>{if(!contact.open)syncContact();},0);
  });
  window.addEventListener('pagehide',()=>{
    if(contact.open)contact.close();
    form.reset();syncContact();
  });

  // Marcadores explícitos. Sólo se almacenan los números de las alertas guardadas.
  const savedKey='cya_alertas_guardadas_v1';
  const favorites=one('#guardadas');
  const savedBox=one('.favoritas');
  const records=new Map();
  const marks=all('[data-guardar]');
  for (const {dataset:d} of marks) {
    records.set(+d.guardar, {id:+d.guardar, title:d.nombre, href:d.ruta, group:d.grupo});
  }
  // El índice local es el único origen permitido para resolver marcadores en otras notas.
  const registry=one('#directorio-local');
  if (registry) {
    for (const [id,href,title,group] of JSON.parse(registry.textContent)) {
      records.set(+id,{id:+id,href,title,group});
    }
  }
  let stored=true;
  let saved=new Set();
  function readSaved() {
    try {
      const raw=JSON.parse(localStorage.getItem(savedKey)||'[]');
      if (Array.isArray(raw)) saved = new Set(raw.filter(n=>records.has(n)));
    } catch (_) {stored=false;}
  }
  function reflect() {
    const total=one('[data-total]');
    total.hidden=!saved.size;
    total.textContent=String(saved.size);
    const trigger=one('[data-ver-guardadas]');
    trigger.setAttribute('aria-label','Guardadas. '+saved.size+' alertas');
    trigger.classList.toggle('activo',saved.size>0);
    for (const b of marks) {
      const active=saved.has(+b.dataset.guardar);
      b.setAttribute('aria-pressed',String(active));
      b.setAttribute('aria-label',(active?'Guardada. Quitar alerta. ':'Guardar alerta. ')+b.dataset.nombre);
      const label = one('span',b);
      if (label) label.textContent=active?'Guardada':'Guardar';
      b.title=active?'Quitar de guardadas':'Guardar para después';
    }
  }
  function toggleSaved(id) {
    if (!records.has(id)) return;
    if (stored) readSaved();
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try {localStorage.setItem(savedKey,JSON.stringify([...saved]));}
    catch (_) {stored=false;}
    reflect();
    if (!favorites.open) notify(!stored ? 'Tu navegador impide guardar al salir de esta página.' :
      saved.has(id)?'Alerta guardada en este navegador':'Alerta quitada de guardadas');
  }
  function renderSaved() {
    savedBox.replaceChildren();
    one('#aviso-memoria').textContent = !stored ? 'El almacenamiento está bloqueado. La lista durará mientras dejés abierta esta página.' :
      portable ? 'En una copia local, algunos navegadores guardan una lista distinta para cada página.' :
      'Esta lista se guarda solo en este navegador.';
    one('#vacias').hidden=saved.size>0;
    for (const id of [...saved].reverse()) {
      const {title,href,group}=records.get(id);
      const row=newEl('div','','favorita');
      const link=newEl('a','');
      link.href=href;
      link.append(newEl('span',group,'rubro'),document.createTextNode(title));
      const remove=newEl('button','','solo-ico');
      remove.setAttribute('aria-label','Quitar de guardadas. '+title);
      remove.append(one('[data-cerrar] .ico').cloneNode(true));
      remove.addEventListener('click',()=>{
        const index=all('button',savedBox).indexOf(remove);
        toggleSaved(id);renderSaved();
        const rest=all('button',savedBox);
        (rest[Math.min(index,rest.length-1)]||one('[data-cerrar]',favorites)).focus();
      });
      row.append(link,remove);savedBox.append(row);
    }
  }
  readSaved();reflect();
  for (const b of marks) b.addEventListener('click',()=>toggleSaved(+b.dataset.guardar));
  one('[data-ver-guardadas]').addEventListener('click',()=>{
    if(stored) readSaved();
    reflect();renderSaved();openDialog(favorites);
  });
  window.addEventListener('pageshow',()=>{if(stored) readSaved();reflect();});
  window.addEventListener('storage',e=>{
    if(e.key!==savedKey&&e.key!==null)return;
    readSaved();reflect();if(favorites.open)renderSaved();
  });

  function initNote() {
    one('.atajos [href="#lista"]').addEventListener('click',e=>{
      if(e.altKey||e.ctrlKey||e.shiftKey||e.metaKey)return;
      e.preventDefault();
      const section=one('#lista');
      if(e.detail===0){
        section.tabIndex=-1;
        section.focus({preventScroll:true});
      }
      section.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
    });
    const choices=all('[data-caso] details');
    choices.forEach((choice,idx)=>{choice.open=idx===0;});
    const printable=all(".texto details");
    let fold=[];
    window.addEventListener('beforeprint',()=>{
      fold=printable.filter(d=>!d.open);
      for (const d of fold) d.open=true;
    });
    window.addEventListener('afterprint',()=>{for(const d of fold)d.open=false;});
    one('[data-imprimir]').addEventListener('click',()=>window.print());
    const share=one('#compartir');
    const field=one('#enlace-alerta');
    const state=one('#copia-estado');
    one('[data-compartir]').addEventListener('click',async()=>{
      // Nunca copiar parámetros de atribución, búsquedas ni el nombre del usuario de una ruta local.
      const url=portable ? one('link[rel=canonical]').href : location.origin+location.pathname;
      if (window.CYA_IS_PRODUCTION && navigator.share && matchMedia('(pointer:coarse)').matches) {
        try {await navigator.share({title:one('h1').textContent,url});return;}
        catch(e) {if(e.name==='AbortError') return;}
      }
      field.value=url;
      state.textContent=window.CYA_IS_PRODUCTION ? '' : 'Vista previa local. El enlace público estará disponible después de publicar.';
      openDialog(share);field.select();
    });
    one('[data-copiar]').addEventListener('click',async()=>{
      field.select();
      try {await navigator.clipboard.writeText(field.value);state.textContent='Enlace copiado.';}
      catch (_) {state.textContent='Seleccioná el enlace y usá la opción Copiar de tu dispositivo.';}
    });
  }

  // La misma selección se conserva al pasar del pliego de escritorio al carrusel táctil.
  function frontPage(){
    const compact=matchMedia('(max-width:900px)');
    const reel=one('.pliego');
    const panels=all('.lamina',reel);
    const tabs=all('.pestanas button');
    const status=one('#destacada-activa');
    const field=one('#frase'), host=one('.acciones-buscar');
    const previous=history.state?.alertasVista;
    let active=Number.isInteger(previous)&&panels[previous]?previous:0,scheduled=0;
    function showPapers(panel,open,focus=true){
      const front=one('.historia',panel), extra=one('.dorso',panel);
      if(open===!extra.hidden)return;
      extra.hidden=!open;
      panel.classList.toggle('reverso',open);
      one('.resguardo',panel).setAttribute('aria-expanded',String(open));
      front.inert=open;
      if(open)extra.scrollTop=0;
      if(focus)one(open?'[data-volver]':'.resguardo',panel).focus({preventScroll:true});
    }
    function paint(index,silent=false){
      if(!panels[index])return;
      if(index!==active){
        // Volver desde una alerta mantiene la foto a la vista sin guardar datos de la consulta.
        try{history.replaceState({...history.state,alertasVista:index},'');}catch(_){}
      }
      active=index;
      panels.forEach((panel,i)=>{
        const selected=index===i;
        if(!selected)showPapers(panel,false,false);
        panel.classList.toggle('principal',selected);
        const back=!one('.dorso',panel).hidden;
        one('.historia',panel).inert=!selected||back;
        one('.lomo',panel).hidden=selected||compact.matches;
        tabs[i].setAttribute('aria-pressed',String(selected));
      });
      if(!silent)status.textContent=(index+1)+' de '+panels.length+'. '+one('.titular h3',panels[index]).textContent;
    }
    const position=i=>panels[i].offsetLeft-panels[0].offsetLeft;
    function show(i,instant=false){
      if(!compact.matches) {
        paint(i);
        return;
      }
      reel.scrollTo({left:position(i),behavior:instant||reduced.matches?'instant':'smooth'});
    }
    function nearest(){
      scheduled=0;
      if(!compact.matches||!reel.clientWidth)return;
      const x=reel.scrollLeft;
      let best=0;
      for(let i=1;i<panels.length;i++)if(Math.abs(position(i)-x)<Math.abs(position(best)-x))best=i;
      if(best!==active)paint(best);
    }
    reel.addEventListener('scroll',()=>{if(!scheduled)scheduled=requestAnimationFrame(nearest);},{passive:true});
    function align(){
      paint(active,true);
      if(compact.matches)show(active,true);
      else reel.scrollLeft=0;
    }
    function layout(){
      const focused=host.contains(document.activeElement);
      one(compact.matches?'.buscar-movil':'.sitio-buscador').append(host);
      if(focused)field.focus({preventScroll:true});
      align();
    }
    layout();
    compact.addEventListener?.('change',layout);
    if(window.ResizeObserver)new ResizeObserver(align).observe(reel);
    else addEventListener('resize',align);
    panels.forEach((panel,i)=>{
      const spine=one('.lomo',panel);
      spine.addEventListener('click',()=>{
        show(i);
        one('h3 a',panel).focus({preventScroll:true});
      });
      tabs[i].addEventListener('click',()=>show(i));
      one('.resguardo',panel).addEventListener('click',()=>showPapers(panel,true));
      one('[data-volver]',panel).addEventListener('click',()=>showPapers(panel,false));
      panel.addEventListener('keydown',ev=>{
        if(ev.key==='Escape')showPapers(panel,false);
      });
    });
    one('.elegidas').addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      const n=panels.length;
      const current=e.target.closest('.pestanas')?tabs.indexOf(e.target):panels.indexOf(e.target.closest('.lamina'));
      const next={ArrowRight:(current+1)%n,ArrowLeft:(current+n-1)%n,Home:0,End:n-1}[e.key];
      if(next===undefined)return;
      e.preventDefault();
      show(next);
      (compact.matches?tabs[next]:one('h3 a',panels[next])).focus({preventScroll:true});
    });
    function search(){
      menu.open=false;
      field.focus({preventScroll:true});
      (compact.matches?one('#todas'):host).scrollIntoView({block:compact.matches?'start':'center',behavior:'instant'});
    }
    for(const button of all('.atajos [href="#buscar"], .portada .buscar-nav')){
      button.addEventListener('click',e=>{e.preventDefault();search();});
    }
    if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
      one('.portada .buscar-nav').hidden=entry.isIntersecting||entry.boundingClientRect.top>=0;
    },{rootMargin:'-80px 0px 0px 0px'}).observe(host);
    return search;
  }

  function initHome() {
    const search=frontPage();
    const list=one('#listado');
    const results=one('#todas');
    const form=one('#buscar');
    const host=one('.acciones-buscar');
    const field=one('#frase');
    const hints=one('#sugerencias');
    const clear=one('#borrar');
    const select=one('#elegir');
    const heading=one('#titulo-listado');
    const more=one('#mas');
    const topicLabels=new Map(all('option',select).map(o=>[o.value,o.textContent]));
    const initial=all('[data-fila]',list);
    const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const ignore=new Set(('a al como con cual cuanto cuando dan dar de del desde dieron dio donde e el ella en es esta estas este esto hacer hago hay hacia hice hizo ir la las le les lo los me mi mis no o para por puedo que quiere quieren quiero se si sin sola solo sobre su sus tan te tengo todavia todo todos un una unas uno unos y ya yo').split(' '));
    const synonyms = [
      ['despido','despidieron','echaron','rajaron','cesantia'],['plata','dinero','importe'],
      ['local','negocio','sucursal'],['abono','pague','pago','pagar','pagado'],
      ['papa','padre'],['caja','cajas','envase','envases'],['mama','madre'],['hijo','hija','nene','nena','menor'],
      ['alimentos','alimentaria','alimenticia'],['dos veces','doble','duplicado','repetido'],
      ['sueldo','salario','haberes'],['multa','infraccion'],['devolver','devolvi','devolucion','reintegro'],['herramienta','taladro','martillo'],['llego','recibi','mandaron','recibir'],['cancele','anule','anular','anulada','cancelada'],['operacion','cirugia'],['bebe','neonato','nacimiento','recien nacido'],['alquiler','alquileres','renta','inquilino','alquilo','alquilar','alquilado'],['trabajo','empleo','laburo','laboral'],
      ['descuento','descontaron','descuentan','deduccion'],['vivienda','casa','departamento','depto'],
      ['muerto','murio','muerte','fallecio','fallecido','fallecida'],['sucesion','sucesiones','herencia'],
      ['banco','bancaria','bancario'],['transferir','transferi','transferencia','transfirieron'],
      ['dueño','propietario','locador'],
      ['obra social','prepaga','cobertura'],['remedio','medicamento','medicacion'],
      ['mantener','conservar','continuar','continuidad'],['parcial','parte'],
      ['romper','rompe','rompio','rompieron','roto','rota'],
      ['discapacidad','cud'],['coche','vehiculo','auto'],['choque','chocaron','choco'],
      ['deuda','debo','deudas'],['club','entrenamiento','entrena','deporte','futbol'],['tasan','tasaron','tasacion','tasar'],['cobranza','cobran','cobro'],['colectivo','bondi','micro'],
      ['escuela','colegio','escolar'],['garaje','garage','cochera','estacionamiento'],
      ['celu','celular','telefono'],['reparacion','arreglo','reparar'],['plazo','vence','vencimiento']
    ].map(group=>group.map(clean));
    const alias = new Map(synonyms.flatMap(group=>group.map(word=>[word,group])));
    const words=raw=>[...new Set(clean(raw).split(' ').filter(w=>w&&!ignore.has(w)))];
    const searchable=initial.map(el=>{
      const title=clean(one('h3',el).textContent);
      const additional=clean(el.dataset.palabras+' '+one('.rubro',el).textContent);
      const text=title+' '+additional;
      return {el,i:Number(el.dataset.fila),title,tokens:new Set(title.split(' ')),
        text:' '+text+' ',terms:text.split(' '),description:clean(one('p',el).textContent).split(' ')};
    });
    function find(raw) {
      const needle=clean(raw);
      const reference=/^(?:alerta\s*)?(\d{3,5})$/.exec(needle);
      if(reference)return initial.filter(el=>+el.dataset.fila===+reference[1]);
      const parts=words(needle.replace(/\bdos veces\b/g,'doble'));
      if(!needle)return initial;
      if(!parts.length)return [];
      const hits=[];
      for(const row of searchable) {
        let score=row.title.includes(needle)?15:0;
        let count=0;
        for(const word of parts) {
          const stem = word.length>=5 ? word.replace(/s$/,'') : word;
          const variant=alias.get(stem)||alias.get(word)||[];
          const pts=row.tokens.has(word)?6:row.terms.some(w=>w.startsWith(stem))?4:
            variant.some(w=>row.text.includes(' '+w+' '))?2:
            row.description.some(w=>w.startsWith(stem))?1:0;
          if(pts){count++;score+=pts;}
        }
        if(count===parts.length || (parts.length>2 && count>=Math.ceil(parts.length*.62))) {
          hits.push({...row,score:score+count*10});
        }
      }
      return hits.sort((a,b)=>b.score-a.score||a.i-b.i).map(item=>item.el);
    }
    const byId=new Map(initial.map(el=>[el.dataset.fila,el]));
    const byNumber=[...initial].sort((a,b)=>Number(a.dataset.fila)-Number(b.dataset.fila));
    let topic='todas',query='',limit=10,order=initial,filtered=false;
    const countLabel=n=>n===1?'1 alerta':n+' alertas';
    // Mantener el listado al volver de una alerta sin guardar la frase ingresada.
    function remember(hash='') {
      const state={topic,limit,ids:filtered?order.map(el=>el.dataset.fila):null};
      try {
        if(hash && location.hash!==hash)history.pushState({alertasVista:history.state?.alertasVista,cyaAlertas:state},'',hash);
        else history.replaceState({...history.state,cyaAlertas:state},'');
      }catch(_){if(hash && location.hash!==hash)location.hash=hash;}
    }
    function moveToResults(behavior='instant') {
      results.scrollIntoView({behavior,block:'start'});
    }
    function render(append=false) {
      const matches=order.filter(el=>topic==='todas'||el.dataset.grupo===topic);
      const active=filtered||topic!=='todas';
      document.body.classList.toggle('busqueda',active);
      for (const el of initial) el.hidden=true;
      matches.slice(0,limit).forEach(el=>el.hidden=false);
      for (const link of all('.filtros a')) {
        if(link.dataset.tema===topic)link.setAttribute('aria-current','true');
        else link.removeAttribute('aria-current');
      }
      select.value=topic;
      heading.textContent=filtered?'Resultados de búsqueda':(topic==='todas'?'Todas las alertas':topicLabels.get(topic));
      one('#cantidad').textContent=countLabel(matches.length);
      one('.resumen-busqueda').hidden=!filtered;
      one('.resumen-busqueda span').textContent=(query?'“'+query+'”':'Búsqueda anterior')+(topic==='todas'?'':' · '+topicLabels.get(topic));
      one('.vacio').hidden=matches.length>0;
      one('.avance').hidden=matches.length<=limit;
      one('#parte').textContent='Viendo '+Math.min(limit,matches.length)+' de '+matches.length;
      if (append) one('a',matches[limit-10])?.focus({preventScroll:true});
    }
    function hideSuggestions() {
      hints.hidden=true;
      one('#n-sugerencias').textContent='';
    }
    function setSelection(key,value='',move=true,previous=null) {
      if(!topicLabels.has(key)) key='todas';
      menu.open=false;
      if(favorites.open)favorites.close();
      hideSuggestions();
      topic=key;query=value.trim();
      const last=previous?.topic===topic?previous:null;
      const restored=Array.isArray(last?.ids)&&last.ids.every(id=>byId.has(id));
      limit=Number.isInteger(last?.limit)?Math.min(initial.length,Math.max(10,last.limit)):10;
      filtered=restored||!!query;
      field.value=query;clear.hidden=!query;
      order=restored?last.ids.map(id=>byId.get(id)):query?find(query):topic==='todas'?initial:byNumber;
      if(order!==initial||initial.some((el,i)=>list.children[i]!==el)){
        list.replaceChildren(...order,...initial.filter(el=>!order.includes(el)));
      }
      render();
      if(!move){onResults('sync');return;}
      onResults('filter');
      remember('#'+topic);
      heading.focus({preventScroll:true});
      moveToResults(reduced.matches?'instant':'smooth');
    }

    function suggest() {
      const value=field.value.trim();
      clear.hidden=!value;
      if(value.length<2){hideSuggestions();return;}
      const hits=find(value);
      hints.replaceChildren();
      hints.hidden=false;
      one('#n-sugerencias').textContent=countLabel(hits.length);
      if(hits.length) {
        for (const el of hits.slice(0,3)) {
          const link=newEl('a',one('h3',el).textContent);
          link.href=one('a',el).href;
          hints.append(link);
        }
        const allResults=newEl('button',hits.length===1?'Ver el resultado':'Ver '+countLabel(hits.length));
        allResults.type='button';
        allResults.addEventListener('click',()=>setSelection('todas',value));
        hints.append(allResults);
      } else {
        hints.append(newEl('p','No encontramos esa frase. Probá con una palabra, como “sueldo” o “alquiler”.'));
      }
    }
    form.addEventListener('submit',e=>{e.preventDefault();setSelection('todas',field.value);});
    field.addEventListener('input',suggest);
    field.addEventListener('focus',suggest);
    host.addEventListener('keydown',e=>{
      if(hints.hidden)return;
      if(e.key==='Escape'){e.preventDefault();field.focus();hideSuggestions();return;}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();
      const opts=[field,...all('a, button',hints)];
      const idx=opts.indexOf(document.activeElement);
      opts[(idx+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length].focus();
    });
    for (const ev of ['click','focusin'])document.addEventListener(ev,e=>{
      if(!host.contains(e.target))hideSuggestions();
    });
    clear.addEventListener('click',()=>{
      setSelection(topic,'',false);
      remember();field.focus();
    });
    one('#quitar').addEventListener('click',()=>{
      setSelection(topic);
    });
    more.addEventListener('click',()=>{limit+=10;render(true);onResults('more');remember();});
    function chooseTopic(key,keep) {
      if(keep && filtered && !query) {
        setSelection(key,'',true,{topic:key,ids:order.map(el=>el.dataset.fila)});
      } else setSelection(key,keep?query:'');
    }
    all('[data-tema]').forEach(a=>a.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      chooseTopic(a.dataset.tema,!!a.closest('.filtros'));
    }));
    select.addEventListener('change',()=>chooseTopic(select.value,true));
    function route(initialLoad=false) {
      const target=location.hash.slice(1);
      const returning=initialLoad&&performance.getEntriesByType?.('navigation')?.[0]?.type==='back_forward';
      setSelection(topicLabels.has(target)?target:'todas','',false,history.state?.cyaAlertas);
      if(returning)return;
      if(topicLabels.has(target))requestAnimationFrame(()=>moveToResults());
      else if(target==='buscar') {
        requestAnimationFrame(search);
      }
    }
    window.addEventListener('hashchange',()=>route());
    route(true);

  }

  if(one('#listado'))initHome();else initNote();
  document.body.classList.add('con-js');

  /* Las ideas de hover e inView de Motion se adaptan a enlaces y secciones de HTML.
     https://github.com/motiondivision/motion
     The MIT License (MIT)

     Copyright (c) 2024 [Motion](https://motion.dev) B.V.

     Permission is hereby granted, free of charge, to any person obtaining a copy
     of this software and associated documentation files (the "Software"), to deal
     in the Software without restriction, including without limitation the rights
     to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
     copies of the Software, and to permit persons to whom the Software is
     furnished to do so, subject to the following conditions:

     The above copyright notice and this permission notice shall be included in all
     copies or substantial portions of the Software.

     THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
     IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
     FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
     AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
     LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
     OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
     SOFTWARE.
  */
  function initMotion(){
    const style=getComputedStyle(document.documentElement);
    const ease=style.getPropertyValue('--ease-4').trim()||'ease-out';
    const running=new Map();
    const fine=matchMedia('(hover:hover) and (pointer:fine)');
    const home=one('.portada');
    const media=one('.arte-nota .encuadre');
    const bar=one('.progreso-lectura');
    const text=one('.texto');
    const nativeScroll=CSS.supports('animation-timeline:scroll(root block)')&&CSS.supports('animation-range:0px 84vh');
    // Un único reflejo mientras el aviso entra en pantalla. No hay bucles ni temporizadores de repetición.
    const banner=one('.banda');
    let lastGlint=-Infinity;
    function glint(){
      if(reduced.matches||document.hidden||performance.now()-lastGlint<2200)return;
      lastGlint=performance.now();
      banner.classList.add('reflejo');
    }
    banner.addEventListener('animationend',event=>{
      if(event.animationName==='al-reflejo')banner.classList.remove('reflejo');
    });
    banner.addEventListener('pointerenter',event=>{
      if(fine.matches&&event.pointerType!=='touch')glint();
    });
    banner.addEventListener('focusin',event=>{if(event.target.matches(':focus-visible'))glint();});
    if(window.IntersectionObserver){
      const notice=new IntersectionObserver(([entry])=>{
        if(entry.isIntersecting && entry.intersectionRatio>=.28)glint();
      },{threshold:.28});
      notice.observe(banner);
    }
    let settling=0;
    // Las alternativas ya quedaron inicializadas. Evitar que se plieguen a la vista al cargar.
    if(text)requestAnimationFrame(()=>requestAnimationFrame(()=>text.classList.add('con-interaccion')));

    function animate(node,frames,ms,delay=0,easing=ease){
      if(!node||reduced.matches||!node.animate||document.hidden)return;
      running.get(node)?.cancel();
      const effect=node.animate(frames,{duration:ms,delay,easing,fill:'backwards'});
      running.set(node,effect);
      const release=()=>{if(running.get(node)===effect)running.delete(node);};
      effect.onfinish=effect.oncancel=release;
    }
    function reveal(node,delay=0,px=11) {
      animate(node,[{opacity:.42,translate:'0 '+px+'px'},{opacity:1,translate:'0 0'}],325,delay);
    }
    function stop(){
      for(const effect of running.values())effect.cancel();
      running.clear();
      cancelAnimationFrame(settling);
    }
    // El fin de lectura coincide con el último párrafo, antes del anuncio y los enlaces.
    // La geometría se mide al cambiar de tamaño, nunca para cada desplazamiento.
    let pending=0,end=1,travel=1,recalculate=true,displaced=false;
    function draw(){
      pending=0;
      if(reduced.matches)return;
      const y=Math.max(0,scrollY);
      if(recalculate){
        if(text)end=Math.max(1,text.getBoundingClientRect().bottom+scrollY-innerHeight*.89);
        travel=Math.max(1,innerHeight*.84);
        recalculate=false;
      }
      if(bar)bar.style.transform='scaleX('+Math.min(1,y/end).toFixed(5)+')';
      if(nativeScroll && media && displaced!==(y>0)){
        displaced=y>0;
        media.classList.toggle('en-recorrido',displaced);
      }else if(!nativeScroll&&media){
        const ratio=Math.min(1,y/travel);
        media.style.transform=ratio?'translate3d(0,'+3*ratio+'%,0) scale('+(1+.07*ratio)+')':'';
      }
    }
    function queue(){
      if(!bar&&nativeScroll&&!recalculate&&displaced===(scrollY>0))return;
      if(!pending&&!reduced.matches) pending=requestAnimationFrame(draw);
    }
    function measure(){recalculate=true;queue();}
    if(bar||media){
      window.addEventListener('scroll',queue,{passive:true});
      window.addEventListener('resize',measure);
      window.addEventListener('pageshow',measure);
      if(window.ResizeObserver && text){
        const resize=new ResizeObserver(measure);
        for(const node of [text,one('.cab-nota'),one('.arte-nota')]) resize.observe(node);
      }
      measure();
    }

    // Solo el ratón o el lápiz en suspensión pueden cambiar el punto de enfoque.
    let hovered=null,frame=0,px=0,py=0;
    function stopPan(){
      cancelAnimationFrame(frame);frame=0;
      if(hovered){
        hovered.style.removeProperty('--puntero-x');
        hovered.style.removeProperty('--puntero-y');
        hovered=null;
      }
    }
    function pan(){
      frame=0;
      if(!hovered)return;
      const bounds=hovered.getBoundingClientRect();
      if(!bounds.width||!bounds.height)return stopPan();
      const offset=v=>(Math.min(1,Math.max(0,v))*-2.9+1.45).toFixed(2)+'%';
      hovered.style.setProperty('--puntero-x',offset((px-bounds.x)/bounds.width));
      hovered.style.setProperty('--puntero-y',offset((py-bounds.y)/bounds.height));
    }
    for(const item of all('.destacado,.fila')){
      const link=one('a',item);
      link.addEventListener('pointermove',e=>{
        if(e.pointerType==='touch'||e.buttons||reduced.matches||!fine.matches)return;
        if(hovered!==item){stopPan();hovered=item;}
        px=e.clientX;py=e.clientY;
        if(!frame)frame=requestAnimationFrame(pan);
      },{passive:true});
      for(const event of ['pointerleave','pointercancel'])link.addEventListener(event,()=>{
        if(hovered===item)stopPan();
      });
    }

    // Las lecturas del archivo solo se animan la primera vez que entran por el borde inferior.
    const seen=new WeakSet();
    const watched=all('.fila,.referencias,.otras .destacado,.banda-nota,.texto > .ejemplo,.texto > .papel,.texto > .opciones-caso,.texto > .cotejo');
    const observer=window.IntersectionObserver?new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting||seen.has(entry.target))continue;
        seen.add(entry.target);
        observer.unobserve(entry.target);
        if(entry.boundingClientRect.top>innerHeight*.79&&!entry.target.matches(':focus-within')){
          reveal(entry.target,0,10);
        }
      }
    }):null;
    watched.forEach(node=>observer?.observe(node));

    if(home){
      const nav=one('.filtros nav');
      const line=newEl('span','','cursor-tema');
      const glide=style.getPropertyValue('--ease-in-out-2').trim()||ease;
      line.setAttribute('aria-hidden','true');
      nav.append(line);
      function highlight(link=one('[aria-current]',nav),instant=false){
        if(!link||reduced.matches||!nav.offsetWidth){
          nav.classList.remove('con-cursor');
          return;
        }
        const target=link.getBoundingClientRect();
        const origin=nav.getBoundingClientRect().left;
        const start=line.getBoundingClientRect();
        const skip=instant||!nav.classList.contains('con-cursor');
        running.get(line)?.cancel();
        line.style.left=(target.left-origin)+'px';
        line.style.width=target.width+'px';
        nav.classList.add('con-cursor');
        if(!skip && target.width && (Math.abs(start.x-target.x)>.25||Math.abs(start.width-target.width)>.25)){
          const transform='translateX('+(start.x-target.x)+'px) scaleX('+(start.width/target.width)+')';
          animate(line,[{transform},{transform:'none'}],235,0,glide);
        }
      }
      for(const link of all('a',nav)){
        link.addEventListener('pointerenter',event=>{
          if(event.pointerType!=='touch'&&fine.matches)highlight(link);
        });
        link.addEventListener('focus',()=>{if(link.matches(':focus-visible'))highlight(link);});
      }
      nav.addEventListener('pointerleave',()=>highlight());
      nav.addEventListener('focusout',event=>{if(!nav.contains(event.relatedTarget))highlight();});
      const align=()=>highlight(undefined,true);
      window.addEventListener('resize',align);
      window.addEventListener('pageshow',align);
      reduced.addEventListener('change',align);
      document.fonts?.ready.then(align);
      align();
      onResults=mode=>{
        stopPan();
        highlight();
        if(reduced.matches||mode==='sync')return;
        cancelAnimationFrame(settling);
        settling=requestAnimationFrame(()=>{
          const nodes=mode==='cover'?one('.elegidas'):mode==='more'?null:one('.titulo-bloque');
          if(nodes)reveal(nodes,0,7);
          const visible=all('.fila:not([hidden])').filter(el=>{
            const box=el.getBoundingClientRect();
            return box.top<innerHeight+60&&box.bottom>0;
          });
          let i=0;
          for(const row of visible){
            if(mode==='more'&&seen.has(row))continue;
            seen.add(row);observer?.unobserve(row);
            if(i<4)reveal(row,i++*36,9);
          }
        });
      };
    }

    // Confirmaciones breves solo al realizar la acción, no al recuperar los marcadores.
    for(const button of marks)button.addEventListener('click',()=>{
      const on=button.getAttribute('aria-pressed')==='true';
      const icon=one('.ico',button);
      animate(icon,[{transform:'scale(.84)'},{transform:'scale(1.12)',offset:.5},{transform:'scale(1)'}],255);
      if(on)animate(one('.btn-guardadas .ico'),[{translate:'0 -3px',opacity:.5},{translate:'0 0',opacity:1}],290);
    });


    // Al volver con el historial se respeta la posición de lectura. La portada se presenta una sola vez.
    const trip=performance.getEntriesByType?.('navigation')[0];
    const fresh=!location.hash&&!scrollY&&performance.now()<1000&&trip?.type==='navigate';
    if(fresh && !reduced.matches && !document.documentElement.dataset.pasaje){
      const external=!document.referrer||!document.referrer.startsWith(location.origin+'/alertas/');
      if(home&&external){
        reveal(one('.principal .titular'),0,10);
        reveal(one('.saludo'),0,6);
      }else if(!home&&(portable||!('onpagereveal' in window))){
        reveal(one('.titulo-nota'),0,7);
      }
    }
    function reset(){
      stop();stopPan();
      banner.classList.remove('reflejo');
      if(bar)bar.style.removeProperty('transform');
      displaced=false;
      if(media){media.style.removeProperty('transform');media.classList.remove('en-recorrido');}
      measure();
    }
    window.addEventListener('pagehide',()=>{stop();stopPan();});
    window.addEventListener('beforeprint',stop);
    reduced.addEventListener('change',reset);
  }
  initMotion();
})();
