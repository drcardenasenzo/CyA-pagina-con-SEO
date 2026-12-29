(() => {
  'use strict';
  const one = (selector, root=document) => root.querySelector(selector);
  const all = (selector, root=document) => Array.from(root.querySelectorAll(selector));
  const code = one('meta[name="cya-ref"]').content;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dialogs = all('dialog');
  const portable = location.protocol === 'file:';
  const newEl = (tag, text, cl) => {
    const item = document.createElement(tag);
    item.textContent = text;
    if (cl) item.className = cl;
    return item;
  };
  function enter(node, distance=6, duration=250, delay=0) {
    if (!node || !node.animate || reduced.matches || document.hidden) return;
    node.getAnimations().filter(a=>a.id==='cargo-llegada').forEach(a=>a.cancel());
    node.animate([{opacity:.45,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],
      {id:'cargo-llegada',duration,delay,easing:'cubic-bezier(.22,.63,.28,1)',fill:'backwards'});
  }
  let noticeTimer;
  function notify(message) {
    const node = one('.aviso');
    clearTimeout(noticeTimer);
    node.textContent = message;
    noticeTimer = setTimeout(() => { node.textContent = ''; }, 2850);
  }
  // A medición se remiten únicamente el código del caso y la ubicación del control.
  function signal(name, origin) {
    window.dataLayer?.push({event:'cargo_'+name, cargo:code, ubicacion:origin});
  }
  let originFocus;
  function openDialog(box) {
    if (box!==favorites && favorites?.open) favorites.close();
    if (!box.open) {
      originFocus = document.activeElement;
      box.showModal();
      box.scrollTop=0;
      if(!reduced.matches&&box.animate&&window.matchMedia('(max-width:600px)').matches){
        box.animate([{translate:'0 48px',opacity:0},{translate:'0 0',opacity:1}],{duration:290,easing:'cubic-bezier(.17,.8,.34,1)'});
      }else enter(box,9,195);
    }
  }
  for (const box of dialogs) {
    box.addEventListener('close',()=>{
      if(!box.open && document.activeElement===document.body && originFocus?.isConnected) originFocus.focus({preventScroll:true});
    });
    one('[data-cerrar]',box).addEventListener('click', () => box.close());
    box.addEventListener('click', event => {
      if (event.target !== box) return;
      const b = box.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right ||
          event.clientY < b.top || event.clientY > b.bottom) box.close();
    });
  }
  // El vínculo a WhatsApp solo existe con las dos confirmaciones válidas y el diálogo abierto.
  const contact = one('#contactar');
  const form = one('form',contact);
  const wa = one('[data-wa-final]',contact);
  const hint = one('#estado-wa');
  const floating = one('.wa-float');
  const originalHint = hint.textContent;
  const validCode = /^CARGO-\d{3,5}$/.test(code) && one('.referencia',contact).textContent===code;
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
    const origin = window.cyaCargo?.heading;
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
        target.closest('dialog, .cabeza') || !target.matches('a, button, input, select, summary')) return;
    const b=floating.getBoundingClientRect(), r=target.getBoundingClientRect();
    if (r.bottom>b.top-6 && r.right>b.left-6 && r.top<b.bottom+6 && r.left<b.right+6)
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

  // Marcadores explícitos. Sólo se almacenan los números de los casos guardados.
  const savedKey='cya_cargo_guardados_v1';
  const favorites=one('#guardados');
  const savedBox=one('.favoritas');
  const records=new Map();
  // Los marcadores se resuelven solo contra los enlaces públicos de los casos.
  const registry=one('#lecturas');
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
    for(const total of all('[data-total]')) {
      total.hidden=!saved.size;
      total.dataset.total=String(saved.size);
    }
    for (const trigger of all('[data-ver-guardados]')) {
    trigger.setAttribute('aria-label',saved.size?'Guardados '+saved.size+(saved.size===1?' caso':' casos'):'Guardados');
    trigger.classList.toggle('activo',saved.size>0);
    }
    for (const b of all('[data-guardar]')) {
      const active=saved.has(+b.dataset.guardar);
      b.setAttribute('aria-pressed',String(active));
      b.setAttribute('aria-label',(active?'Guardado. Quitar caso. ':'Guardar caso. ')+b.dataset.nombre);
      const label = one('span',b);
      if (label) label.textContent=active?'Guardado':'Guardar';
      b.title=active?'Quitar de guardados':'Guardar para después';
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
      saved.has(id)?'Caso guardado en este navegador':'Caso quitado de guardados');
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
      remove.setAttribute('aria-label','Quitar de guardados. '+title);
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
  document.addEventListener('click', event=>{
    const b=event.target.closest('[data-guardar]');
    if (b) toggleSaved(+b.dataset.guardar);
  });
  for (const b of all('[data-ver-guardados]')) b.addEventListener('click',()=>{
    if(stored) readSaved();
    reflect();renderSaved();openDialog(favorites);
  });
  window.addEventListener('pageshow',()=>{if(stored) readSaved();reflect();});
  window.addEventListener('storage',e=>{
    if(e.key!==savedKey&&e.key!==null)return;
    readSaved();reflect();if(favorites.open)renderSaved();
  });

  function sharingDialog(){
    const share=one('#compartir');
    const field=one('#enlace-nota');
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



  // La copia en papel siempre incluye las fuentes de la nota.
  const folded=all('details');
  let previous=[];
  addEventListener('beforeprint',()=>{previous=folded.map(el=>el.open);folded.forEach(el=>el.open=true);});
  addEventListener('afterprint',()=>{folded.forEach((el,i)=>el.open=!!previous[i]);});
  if (one('[data-compartir]')) sharingDialog();
  one('[data-imprimir]')?.addEventListener('click',()=>window.print());



  document.documentElement.classList.add('ready');
  const mobile=matchMedia('(max-width:760px)');
  const body=document.body;
  const stage=one('.cine');
  const directory=one('#casos');
  const goto=(top,instant=false)=>window.scrollTo({top,behavior:instant||reduced.matches?'instant':'smooth'});
  const restore=history.state?.cargo;
  const remember=patch=>{
    try { history.replaceState({...history.state,cargo:{...history.state?.cargo,...patch}},''); }
    catch (_) { /* file:// y navegadores con almacenamiento deshabilitado */ }
  };
  let closeHint=()=>{};
  // El tirador solo captura el gesto vertical en su propio borde. El texto conserva el scroll nativo.
  function grip(sheet,dismiss){
    const handle=newEl('span','','tirador');
    handle.setAttribute('aria-hidden','true');
    sheet.prepend(handle);
    let action=null, tween=null;
    function settle(close=false){
      const start=parseFloat(getComputedStyle(sheet).translate)||0;
      const last=parseFloat(getComputedStyle(sheet).translate.split(' ')[1])||start;
      action=null;
      sheet.style.removeProperty('translate');
      const finish=()=>{if(close)dismiss()};
      if(reduced.matches||!sheet.animate||Math.abs(last)<1){finish();return;}
      const to=close?sheet.offsetHeight+100:0;
      tween=sheet.animate([{translate:'0 '+last+'px'},{translate:'0 '+to+'px'}],
        {duration:close?166:242,easing:close?'ease-in':'cubic-bezier(.16,.77,.27,1)'});
      tween.onfinish=()=>{tween=null;finish();};
    }
    function reset(){
      if(tween){tween.onfinish=null;tween.cancel();tween=null;}
      sheet.style.removeProperty('translate');
      action=null;
    }
    handle.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||action)return;
      const start=parseFloat(getComputedStyle(sheet).translate.split(' ')[1])||0;
      reset();
      sheet.getAnimations().filter(a=>a.effect?.target===sheet).forEach(a=>a.cancel());
      action={id:e.pointerId,initial:e.clientY-start,y:e.clientY,t:e.timeStamp,v:0,delta:start};
      sheet.style.translate='0 '+start+'px';
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove',e=>{
      if(action?.id!==e.pointerId)return;
      const dy=e.clientY-action.initial, dt=Math.max(e.timeStamp-action.t,1);
      action.delta=dy<0?Math.max(-9,dy*.14):dy;
      action.v=(e.clientY-action.y)/dt;
      action.y=e.clientY;action.t=e.timeStamp;
      sheet.style.translate='0 '+action.delta+'px';
    });
    handle.addEventListener('pointerup',e=>{
      if(action?.id!==e.pointerId)return;
      const {delta,v,t}=action;
      const close=delta>Math.min(110,sheet.offsetHeight*.26)||(delta>25&&v>.52&&e.timeStamp-t<110);
      settle(close);
    });
    for(const ev of ['lostpointercapture','pointercancel'])handle.addEventListener(ev,e=>{
      if(action?.id===e.pointerId)settle();
    });
    sheet.addEventListener('close',()=>{if(!sheet.open)reset()});
    addEventListener('resize',()=>{if(action||tween)reset()},{passive:true});
    new MutationObserver(()=>{if(sheet.hidden)reset();}).observe(sheet,{attributeFilter:['hidden']});
  }
  dialogs.forEach(box=>grip(box,()=>box.close()));
  // Embla acompaña al dedo. Los puntos siguen perteneciendo a la foto incluso durante un arrastre.
  function cinema() {
    const rail=one('.carrusel'), slides=all('.escena',stage), thumbs=all('.mini',stage);
    const panel=one('#pista'), intro=one('.rotulo-principal');
    const points=JSON.parse(one('#pistas').textContent);
    const info=one('#ahora');
    let active=0, anchor=null, dragging=false, slider;
    // La altura del título de cada caso es variable. Reservar el rectángulo entre ambos textos.
    function fitPins(){
      if(!mobile.matches)return;
      const hero=one('#identidad'), top=intro.offsetTop+hero.offsetTop+hero.offsetHeight;
      const gap=innerHeight<680?28:34;
      for(const slide of slides) {
        const photo=one('.negativo',slide), info=one('.pie-escena',slide);
        const low=top-photo.offsetTop+gap;
        const high=info.offsetTop-photo.offsetTop-gap;
        photo.style.setProperty('--limite-alto',low+'px');
        photo.style.setProperty('--limite-bajo',high+'px');
      }
    }
    fitPins();
    if(window.ResizeObserver){
      const fit=new ResizeObserver(fitPins);
      [stage,intro,...all('.pie-escena',stage)].forEach(el=>fit.observe(el));
    }
    window.addEventListener('resize',fitPins,{passive:true});
    const start=slides[restore?.scene] ? restore.scene : 0;
    closeHint=(returnFocus=false)=>{
      if(!anchor)return;
      const trigger=anchor;
      anchor=null;
      trigger.setAttribute('aria-expanded','false');
      panel.hidden=true;
      stage.classList.remove('detalle-abierto');
      intro.inert=false;
      if(returnFocus)trigger.focus({preventScroll:true});
    };
    function reveal(button) {
      if(anchor===button){closeHint(true);return;}
      if(anchor)closeHint();
      anchor=button;
      const [label,title,detail]=points[button.dataset.punto];
      one('#objeto').textContent=label;
      one('#titulo-pista').textContent=title;
      one('p',panel).textContent=detail;
      one('a',panel).href=one('.leer',slides[active]).href;
      button.setAttribute('aria-expanded','true');
      panel.hidden=false;
      stage.classList.add('detalle-abierto');
      intro.inert=true;
      panel.focus({preventScroll:true});
      if(!reduced.matches && panel.animate) {
        panel.getAnimations().forEach(a=>a.cancel());
        panel.animate([{opacity:0,translate:'0 '+(mobile.matches?'35':'16')+'px'},{opacity:1,translate:'0 0'}],
          {duration:330,easing:'cubic-bezier(.18,.74,.17,1)'});
      }
    }
    grip(panel,()=>closeHint(true));
    one('[data-ocultar]').addEventListener('click',()=>closeHint(true));
    document.addEventListener('click',e=>{
      if(e.target.closest('dialog'))return;
      const target=e.target.closest('[data-punto]');
      if(target&&!dragging){reveal(target);return;}
      if(!panel.contains(e.target)&&anchor)closeHint();
    });
    one('#pista').addEventListener('keydown',e=>{
      if(e.key==='Tab' && !e.shiftKey && e.target===one('a',panel)){
        e.preventDefault();closeHint(true);
      }
    });
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!one('dialog[open]'))closeHint(true);
    });
    function select(index,animate=true){
      closeHint();
      active=index;
      slides.forEach((slide,i)=>{
        slide.inert=i!==index;
        if(i!==index)slide.setAttribute('inert','');
        else slide.removeAttribute('inert');
        thumbs[i].setAttribute('aria-pressed',String(i===index));
      });
      if(animate){
        const frame=one('.mini[aria-pressed=true]');
        if(!reduced.matches&&frame?.animate){
          frame.getAnimations().filter(a=>a.id==='cargo-seleccion').forEach(a=>a.cancel());
          frame.animate([{scale:.94},{scale:1.04,offset:.56},{scale:1}],{id:'cargo-seleccion',duration:385,easing:'ease-out'});
        }
        info.textContent=slides[index].getAttribute('aria-label');
        remember({scene:index});
        enter(one('.rotativa',slides[index]),8,345);
      }
      if(!slider) one('.pelicula').style.transform='translate3d('+(-100*active)+'%,0,0)';
    }
    if(window.EmblaCarousel){
      slider=window.EmblaCarousel(rail,{
        loop:true,align:'start',duration:reduced.matches?0:24,startIndex:start,watchFocus:false,
        // El nuevo contacto reinicia la supresión de clics del arrastre anterior,
        // incluso si cae directamente en «Leer el caso» o «Guardar».
        watchDrag:(_engine,event)=>!event.touches || event.touches.length===1
      });
      slider.on('select',()=>select(slider.selectedScrollSnap()));
      slider.on('pointerDown',()=>{dragging=false;stage.classList.add('agarrada')});
      slider.on('scroll',()=>{
        if(!stage.classList.contains('agarrada'))return;
        dragging=true;
        if(anchor)closeHint();
      });
      slider.on('pointerUp',()=>{
        stage.classList.remove('agarrada');
        setTimeout(()=>{dragging=false},0);
      });
      slider.on('reInit',()=>{
        dragging=false;
        stage.classList.remove('agarrada');
        if(slider.selectedScrollSnap()!==active)select(slider.selectedScrollSnap(),false);
      });
      reduced.addEventListener?.('change',()=>slider.reInit({duration:reduced.matches?0:24}));
    }
    select(start,false);
    const move=index=>{
      const next=(index+slides.length)%slides.length;
      if(next===active){closeHint();return;}
      if(slider)slider.scrollTo(next,reduced.matches);else select(next);
    };
    for (const btn of thumbs)btn.addEventListener('click',()=>move(+btn.dataset.indice));
    stage.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key) || event.metaKey||event.ctrlKey||event.altKey)return;
      event.preventDefault();
      move(event.key==='Home'?0:event.key==='End'?slides.length-1:active+(event.key==='ArrowLeft'?-1:1));
      thumbs[active].focus({preventScroll:true});
    });
    window.addEventListener('pageshow',()=>{
      if(slider && history.state?.cargo?.scene!=null)slider.scrollTo(history.state.cargo.scene,true);
    });
  }

  // Los términos se comparan únicamente en memoria. No se escriben en la URL, el historial ni los eventos.
  function browse(){
    const input=one('#texto'), reset=one('#limpiar'), empty=one('#vacio'), count=one('.recuento');
    const groups=all('.grupo',directory), tabs=all('[data-filtro]'), lane=one('.filtros');
    const norm=txt=>txt.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .replace(/[^a-z0-9]+/g,' ').trim();
    // Vocabulario corriente del Río de la Plata. Los sinónimos se comparan como palabras completas.
    const equivalents=[
      'romper rompi rompieron rompio rompiendo roto rota rotos rotas rotura quebraron quebro quebrada quebrado rajada rajado',
      'perder perdieron perdido perdida extraviada extraviado extraviaron extravio falto falta faltaba',
      'caida cai cayo caer cayendo caido caerse caidas', 'lastime lastimo lastimaron herido herida lesionado lesionada lesion lesiones golpeo',
      'tropece tropezon tropiezo','resbale resbalon resbalones patine', 'mojado mojada charco liquido mojaron mojo',
      'robaron robar robo sustrajeron hurto', 'devolucion devolvieron devolver devuelven',
      'choco choque chocaron chocado chocada atropello atropellaron accidente', 'auto coche vehiculo automovil carro',
      'colectivo bondi bus omnibus', 'cochera garaje garage estacionamiento playa', 'goma cubierta neumatico rueda',
      'casa vivienda hogar','depto deptos departamento departamentos piso', 'arriba superior', 'propietario dueno duena titular',
      'nene hija hijo nena nino nina chico chica bebe', 'alquilo alquiler inquilino inquilina', 'sucursal comercio negocio local tienda vendedor',
      'supermercado super hipermercado', 'telefono celular movil smartphone', 'ropa prenda prendas', 'producto compra pedido compre pedi comprado', 'equipaje valija bolso bulto maleta maletas', 'caneria canerias tubo cano canos',
      'ruido ruidos zumbido zumba', 'gotera gotea goteo filtracion filtra humedad', 'inunda inundo inundado inundada inundacion', 'empezo comenzo aparecio aparecieron', 'cartel letrero', 'envio encomienda paquete correo', 'llueve llovio lluvia',
      'volco volcar derramo derramaron', 'mordio mordedura mordida mordieron', 'entrega llego recibi entregaron'
    ];
    const words=new Map();
    for(const set of equivalents){
      const group=norm(set).split(' ');
      for(const word of group)words.set(word,group);
    }
    const asWords=s=>new Set(norm(s).split(' '));
    const ranking=newEl('ul','','coincidencias');
    ranking.hidden=true;
    one('.resultados').prepend(ranking);
    const entries=all('.resultado',directory).map(row=>{
      const {id,tema,terminos}=row.dataset;
      const title=records.get(+id).title;
      return {node:row,parent:row.parentElement,id:+id,topic:tema,title:asWords(title),text:asWords(terminos+' '+title+' '+records.get(+id).group)};
    });
    let topic=tabs.some(t=>t.dataset.filtro===restore?.topic)?restore.topic:'todos';
    const ignora=asWords('a al ante ayer como con cuanto cuando de del desde donde durante el en era es estaba estan estamos hacer hace hay fue la las le lo los me mi mis muy necesito no o otro otra quien para pago pagar paga puedo paso por porque que quedó reclamo reclamar responde responsabilidad responsable se si sin soy te tengo tiene tenia un una uno y yo');
    function update(animate=false){
      const q=norm(input.value);
      const num=q.match(/^(?:cargo )?0*(\d{1,3})$/);
      const keywords=q.split(' ').filter(w=>w&&!ignora.has(w));
      function matches(doc,w){
        if(doc.has(w))return true;
        if(words.has(w)&&words.get(w).some(s=>doc.has(s)))return true;
        let stem=w.length>4?w.replace(/s$/,''):w;
        if(stem.length>=6)stem=stem.replace(/(ado|ada|aron|aba|ando|ia|io)$/,'');
        return stem.length>=2&&[...doc].some(s=>s.startsWith(stem));
      }
      const searching=Boolean(num||keywords.length);
      const hits=[];
      let n=0;
      if(!searching && ranking.childElementCount){
        // Se reubican los mismos vínculos. Los marcadores conservan su estado.
        for(const {parent,node} of entries)parent.append(node);
      }
      ranking.hidden=!searching;
      for(const {node,id,topic:key,text,title} of entries){
        const match=(topic==='todos'||topic===key)&&(num ? +num[1]===id :
          keywords.every(w=>matches(text,w)));
        node.hidden=!match;
        if(match){
          n++;
          if(searching){
            const score=keywords.reduce((sum,w)=>sum+(title.has(w)?10:text.has(w)?7:matches(title,w)?5:1),0);
            hits.push({node,score});
          }
        }
      }
      if(searching) {
        hits.sort((a,b)=>b.score-a.score);
        for(const {node} of hits)ranking.append(node);
      }
      for(const group of groups)group.hidden=searching||!one('.resultado:not([hidden])',group);
      for (const btn of tabs) {
        if(btn.dataset.filtro===topic)btn.setAttribute('aria-current','true');
        else btn.removeAttribute('aria-current');
      }
      one('.resultados').classList.toggle('filtrada',topic!=='todos');
      count.textContent=(!q && topic==='todos')?'':n===1?'1 caso':n+' casos';
      reset.hidden=!input.value;
      empty.hidden=n>0;
      if(animate)enter(n?one('.resultados'):empty,8,265);
      return n;
    }
    const dirTop=()=>Math.max(0,directory.getBoundingClientRect().top+scrollY-(mobile.matches?61:68));
    function toList(focus,instant=false){
      closeHint();
      if(focus)input.focus({preventScroll:true});
      const y=dirTop();
      if(focus&&!instant&&Math.abs(scrollY-y)>innerHeight*.3){
        // Mantener el foco en el teclado al abrir la búsqueda. Se anima el contenido, nunca el campo en uso.
        goto(y,true);
        enter(one('.resultados'),17,380);
      }else goto(y,instant);
    }
    input.addEventListener('input',()=>{update();if(directory.getBoundingClientRect().top<0)goto(dirTop(),true);});
    input.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&input.value){e.preventDefault();input.value='';update();}
      if(e.key==='Enter'){e.preventDefault();input.blur();goto(dirTop());}
    });
    reset.addEventListener('click',()=>{input.value='';update();toList(true);});
    function setTopic(k,instant=false){
      topic=k;remember({topic});
      update(!instant);
      const current=one('[aria-current]',lane);
      const dest=current.offsetLeft-lane.offsetLeft-(lane.clientWidth-current.offsetWidth)/2;
      lane.scrollTo({left:dest,behavior:instant||reduced.matches?'instant':'smooth'});
      toList(false,instant);
    }
    for(const button of tabs)button.addEventListener('click',e=>{
      e.preventDefault();setTopic(button.dataset.filtro);
    });
    one('[data-restablecer]').addEventListener('click',()=>{
      input.value='';setTopic('todos');one('[data-filtro]').focus({preventScroll:true});
    });
    for(const label of all('[data-busca],[data-explorar],[data-volver],#vacias a')){
      label.addEventListener('click',event=>{
        if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        if(favorites.open)favorites.close();
        if(label.hasAttribute('data-volver')){goto(0);return;}
        if(label.matches('[data-explorar],#vacias a') && directory.getBoundingClientRect().top<innerHeight*.45){
          input.value='';setTopic('todos');return;
        }
        toList(label.hasAttribute('data-busca'));
        if(event.detail===0 && !label.hasAttribute('data-busca')) {
          const target=one('#titulo-casos');target.tabIndex=-1;target.focus({preventScroll:true});
        }
      });
    }
    update();
    const hashStart=()=>{
      if(location.hash==='#buscar'||location.hash==='#casos')toList(location.hash==='#buscar',true);
      else if(tabs.some(btn=>btn.dataset.filtro===location.hash.slice(1)))setTopic(location.hash.slice(1),true);
    };
    addEventListener('hashchange',hashStart);
    addEventListener('pageshow',()=>{if(input.value)update();});
    if(topic!=='todos'){
      const current=one('[aria-current]',lane);
      lane.scrollTo({left:current.offsetLeft-lane.offsetLeft-(lane.clientWidth-current.offsetWidth)/2,behavior:'instant'});
    }
    if(performance.getEntriesByType('navigation')[0]?.type!=='back_forward'&&location.hash)requestAnimationFrame(hashStart);
  }

  function reading(){
    const options=all('[data-op]');
    const panels=all('.explica');
    const track=one('.opciones');
    function show(index,animate=true){
      track.style.setProperty('--seleccion',index);
      options.forEach((opt,i)=>{
        opt.setAttribute('aria-pressed',String(i===index));
        panels[i].hidden=index!==i;
      });
      if(animate)enter(panels[index],6,280);
    }
    show(0,false);
    options.forEach((opt,i)=>{
      opt.addEventListener('click',()=>show(i));
      opt.addEventListener('keydown',e=>{
        if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
        e.preventDefault();
        const index=(i+(e.key==='ArrowRight'?1:-1)+options.length)%options.length;
        options[index].focus();show(index);
      });
    });
    const back=one('[data-regreso]');
    if(document.referrer && history.length>1){
      const from=new URL(document.referrer);
      if(from.origin===location.origin&&from.pathname===back.pathname) {
        back.addEventListener('click',e=>{
          if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
          e.preventDefault();history.back();
        });
      }
    }
  }
  if(stage){cinema();browse();}else reading();
  const invitation=one('.consulta');
  if(window.IntersectionObserver && !reduced.matches){
    const beam=new IntersectionObserver(entries=>{
      invitation.classList.toggle('brillo',entries[0].isIntersecting);
    },{threshold:.1});
    beam.observe(invitation);
  }
  const indicator=one('.progreso'), article=one('article');
  // Solo se anima la entrada inicial. Al volver atrás se conserva la posición elegida.
  if(stage && !location.hash && !reduced.matches && performance.getEntriesByType?.('navigation')[0]?.type==='navigate' && !document.referrer){
    enter(one('.rotulo-principal h1'),10,530);
    enter(one('.rotulo-principal p'),8,510,70);
    enter(one('.pie-escena .rotativa'),8,520,110);
  }
  const shortcuts=all('.muelle a');
  let selected,queued=false;
  // Evitar el destello de texto blanco sobre papel al saltar directamente al buscador o a las fuentes.
  let headerMode=-1;
  function headerState(top){
    const next=top<=42?0:top>Math.min(235,innerHeight*.34)?2:1;
    if(next===headerMode)return;
    headerMode=next;
    body.classList.toggle('desplazada',next>0);
    body.classList.toggle('sobre-papel',next===2);
  }
  function frame(){
    queued=false;
    const top=Math.max(0,scrollY);
    const end=(stage||article).offsetHeight;
    const idx=stage&&top<end-innerHeight*.47?0:1;
    if(idx!==selected){
      shortcuts.forEach((btn,n)=>{if(n===idx)btn.setAttribute('aria-current','true');else btn.removeAttribute('aria-current');});
      selected=idx;
    }
    headerState(top);
    if(!stage){
      indicator.style.setProperty('--avance',String(Math.min(1,top/Math.max(end-innerHeight,1))));
    } else {
      stage.style.setProperty('--viaje',String(reduced.matches?0:Math.min(1,top/end)));
      if(top>innerHeight*.24)closeHint();
    }
  }
  function schedule(){
    headerState(scrollY);
    if(queued)return;
    queued=true;
    requestAnimationFrame(frame);
  }
  frame();
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('pageshow',schedule);
})();
