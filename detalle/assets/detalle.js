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
    node.getAnimations().filter(a=>a.id==='dt-llegada').forEach(a=>a.cancel());
    node.animate([{opacity:.45,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],
      {id:'dt-llegada',duration,delay,easing:'cubic-bezier(.22,.63,.28,1)',fill:'backwards'});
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
    window.dataLayer?.push({event:'detalle_'+name, detalle:code, ubicacion:origin});
  }
  let originFocus;
  function openDialog(box) {
    if (box!==favorites && favorites?.open) favorites.close();
    if (!box.open) {
      originFocus = document.activeElement;
      box.showModal();
      box.scrollTop=0;
      enter(box,9,195);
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
  const validCode = /^DETALLE-\d{3,5}$/.test(code) && one('.referencia',contact).textContent===code;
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
    const origin = window.cyaDetalle?.heading;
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

  // Marcadores explícitos. Sólo se almacenan los números de los ejemplos guardados.
  const savedKey='cya_detalle_guardados_v1';
  const favorites=one('#guardados');
  const savedBox=one('.favoritas');
  const records=new Map();
  const marks=all('[data-guardar]');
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
    total.textContent=String(saved.size);
    const trigger=one('[data-ver-guardados]');
    trigger.setAttribute('aria-label',saved.size?'Guardados '+saved.size+(saved.size===1?' ejemplo':' ejemplos'):'Guardados');
    trigger.classList.toggle('activo',saved.size>0);
    for (const b of marks) {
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
    if (!favorites.open) notify(!stored ? 'Tu navegador impide guardar al salir de esta página.' :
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
  for (const b of marks) b.addEventListener('click',()=>toggleSaved(+b.dataset.guardar));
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



  if (one('[data-compartir]')) sharingDialog();
  one('[data-imprimir]')?.addEventListener('click',()=>window.print());

  // Dibujo en coordenadas del papel, antes de aplicarle su inclinación.
  // Se conservan sólo los trazos SVG para que no queden listeners por cada cambio.
  function resaltar(section, animate=false) {
    if (!window.RoughNotation) return;
    const parent = section.closest('.pieza,.sobre');
    const transform = parent.style.transform;
    parent.style.transform='none';
    try {
      for(const quote of all('blockquote',section)){
        const current = one('mark',quote);
        const shown = !quote.closest('[aria-hidden="true"]');
        one('svg.rough-annotation',quote)?.remove();
        quote.classList.remove('subrayado');
        if(!current || !current.getClientRects().length) continue;
        const stroke = window.RoughNotation.annotate(current,{
          type:'highlight',color:'#e1ef99',multiline:true,iterations:1,padding:1,
          animationDuration:520,animate:animate && shown && !reduced.matches
        });
        try {
          stroke.show();
          const svg=one('svg.rough-annotation',quote)?.cloneNode(true);
          if(svg?.childElementCount){
            svg.setAttribute('aria-hidden','true');
            svg.setAttribute('focusable','false');
            current.before(svg);
            quote.classList.add('subrayado');
          }
        } finally {stroke.remove();}
      }
    } finally {parent.style.transform=transform;}
  }

  function comparison(section) {
    const viewport=one('.ventana',section), bar=one('.versiones',section);
    const options=all('button',bar), pages=all('.version',section);
    const both=one('.juntas',section), status=one('.aviso-version',section);
    const paper=one('.hoja',section);
    let unfolding=null;
    const finish=()=>unfolding?.cancel();
    reduced.addEventListener?.('change',finish);
    window.addEventListener('beforeprint',finish);
    window.addEventListener('resize',finish,{passive:true});
    const choice=one('span',both);
    const lead=one('.caso-inicial');
    const first=document.body.dataset.numero==='1';
    const initial=first?location.hash:'';
    if(!window.EmblaCarousel)return;
    let api=null, current=initial==='#version-b'?1:0, pair=false, raf=0, lastWidth=0;
    function ink(animate) {
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(()=>resaltar(section,animate));
    }
    function update(announce) {
      bar.style.setProperty('--pos',current);
      if(lead)lead.hash=pair?'ambas-versiones':current?'version-b':'';
      options.forEach((a,i)=>a.setAttribute('aria-pressed',String(i===current)));
      pages.forEach((p,i)=>{
        if(pair||i===current)p.removeAttribute('aria-hidden');
        else p.setAttribute('aria-hidden','true');
      });
      if(announce){
        status.textContent=pair ? 'Las dos versiones se muestran una debajo de la otra.' :
          'Versión '+pages[current].dataset.version+'. '+one('blockquote',pages[current]).textContent+' '+one('p',pages[current]).textContent;
        signal('comparacion',pair?'juntas':pages[current].dataset.version);
      }
    }
    function mount(){
      api=window.EmblaCarousel(viewport,{
        align:'start',loop:false,containScroll:'trimSnaps',startIndex:current,
        duration:21,skipSnaps:false,dragThreshold:6,watchFocus:false
      });
      api.on('select',()=>{
        current=api.selectedScrollSnap();
        update(true);
        ink(true);
      });
      api.on('reInit',()=>{current=api.selectedScrollSnap();update(false);});
    }
    section.classList.add('interactivo');
    mount();
    update(false);
    options.forEach((b,i)=>{
      b.addEventListener('click',()=>api?.scrollTo(i,reduced.matches));
      b.addEventListener('keydown',e=>{
        const key={ArrowLeft:0,ArrowRight:1,Home:0,End:1}[e.key];
        if(key===undefined || e.ctrlKey || e.altKey || e.metaKey)return;
        e.preventDefault();
        options[key].focus({preventScroll:true});
        api?.scrollTo(key,reduced.matches);
      });
    });
    both.addEventListener('click',()=>{
      const from=paper.offsetHeight;
      finish();
      const before=both.getBoundingClientRect().top;
      pair=!pair;
      if(pair){api.destroy();api=null;}
      section.classList.toggle('par',pair);
      if(!pair)mount();
      both.setAttribute('aria-expanded',String(pair));
      choice.textContent=pair?'Volver a alternar':'Ver juntas';
      update(true);
      resaltar(section,true);
      const after=both.getBoundingClientRect().top;
      // Mantener el botón al alcance si la hoja deja de ser fija al desplegarse.
      if(after<72 || after>innerHeight-48 || Math.abs(after-before)>70) {
        const top=Math.min(Math.max(92,before),Math.max(92,innerHeight/3));
        window.scrollBy({top:after-top,behavior:'instant'});
      }
      const to=paper.offsetHeight;
      // Crece la hoja real. El renglón y el borde del escritorio se desplazan al mismo ritmo.
      if(!reduced.matches && paper.animate && Math.abs(from-to)>2 && Math.abs(after-before)<70) {
        const inset='inset(-24px -15px 0 -15px)';
        unfolding=paper.animate([{height:from+'px',clipPath:inset},{height:to+'px',clipPath:inset}],
          {duration:pair?385:320,easing:'cubic-bezier(.22,.67,.25,1)'});
      }
      if(pair)enter(pages[1],8,345,55);
    });
    if(initial==='#ambas-versiones'){
      api.destroy();api=null;
      pair=true;
      section.classList.add('par');
      both.setAttribute('aria-expanded','true');
      choice.textContent='Volver a alternar';
      update(false);
    }
    if('ResizeObserver' in window) {
      new ResizeObserver(([entry])=>{
        if(lastWidth===entry.contentRect.width)return;
        lastWidth=entry.contentRect.width;
        ink(false);
      }).observe(viewport);
    } else window.addEventListener('resize',()=>ink(false));
    reduced.addEventListener?.('change',()=>ink(false));
    document.fonts?.ready.then(()=>ink(true));
    if(!document.fonts)ink(false);
  }

  const clamp=(t,min=0,max=1)=>Math.max(min,Math.min(max,t));
  const wide=matchMedia('(min-width:761px)');
  let followPhoto=null;
  function normalized(s) {
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .replace(/[^a-z0-9]+/g,' ').trim();
  }
  const ignore=new Set(('siguen sigue de el la las los con por para en desde ante un una unos unas me mi mis tengo que a y al del como cuando sin te nos le lo se su sus es soy a mi ya pero hay no puedo pueden estoy esta fue pasa hacer si').split(' '));
  const synonyms = [
    'casa departamento inmueble vivienda', 'alquiler alquilo alquile alquileres locacion inquilino inquilina',
    'alimentos alimentaria alimentario manutencion','hijo hijos hija hijas chicos nene nena menores',
    'papa padre progenitor','mama madre progenitora','chocar choque chocado chocaron choque accidente siniestro',
    'automovil auto coche vehiculo', 'empleo trabajo laboral laburo','sueldo salario salarios remuneracion haberes',
    'echaron despido despidieron despedido despedida', 'renuncia renunciar renuncie', 'herencia sucesion herederos heredero herede',
    'prepaga prepagas medicina','cobro cobros cobrar cobraron cobran cobrando cobranza cobranzas', 'firma firme firmar firmado firmo',
    'dinero plata', 'cuota cuotas', 'reclamo reclamar reclame', 'entrega entregue devolver devolvi', 'muerte fallecio murio fallecimiento'
  ];
  const dictionary=new Map();
  for(const group of synonyms){
    const words=group.split(' ');
    for(const word of words)dictionary.set(word,words);
  }
  function tokens(s) {
    const parts=normalized(s);
    if(!parts) return [];
    const numbered=parts.match(/^(?:detalle )?(\d{1,5})$/);
    if(numbered) return [['#'+Number(numbered[1])]];
    const clean=parts.split(' ').filter(w=>!ignore.has(w));
    return (clean.length ? clean : [parts]).map(word=> {
      return dictionary.get(word) || [word];
    });
  }
  const fold=(words,w)=>words.some(s=>w===s || (w.length>=4 && s.startsWith(w)) ||
    (w.length>5 && w.endsWith('s') && s===w.slice(0,-1)));

  function library(root) {
    const input=one('#buscar'), clear=one('[data-limpiar]'), count=one('#cantidad');
    const filters=all('.temas [data-tema]',root), expand=one('#mostrar'), reset=one('[data-todos]');
    const noResult=one('.sin-resultados'), show=one('.foto-activa'), frame=one('.pliego',show);
    const visor=one('.visor',show), caption=one('.pie-foto span',show), serial=one('.pie-foto i',show);
    const title=one('.adelanto',show), key=one('.pista',show), list=one('#listado');
    const pageSize=10;
    const entries=all('.entrada',root).map(el=>({
      el,number:el.dataset.id,topic:el.dataset.grupo,link:one('a',el),photo:one('img',el),
      subject:normalized(el.dataset.asunto).split(' '),
      main:normalized(el.dataset.asunto+' '+one('.nombre',el).textContent).split(' '),
      words:normalized(el.dataset.claves+' '+one('.nombre',el).textContent).split(' ').concat('#'+el.dataset.id)
    }));
    let topic='todos', size=pageSize, visible=[], active=null, memo=0, pinned=null;
    function pick(item){
      pinned=window.scrollY;
      preview(item);
    }
    const hashOf=t=>t==='todos'?'#casos':'#tema-'+t;
    const selectedHash=()=>filters.find(b=>hashOf(b.dataset.tema)===location.hash)?.dataset.tema;
    function remember(change){
      // El texto libre sólo se usa en memoria al filtrar. No viaja en la URL ni en analítica.
      try {
        history.replaceState({...history.state,detalle:{size,topic}},'',change ? hashOf(topic):location.href);
      }catch(_){}
    }
    // Sólo aparece el último fotograma solicitado, incluso en un desplazamiento rápido.
    async function preview(entry, animate=true){
      if(!entry || !wide.matches || active===entry)return;
      active?.el.classList.remove('en-foco');
      entry.el.classList.add('en-foco');
      active=entry;
      const id=++memo;
      const image=entry.photo.cloneNode(false);
      image.loading='eager';
      if(image.decode) {
        try {await image.decode();} catch(_) {if(!image.naturalWidth)return;}
      }
      if(memo!==id || active!==entry)return;
      const last=visor.lastElementChild;
      title.href=entry.link.href;
      title.textContent=one('.nombre',entry.el).textContent;
      title.dataset.navegar=entry.number;
      key.textContent=entry.el.dataset.pista;
      caption.textContent=entry.el.dataset.asunto;
      serial.textContent=entry.number.padStart(3,'0');
      frame.style.setProperty('--angulo',([-4.3,2.8,-2,3.7,-3,1.9][visible.indexOf(entry)%6]||-3)+'deg');
      if(last?.src===image.src)return;
      if(!animate || reduced.matches || !image.animate){
        visor.replaceChildren(image);return;
      }
      visor.replaceChildren(last,image);
      last.setAttribute('aria-hidden','true');
      const reveal=image.animate([{opacity:.03,transform:'scale(1.09)'},{opacity:1, transform:'scale(1)'}],
        {duration:390,easing:'cubic-bezier(.23,.7,.23,1)'});
      reveal.finished.then(()=>last.remove(),()=>last.remove());
      enter(key,8,290);enter(title,7,310,24);
    }
    followPhoto=()=>{
      if(!wide.matches||!visible.length || show.contains(document.activeElement))return;
      // No sustituir una elección del lector con un evento de scroll que aún estaba en la cola.
      if(pinned!==null && Math.abs(pinned-window.scrollY)<1)return;
      pinned=null;
      const pos=list.getBoundingClientRect();
      if(pos.top>=innerHeight || pos.bottom<30)return;
      const pin=innerHeight*.42;
      let nearest=null,dist=Infinity;
      for(const entry of visible){
        const box=entry.el.getBoundingClientRect();
        const diff=Math.abs(box.top+box.height*.5-pin);
        if(diff<dist){dist=diff;nearest=entry;}
        else if(box.top>pin)break;
      }
      preview(nearest);
    };
    const watch='IntersectionObserver'in window?new IntersectionObserver((items,observer)=>{
      for(const {isIntersecting,target} of items)if(isIntersecting){
        observer.unobserve(target);
        if(!wide.matches && !reduced.matches && target.animate){
          const pic=one('.retrato',target);
          if(pic?.offsetWidth)pic.animate([{opacity:.55,transform:'translateY(14px) rotate(0deg)'},{}],
            {duration:480,easing:'cubic-bezier(.21,.78,.28,1)'});
        }
      }
    },{threshold:.08}):null;
    for(const item of entries){
      item.el.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')pick(item);},{passive:true});
      item.el.addEventListener('focusin',()=>pick(item));
      watch?.observe(item.el);
    }
    function draw({grow=false,animate=false}={}){
      const tests=tokens(input.value);
      const results=entries.filter(item=>(topic==='todos'||item.topic===topic)&&
        tests.every(candidates=>candidates.some(w=>fold(item.words,w))));
      // Primero el asunto o el título que nombra el problema. Los términos incidentales van después.
      if(tests.length) {
        const query=normalized(input.value).split(' ').filter(w=>!ignore.has(w));
        const rank=entry=>tests.reduce((v,group,i)=>v+(entry.subject.includes(query[i])?12:entry.main.includes(query[i])?8:group.some(w=>fold(entry.main,w))?4:entry.words.includes(query[i])?2:0),0);
        const weight=new Map(results.map(item=>[item,rank(item)]));
        results.sort((a,b)=>weight.get(b)-weight.get(a));
      }
      clear.hidden=!input.value;
      const prior=visible;
      visible=results.slice(0,size);
      const present=new Set(visible);
      const order=visible.concat(entries.filter(item=>!present.has(item)));
      if(order.some((row,i)=>list.children[i]!==row.el))list.replaceChildren(...order.map(row=>row.el));
      for(const item of entries)item.el.hidden=!present.has(item);
      for(const b of filters)b.setAttribute('aria-pressed',String(b.dataset.tema===topic));
      count.textContent=results.length===1?'1 situación':results.length+' situaciones';
      noResult.hidden=!!results.length;
      show.hidden=!results.length;
      one('.explorar').classList.toggle('vacio',!results.length);
      expand.hidden=results.length<=size;
      if(!expand.hidden)one('span',expand).textContent='Mostrar '+Math.min(pageSize,results.length-size)+' más';
      one('.seguir').hidden=!results.length;
      if(!grow){pinned=null;preview(visible[0],animate);}
      if(animate){
        if(grow)visible.slice(prior.length).forEach(({el},idx)=>enter(el,9,280,Math.min(4,idx)*33));
        else enter(list,7,260);
      }
      if(grow && visible.length>prior.length)visible[prior.length].link.focus({preventScroll:true});
    }
    function choose(t,{clearQuery=false,move=false}={}){
      topic=t;size=pageSize;
      if(clearQuery)input.value='';
      draw({animate:true});remember(true);
      if(move){one('#titulo-archivo').focus({preventScroll:true});root.scrollIntoView();}
    }
    for(const b of filters)b.addEventListener('click',()=>choose(b.dataset.tema));
    expand.addEventListener('click',()=>{size+=pageSize;draw({grow:true,animate:true});remember(false);});
    reset.addEventListener('click',()=>choose('todos',{clearQuery:true,move:true}));
    one('#vacias a').addEventListener('click',e=>{
      e.preventDefault();favorites.close();choose('todos',{clearQuery:true,move:true});
    });
    one('.buscar').addEventListener('submit',e=>{e.preventDefault();draw();});
    input.addEventListener('input',()=>{size=pageSize;draw();});
    clear.addEventListener('click',()=>{input.value='';size=pageSize;draw({animate:true});input.focus({preventScroll:true});});
    function anchor(){
      if(location.hash==='#buscar'){
        input.focus({preventScroll:true});
        root.scrollIntoView();
      } else if(selectedHash()){
        topic=selectedHash();
        size=pageSize;input.value='';
        draw();root.scrollIntoView();
      }
    }
    window.addEventListener('hashchange',anchor);
    for (const link of all('a[href$="#casos"],a[href$="#buscar"]',document)){
      if(link.closest('#vacias'))continue;
      link.addEventListener('click',e=>{
        if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;
        if(location.hash===link.hash){e.preventDefault();anchor();}
      });
    }
    const prev=history.state?.detalle;
    if(prev&&filters.some(b=>b.dataset.tema===prev.topic)){
      topic=prev.topic;size=clamp(prev.size,pageSize,entries.length);
    } else if(selectedHash())topic=selectedHash();
    draw();
    if(!prev&&(selectedHash()||location.hash==='#buscar'))requestAnimationFrame(anchor);
    wide.addEventListener?.('change',()=>{if(wide.matches){preview(visible[0],false);followPhoto();}});
  }


  function motion(){
    const head=one('.cabeza'), meter=one('.progreso'), hero=one('.escritorio,.lamina');
    const paper=one('.pieza'), body=one('.doble'), ad=one('.consulta'), article=one('article');
    let wait=false, x=0,y=0, px=0,py=0;
    function update(){
      wait=false;
      const offset=window.scrollY, rate=clamp(offset/Math.max(1,hero.offsetHeight));
      const top=body?.getBoundingClientRect().top;
      const end=article ? article.offsetTop+article.offsetHeight : document.documentElement.scrollHeight;
      const ratio=clamp(offset/Math.max(1,end-innerHeight));
      head.classList.toggle('firme',offset>24);
      meter.style.transform='scaleX('+ratio.toFixed(4)+')';
      if(paper){
        const tall=paper.offsetHeight+155>innerHeight;
        paper.classList.toggle('suelta',tall);
        const reader=clamp((innerHeight*.49-top)/Math.max(body.offsetHeight*.7,1));
        paper.style.setProperty('--lectura',reduced.matches?0:reader.toFixed(3));
      }
      if(offset<=hero.offsetHeight+innerHeight || reduced.matches)hero.style.setProperty('--avance',reduced.matches?0:rate.toFixed(3));
      followPhoto?.();
      if(!article&&wide.matches&&!reduced.matches){
        px+=(x-px)*.16; py+=(y-py)*.16;
        hero.style.setProperty('--mx',px.toFixed(3));
        hero.style.setProperty('--my',py.toFixed(3));
        if(Math.abs(px-x)+Math.abs(py-y)>.009)request();
      }
    }
    function request(){if(!wait){wait=true;requestAnimationFrame(update);}}
    if(!article) {
      hero.addEventListener('pointermove',e=>{
        if(e.pointerType!=='mouse'||reduced.matches||!wide.matches)return;
        x=clamp((e.clientX/innerWidth-.5)*2,-1,1);
        y=clamp(((e.clientY+scrollY)/hero.offsetHeight-.5)*2,-1,1);
        request();
      },{passive:true});
      hero.addEventListener('pointerleave',()=>{x=y=0;request();},{passive:true});
    }
    window.addEventListener('scroll',request,{passive:true});
    window.addEventListener('resize',request,{passive:true});
    window.addEventListener('pageshow',request);
    if('ResizeObserver'in window){
      const watch=new ResizeObserver(request);
      watch.observe(document.body);
      if(paper)watch.observe(paper);
    }
    if('IntersectionObserver'in window){
      new IntersectionObserver(([{isIntersecting}])=>{
        ad.classList.toggle('brillo',isIntersecting);
      },{threshold:.08}).observe(ad);
    }else ad.classList.add('brillo');
    reduced.addEventListener?.('change',()=>{
      if(reduced.matches){x=y=px=py=0;hero.style.setProperty('--mx','0');hero.style.setProperty('--my','0');}
      request();
    });
    request();
  }
  document.documentElement.classList.add('ready');
  comparison(one('.comparador'));
  if(one('.archivo'))library(one('.archivo'));
  motion();
  const refs=one('.bases');
  let opened=false;
  window.addEventListener('beforeprint',()=>{
    if(refs){opened=refs.open;refs.open=true;}
  });
  window.addEventListener('afterprint',()=>{if(refs)refs.open=opened;});
})();
