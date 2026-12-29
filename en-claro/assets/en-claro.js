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
    node.getAnimations().filter(a=>a.id==='ec-llegada').forEach(a=>a.cancel());
    node.animate([{opacity:.45,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],
      {id:'ec-llegada',duration,delay,easing:'cubic-bezier(.22,.63,.28,1)',fill:'backwards'});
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
    window.dataLayer?.push({event:'en_claro_'+name, en_claro:code, ubicacion:origin});
  }
  let originFocus;
  function openDialog(box) {
    if (box!==favorites && favorites?.open) favorites.close();
    if (!box.open) {
      originFocus = document.activeElement;
      box.showModal();
      box.scrollTop=0;
      if(window.matchMedia('(max-width:800px)').matches&&box.animate&&!reduced.matches){
        box.animate([{translate:'0 45px',opacity:.25},{translate:'0 0',opacity:1}],{duration:275,easing:'cubic-bezier(.18,.76,.22,1)'});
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
  const validCode = /^EC-\d{3,5}$/.test(code) && one('.referencia',contact).textContent===code;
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
    const origin = window.cyaEnClaro?.heading;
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
        target.closest('dialog, .cabeza, .bandeja') || !target.matches('a, button, input, select, summary')) return;
    const b=floating.getBoundingClientRect(), r=target.getBoundingClientRect();
    const dock=one('.bandeja').getBoundingClientRect(),top=one('.cabeza').getBoundingClientRect();
    const covers=panel=>panel.width&&r.bottom>panel.top-6&&r.right>panel.left-6&&r.top<panel.bottom+6&&r.left<panel.right+6;
    if (covers(b)||covers(dock)||covers(top))target.scrollIntoView({block:'center',behavior:'instant'});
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

  // Marcadores explícitos. Sólo se almacenan los números de los ejemplos guardados.
  const savedKey='cya_en_claro_guardados_v1';
  const favorites=one('#guardados');
  const savedBox=one('.favoritas');
  const records=new Map();
  // Los marcadores se resuelven solo contra los enlaces públicos de los ejemplos.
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
    const total=one('[data-total]');
    total.hidden=!saved.size;
    total.dataset.total=String(saved.size);
    const trigger=one('[data-ver-guardados]');
    trigger.setAttribute('aria-label',saved.size?'Guardados '+saved.size+(saved.size===1?' ejemplo':' ejemplos'):'Guardados');
    trigger.classList.toggle('activo',saved.size>0);
    for (const b of all('[data-guardar]')) {
      const active=saved.has(+b.dataset.guardar);
      b.setAttribute('aria-pressed',String(active));
      b.setAttribute('aria-label',(active?'Guardado. Quitar ejemplo. ':'Guardar ejemplo. ')+b.dataset.nombre);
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
    if (!one('dialog[open]')) notify(!stored ? 'Tu navegador impide guardar al salir de esta página.' :
      saved.has(id)?'Ejemplo guardado en este navegador':'Ejemplo quitado de guardados');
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
  one('[data-ver-guardados]').addEventListener('click',()=>{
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
  const home=!Number(document.body.dataset.numero);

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
  const body=document.body;
  const narrow=matchMedia('(max-width:800px)');
  const savedState=()=>history.state?.claro||{};
  function remember(patch){
    try{history.replaceState({...history.state,claro:{...savedState(),...patch}},'')}catch(_){}
  }
  const go=(top,now=false)=>scrollTo({top:Math.max(0,top),behavior:now||reduced.matches?'instant':'smooth'});
  function trace(el){
    const word=one('.original .literal em',el);
    if(!word||reduced.matches||!word.animate||document.hidden)return;
    word.getAnimations().filter(a=>a.id==='rotulador').forEach(a=>a.cancel());
    word.animate([{backgroundSize:'0% 96%',backgroundPosition:'0% 55%'},{backgroundSize:'100% 96%',backgroundPosition:'0% 55%'}],
      {id:'rotulador',duration:468,delay:98,easing:'cubic-bezier(.34,.22,.24,.99)',fill:'backwards'});
  }

  // El mazo conserva su estado visual al tomar la hoja mientras vuelve a su lugar.
  function deck(){
    const stage=one('.archivo'),pile=one('.muestra'),pages=all('.pliego',pile),tabs=all('[data-pos]',stage),live=one('#cambio');
    const total=pages.length,wrap=n=>(n+total)%total;
    let index=pages[savedState().page]?savedState().page:0;
    let raf=0,drag=null,x=0,near=null,width=pile.clientWidth,target=index,suppress=false;
    const clear=page=>{
      if(!page)return;
      page.classList.remove('moviendose');
      for(const key of ['transform','opacity','z-index'])page.style.removeProperty(key);
    };
    function choose(n,tell=true){
      cancelAnimationFrame(raf);raf=0;x=0;
      const hadFocus=pages[index].contains(document.activeElement);
      index=n;target=n;
      pages.forEach((page,i)=>{
        clear(page);
        page.toggleAttribute('inert',i!==index);
        tabs[i].setAttribute('aria-pressed',String(i===index));
      });
      near=null;
      stage.classList.remove('agarrando');
      if(tell){
        remember({page:index});live.textContent=pages[index].getAttribute('aria-label');
        if(hadFocus)tabs[index].focus({preventScroll:true});
        trace(pages[index]);
      }
    }
    function paint(value,next){
      const sheet=pages[index],under=pages[next];
      if(near&&near!==under)clear(near);
      near=under;
      sheet.classList.add('moviendose');sheet.style.zIndex='2';
      under.classList.add('moviendose');under.style.zIndex='1';
      x=value;
      const f=Math.min(1,Math.abs(x)/width),dir=x>0?1:-1;
      if(reduced.matches){
        sheet.style.transform='translateX('+x+'px)';under.style.transform='none';
      }else{
        sheet.style.transform='translate3d('+x+'px,'+(-Math.sin(Math.PI*f)*9)+'px,0) rotate('+(dir*7*f)+'deg)';
        under.style.transform='translateY('+(7*(1-f))+'px) scale('+(.968+.032*f)+') rotate('+(-dir*1.8*(1-f))+'deg)';
      }
      sheet.style.opacity=String(Math.min(1,Math.max(0,(1-f)*2.18)));
      under.style.opacity=String(Math.min(1,.72+.45*f));
    }
    function glide(next,dir){
      cancelAnimationFrame(raf);
      target=next;
      stage.classList.remove('agarrando');
      const start=x,finish=next===index?0:dir*width*1.05;
      const beneath=next===index?wrap(index-(Math.sign(x)||dir)):next;
      if(reduced.matches||Math.abs(finish-start)<1){choose(next,next!==index);return;}
      const duration=finish?Math.max(181,388*Math.abs(finish-start)/width):285;
      const t0=performance.now();
      function tick(time){
        const t=Math.max(0,Math.min(1,(time-t0)/duration));
        const k=1-Math.pow(1-t,finish?2.4:3.4);
        if(t>=1){choose(next,next!==index);return;}
        paint(start+(finish-start)*k,beneath);
        raf=requestAnimationFrame(tick);
      }
      raf=requestAnimationFrame(tick);
    }
    function step(n,sign){
      if(drag)return;
      if(raf)choose(target,false);
      if(n===index)return;
      width=pile.clientWidth;
      glide(n,sign||((n-index+total)%total<=total/2?-1:1));
    }
    for(const b of tabs)b.addEventListener('click',()=>step(+b.dataset.pos));
    for(const b of all('[data-paso]',stage))b.addEventListener('click',()=>step(wrap(target+Number(b.dataset.paso)),-Number(b.dataset.paso)));
    stage.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const n={Home:0,End:total-1,ArrowLeft:wrap(target-1),ArrowRight:wrap(target+1)}[e.key];
      if(n===undefined)return;
      e.preventDefault();step(n);tabs[n].focus({preventScroll:true});
    });
    function stop(){
      drag=null;suppress=false;choose(index,false);width=pile.clientWidth;
    }
    function down(e){
      suppress=false;
      if(!e.isPrimary){if(drag)stop();return;}
      if(e.button!==0||drag||(e.pointerType==='mouse'&&e.target.closest('button,a')))return;
      if(e.pointerType==='touch'&&(e.clientX<16||e.clientX>innerWidth-16))return;
      width=pile.clientWidth;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,prev:e.clientX,dt:e.timeStamp,v:0,active:false};
    }
    function move(e){
      if(e.pointerId!==drag?.id)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.active){
        if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
        if(Math.abs(dy)>Math.abs(dx)*.94){drag=null;return;}
        if(raf){cancelAnimationFrame(raf);raf=0;}
        drag.start=x;
        drag.active=true;suppress=true;
        pile.setPointerCapture(e.pointerId);
        stage.classList.add('agarrando');
      }
      const dt=Math.max(1,e.timeStamp-drag.dt);
      drag.v=.55*drag.v+.45*(e.clientX-drag.prev)/dt;
      drag.prev=e.clientX;drag.dt=e.timeStamp;
      const val=Math.min(width,Math.max(-width,dx+drag.start));
      paint(val,wrap(index+(val<0?1:-1)));
    }
    function end(e){
      if(e.pointerId!==drag?.id)return;
      const {active,dt,v}=drag;
      drag=null;
      if(!active)return;
      const dir=Math.sign(x)||1;
      const speed=e.timeStamp-dt<100?v*dir:0;
      const turn=e.type==='pointerup'&&speed>-.35&&(Math.abs(x)>width*.245||Math.abs(x)>22&&speed>.42);
      glide(turn?wrap(index-dir):index,dir);
    }
    pile.addEventListener('pointerdown',down);
    window.addEventListener('pointermove',move,{passive:true});
    window.addEventListener('pointerup',end);
    window.addEventListener('pointercancel',end);
    // En una pantalla táctil, el primer elemento bajo el dedo suelta su captura
    // implícita cuando la toma el mazo. Sólo la pérdida del mazo termina el gesto.
    pile.addEventListener('lostpointercapture',e=>{if(e.target===pile)end(e)});
    pile.addEventListener('click',e=>{if(suppress&&e.detail){suppress=false;e.preventDefault();e.stopImmediatePropagation();}},true);
    window.addEventListener('resize',()=>{if(Math.abs(pile.clientWidth-width)>1)stop()},{passive:true});
    window.addEventListener('blur',()=>{if(drag)stop()});
    window.addEventListener('pagehide',stop);
    reduced.addEventListener?.('change',stop);
    choose(index,false);
    if(performance.getEntriesByType?.('navigation')[0]?.type!=='back_forward'&&!location.hash)trace(pages[index]);
  }


  // Hay un buscador en la portada y en cada nota. Las palabras nunca se envían ni se guardan.
  function enableSearch(){
    const box=one('#buscador'),input=one('#buscar'),list=one('#resultados ul'),heading=one('#hallazgos');
    const results=one('#resultados'),shortcuts=one('#atajos'),hint=one('.sugerencia',box);
    const clear=one('.limpiar',box),scroller=one('.hallados',box);
    const marker=one('[data-guardar] .ico');
    const clean=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim().replace(/ +/g,' ');
    const ignore=new Set(('a al algo ahora ante antes como cual cuando de del despues dicen dice dijo donde e el en era es esa ese esta este '+
      'estoy fue hacer hay he hice la las le les lo los mas me mi mis no o otra otro para pasa pero piden por porque puede puedo que quien '+
      'quieren quiero se si sin sobre son su tengo u un una unos unas voy y ya').split(' '));
    const root=t=>{
      if (/^(pag(o|os|a|an|amos|ado|ar|ando|aron|uen|as|are)|pague)$/.test(t))return 'pago';
      if (/^(descuent|descont)/.test(t))return 'descontar';
      if (/^(notific|avisad)/.test(t))return 'notifica';
      if (/^denunci(a|an|aron|o|e|as|ado|ar)$/.test(t))return 'denuncia';
      if (/^devol(v|uc)/.test(t))return 'devolucion';
      if (/^(intimaron|intimacion|intimaciones|intima|intiman)$/.test(t))return 'intimacion';
      if (/^rechaz/.test(t))return 'rechazo';
      return t.length>5 && t.endsWith('es') && /[lnrz]es$/.test(t) ? t.slice(0,-2) :
        t.length>4 && t.endsWith('s')?t.slice(0,-1):t;
    };
    const terms=phrase=>[...new Set(phrase.split(' ').filter(t=>t && !ignore.has(t)).map(root))];

    const articles=JSON.parse(one('#frases').textContent).map(([id,docName,region,literal,claves])=>{
      const {href,title:heading,group}=records.get(id);
      const phrase=clean(literal),title=clean(heading),doc=clean([docName,region,group].join(' '));
      return {id,heading,docName,href,group,literal,code:'ec'+String(id).padStart(3,'0'),phrase,title,doc,
        sets:[phrase,title,doc,clean(claves)].map(terms)};
    });
    const freq=new Map();
    for(const {sets} of articles)for(const w of new Set(sets.flat()))freq.set(w,1+(freq.get(w)||0));
    function score(article,q,tokens) {
      if(article.code===q.replace(/ /g,'')||(/^\d{1,3}$/.test(q)&&Number(article.code.slice(2))===Number(q)))return 2000;
      if(!tokens.length)return 0;
      let points=article.phrase.includes(q)?350:article.title.includes(q)?250:article.doc.includes(q)?130:0;
      let count=0;
      for(const term of tokens){
        const i=article.sets.findIndex(words=>words.some(w=>w===term||term.length>=4&&w.startsWith(term)));
        if(i<0)continue;
        count++;points+=[28,22,15,12][i]+16*Math.log(51/(freq.get(term)||4));
      }
      if(count<Math.ceil(tokens.length*.6))return 0;
      return points+(count===tokens.length?75:0);
    }

    function entry({id,literal,href,docName,heading}){
      const row=newEl('li','','entrada');
      row.dataset.codigo='EC-'+String(id).padStart(3,'0');
      const link=newEl('a','');
      link.href=href;
      link.dataset.navegar='';
      const quote=newEl('span','','literal');
      const [left,focus,right]=literal.split('*');
      quote.append('«'+left,newEl('em',focus),right+'»');
      link.append(newEl('span',docName,'rubro'),quote,newEl('span',heading,'motivo'));
      const action=newEl('button','','marca');
      action.type='button';
      action.dataset.guardar=id;action.dataset.nombre=heading;
      action.append(marker.cloneNode(true));
      row.append(link,action);
      return row;
    }
    function show(){
      const q=clean(input.value);
      clear.hidden=!input.value;
      results.hidden=!q;shortcuts.hidden=!!q;
      list.replaceChildren();scroller.scrollTop=0;
      if(!q)return;
      const tokens=terms(q);
      const matches=articles.map(a=>[score(a,q,tokens),a]).filter(p=>p[0]>0).sort((a,b)=>b[0]-a[0]);
      const count=matches.length;
      heading.textContent=count ? count+(count===1?' ejemplo encontrado':' ejemplos encontrados'):'No encontramos esa frase';
      hint.hidden=!!count;
      list.replaceChildren(...matches.map(([,a])=>entry(a)));
      reflect();
    }
    function open(){
      openDialog(box);
      input.focus({preventScroll:true});
      if(input.value)input.select();
    }
    all('[data-buscar]').forEach(b=>b.addEventListener('click',open));
    document.addEventListener('keydown',e=>{
      if(e.key==='/'&&!e.metaKey&&!e.altKey&&!e.ctrlKey&&!one('dialog[open]')&&!e.target.closest('input, textarea,[contenteditable]')){
        e.preventDefault();open();
      }
    });
    input.addEventListener('input',show);
    input.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&input.value){
        event.preventDefault();input.value='';show();
      }
    });
    clear.addEventListener('click',()=>{input.value='';show();input.focus({preventScroll:true});});
    function read(){
      show();
      if(results.hidden){input.focus();return;}
      heading.focus({preventScroll:true});enter(results,5,195);
    }
    one('form',box).addEventListener('submit',e=>{e.preventDefault();read()});
    for(const button of all('[data-sugerencia]'))button.addEventListener('click',()=>{
      input.value=one('span',button).textContent;read();
    });
    box.addEventListener('close',()=>{
      if(!box.open&&location.hash==='#buscar')history.replaceState(history.state,'',location.pathname+location.search);
    });
    window.addEventListener('pagehide',()=>{
      input.value='';show();
      for(const panel of dialogs)if(panel.open)panel.close();
    });
    // El teclado virtual reduce el espacio útil sin modificar el viewport de diseño en iOS.
    const vv=window.visualViewport;
    function fit(){
      if(!vv||!box.open||!narrow.matches||vv.scale>1.05)return;
      box.style.setProperty('--alto',Math.round(vv.height)+'px');
      box.style.setProperty('--y',Math.max(0,Math.round(vv.offsetTop))+'px');
    }
    for(const event of ['scroll','resize'])vv?.addEventListener(event,fit,{passive:true});
    box.addEventListener('focusin',fit);
    return open;
  }

  const search=enableSearch();
  if(home)deck();
  else {
    // Dos notas de la misma materia pueden ocupar distinto número de líneas.
    // La barra queda debajo de la última acción del papel incluso con texto grande.
    const root=document.documentElement,dock=one('.bandeja'),review=one('.apunte .leer');
    function fitReading(){
      if(!narrow.matches||!dock.offsetWidth||window.visualViewport?.scale>1.05)return;
      const overlaps=()=>review.getBoundingClientRect().bottom+scrollY+16>dock.getBoundingClientRect().top;
      if(!overlaps())return;
      if(!root.dataset.espacio)root.dataset.espacio='media';
      if(overlaps())root.dataset.espacio='baja';
    }
    if(document.fonts)document.fonts.ready.then(fitReading);
    else fitReading();
    window.addEventListener('resize',fitReading,{passive:true});
    trace(one('#frase'));
    const index=one('#recorrido');
    for(const btn of all('[data-recorrer],[data-indice-breve]'))btn.addEventListener('click',()=>openDialog(index));
  }

  // Las secciones siguen siendo enlaces y desplegables nativos sin JavaScript.
  const effects=new WeakMap();
  function reveal(el,expand,instant=false){
    const first=el.getBoundingClientRect().height;
    const was=effects.get(el);
    was?.cancel();
    effects.delete(el);
    el.open=expand;
    el.style.overflow='';
    if(home)remember({open:all('.tema[open]').map(node=>node.id)});
    if(reduced.matches||instant||!el.animate)return;
    const final=el.getBoundingClientRect().height;
    if(Math.abs(first-final)<1)return;
    el.open=true;
    el.style.overflow='clip';
    const anim=el.animate([{height:first+'px'},{height:final+'px'}],{
      duration:expand?330:226,easing:'cubic-bezier(.2,.68,.26,1)'});
    anim.willOpen=expand;
    effects.set(el,anim);
    anim.onfinish=()=>{
      if(effects.get(el)!==anim)return;
      el.open=expand;el.style.overflow='';effects.delete(el);
      if(home)remember({open:all('.tema[open]').map(node=>node.id)});
    };
  }
  folded.forEach(el=>{
    if(savedState().open?.includes(el.id))el.open=true;
    one('summary',el).addEventListener('click',e=>{
      if(e.defaultPrevented)return;
      e.preventDefault();
      const opening=!(effects.get(el)?.willOpen??el.open);
      reveal(el,opening);
      const top=el.getBoundingClientRect().top;
      if(opening&&top>innerHeight*.53)go(scrollY+top-one('.cabeza').offsetHeight-18);
    });
  });
  const isHome=url=>new URL(url,location.href).pathname.replace(/index\.html$/,'')===
                         new URL(body.dataset.inicio,location.href).pathname.replace(/index\.html$/,'');
  const back=one('[data-regreso]');
  function plain(e){return e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey}
  // Volver al índice que abrió la nota, incluso tras saltar entre sus apartados.
  // Ante una entrada directa o una pestaña nueva, prevalece el enlace normal.
  if(back&&document.referrer&&new URL(document.referrer).origin===location.origin&&isHome(document.referrer)){
    back.addEventListener('click',e=>{
      if(!plain(e))return;
      const depth=1+(savedState().jumps||0);
      if(history.length<=depth)return;
      if(window.navigation?.entries){
        const previous=navigation.entries()[navigation.currentEntry.index-depth]?.url;
        if(!previous||!isHome(previous))return;
      }
      e.preventDefault();
      history.go(-depth);
    });
  }
  function jump(hash,instant=false){
    if(hash==='#buscar'){search();return;}
    const dest=document.getElementById(hash.slice(1));
    if(!dest)return;
    if(dest.matches('details'))reveal(dest,true,true);
    const target=dest.matches('details')?one('summary',dest):dest;
    if(!instant){
      if(!target.hasAttribute('tabindex')&&!target.matches('summary'))target.tabIndex=-1;
      target.focus({preventScroll:true});
    }
    go(scrollY+dest.getBoundingClientRect().top-one('.cabeza').offsetHeight-(hash==='#temas'?0:18),instant);
  }
  document.addEventListener('click',event=>{
    const a=event.target.closest('a[href]');
    if(!a||event.defaultPrevented||!plain(event))return;
    if(a.closest('dialog')&&a.hash)a.closest('dialog').close();
    if(!a.hash||a.origin!==location.origin||a.pathname!==location.pathname||!document.getElementById(a.hash.slice(1)))return;
    event.preventDefault();
    if(a.hash!==location.hash){
      const state=savedState();
      const next=home?history.state:{...history.state,claro:{...state,jumps:(state.jumps||0)+1}};
      try{history.pushState(next,'',a.hash)}catch(_){}
    }
    jump(a.hash);
  });
  addEventListener('hashchange',()=>{if(location.hash)jump(location.hash,true)});
  if(location.hash&&performance.getEntriesByType?.('navigation')[0]?.type!=='back_forward')jump(location.hash,true);

  const desk=one('.escritorio'),meter=one('.progreso'),ad=one('.consulta');
  const anchors=all('.margen nav a,#recorrido nav a');
  const sections=all('#frase,#ejemplo,#revisar,#fuentes');
  let pending=false,lastCurrent='';
  function update(){
    pending=false;
    const y=Math.max(0,scrollY);
    body.classList.toggle('desplazada',y>26);
    const edge=desk.offsetHeight;
    if(!reduced.matches&&y<edge+120)desk.style.setProperty('--viaje',Math.min(y*.12,80)+'px');
    const end=home?document.documentElement.scrollHeight:ad.getBoundingClientRect().top+y;
    meter.style.setProperty('--progreso',Math.max(0,Math.min(1,y/Math.max(1,end-innerHeight))).toFixed(5));
    if(!home){
      const seen=sections.filter(el=>el.getBoundingClientRect().top<=innerHeight*.41);
      const current='#'+(seen[seen.length-1]||sections[0]).id;
      if(lastCurrent!==current) {
        for(const link of anchors){
          if(link.hash===current)link.setAttribute('aria-current','location');
          else link.removeAttribute('aria-current');
        }
        lastCurrent=current;
      }
    }
  }
  function request(){if(!pending){pending=true;requestAnimationFrame(update);}}
  for(const event of ['scroll','resize','pageshow'])addEventListener(event,request,{passive:true});
  if(window.ResizeObserver)new ResizeObserver(request).observe(body);
  update();
  if(window.IntersectionObserver){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){ad.classList.add('brillo');observer.disconnect()}
    },{threshold:.22});
    observer.observe(ad);
  }
})();
