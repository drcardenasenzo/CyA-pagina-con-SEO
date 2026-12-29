(() => {
  'use strict';
  const one = (selector, root=document) => root.querySelector(selector);
  const all = (selector, root=document) => Array.from(root.querySelectorAll(selector));
  const code = one('meta[name="cya-ref"]').content;
  const menu = one('.temario');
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
    node.getAnimations().filter(a=>a.id==='qs-llegada').forEach(a=>a.cancel());
    node.animate([{opacity:.45,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],
      {id:'qs-llegada',duration,delay,easing:'cubic-bezier(.22,.63,.28,1)',fill:'backwards'});
  }
  let noticeTimer;
  function notify(message) {
    const node = one('.aviso');
    clearTimeout(noticeTimer);
    node.textContent = message;
    noticeTimer = setTimeout(() => { node.textContent = ''; }, 2850);
  }
  // No se adjuntan textos de búsqueda, documentación, zona ni respuestas del lector.
  function signal(name, origin) {
    window.dataLayer?.push({event:'que_sigue_'+name, guia:code, ubicacion:origin});
  }
  let originFocus;
  function openDialog(box) {
    menu.open = false;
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
  const validCode = /^SIGUE-\d{3,5}$/.test(code) && one('.referencia',contact).textContent===code;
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
    const origin = window.cyaSigue?.heading;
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
        target.closest('dialog, .cabeza, .atajos') || !target.matches('a, button, input, select, summary')) return;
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

  // Marcadores explícitos. Sólo se almacenan los números de las guías guardadas.
  const savedKey='cya_sigue_guardadas_v1';
  const favorites=one('#guardadas');
  const savedBox=one('.favoritas');
  const records=new Map();
  const marks=all('[data-guardar]');
  // Los marcadores se resuelven solo contra los enlaces públicos de las guías.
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
    trigger.setAttribute('aria-label','Guardadas. '+saved.size+' guías');
    trigger.classList.toggle('activo',saved.size>0);
    for (const b of marks) {
      const active=saved.has(+b.dataset.guardar);
      b.setAttribute('aria-pressed',String(active));
      b.setAttribute('aria-label',(active?'Guardada. Quitar guía. ':'Guardar guía. ')+b.dataset.nombre);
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
      saved.has(id)?'Guía guardada en este navegador':'Guía quitada de guardadas');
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

  function sharingDialog(){
    const share=one('#compartir');
    const field=one('#enlace-guia');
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


  // Solo existe en el documento abierto. Las alternativas no se envían al estudio.
  function initChoice(selector) {
    const buttons=all('[data-elegir]',selector);
    const article=one('.lectura');
    const root=article||selector.closest('.via');
    const branches=all('[data-opcion]',root);
    function select(index, userAction=false) {
      const changed = one('[aria-pressed=true]',selector)?.dataset.elegir!==index;
      for (const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.elegir===index));
      for (const el of branches)el.hidden=el.dataset.opcion!==index;
      if(!article){
        // La foto y el título respetan la opción elegida igual que el enlace de la respuesta.
        for(const link of all('.gran-foto a,.titular a',root)) link.hash=index==='1'?'':'eleccion-'+index;
      }
      if(userAction && changed) {
        for(const el of branches) if(!el.hidden) enter(el);
      }
      if(userAction && matchMedia('(max-width:780px)').matches) {
        // Dejar a la vista tanto lo marcado como su respuesta, también si se toca la primera opción.
        const top=one('.cabeza').offsetHeight+21;
        const bottom=innerHeight-one('.atajos').offsetHeight-16;
        const answer=one('.respuestas',selector).getBoundingClientRect();
        const start=selector.getBoundingClientRect().top;
        const delta=Math.min(start-top,answer.bottom-bottom+22);
        if(delta>8)scrollBy({top:delta,behavior:reduced.matches?'instant':'smooth'});
      }
    }
    for(const [position,b] of buttons.entries()) {
      b.addEventListener('click',()=>select(b.dataset.elegir,true));
      b.addEventListener('keydown',event=>{
        const n=buttons.length;
        const index={ArrowLeft:(position+n-1)%n,ArrowRight:(position+1)%n,Home:0,End:n-1}[event.key];
        if(index===undefined)return;
        event.preventDefault();
        buttons[index].focus();
        buttons[index].click();
      });
    }
    const initial=()=>select(article&&/^#eleccion-[123]$/.test(location.hash)?location.hash.at(-1):'1');
    initial();
    if(article){
      sharingDialog();
      // Los enlaces a documentos o al ejemplo no cambian la alternativa que está marcada.
      window.addEventListener('hashchange',()=>{
        if(/^#eleccion-[123]$/.test(location.hash))initial();
      });
      one('[data-imprimir]').addEventListener('click',()=>window.print());
    }
  }

  // Las estaciones cambian el adelanto, sin borrar lo que se haya elegido en las otras guías.
  function initRoutes(){
    const rail=one('.vias'), stage=one('.via-activa');
    const tabs=all('[role=tab]',rail), pages=all('.via',stage);
    let current=0;
    const travel = (index,keyboard=false,animate=true) => {
      if (!tabs[index]) return;
      const old=current;
      current=index;
      if(old!==index){
        // Solo se conserva la posición de la portada en esta entrada del historial.
        try{history.replaceState({...history.state,sigueVista:index},'');}catch(_){}
      }
      const focusInside=pages[old].contains(document.activeElement);
      tabs.forEach((tab,i)=>{
        tab.setAttribute('aria-selected',String(i===index));
        tab.tabIndex=i===index?0:-1;
        pages[i].hidden=i!==index;
      });
      const tab=tabs[index];
      if(keyboard||focusInside)tab.focus({preventScroll:true});
      const rect=tab.getBoundingClientRect();
      rail.scrollTo({left:rail.scrollLeft+rect.left+rect.width/2-rail.getBoundingClientRect().left-rail.clientWidth/2,
                     behavior:!animate||reduced.matches?'instant':'smooth'});
      if(old!==index && animate && !reduced.matches && pages[index].animate) {
        const dir=Math.sign(index-old);
        pages[index].animate([{opacity:.5,transform:'translateX('+dir*22+'px)'},{opacity:1,transform:'none'}],
          {id:'qs-llegada',duration:310,easing:'cubic-bezier(.16,.68,.24,1)'});
      }
    };
    tabs.forEach((tab,i)=>{
      tab.addEventListener('click',()=>travel(i));
      tab.addEventListener('keydown',e=>{
        const n=tabs.length;
        const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
        if(next===undefined)return;
        e.preventDefault();travel(next,true);
      });
    });
    // Se deja el desplazamiento vertical y el zoom al navegador. Los bordes conservan el gesto de volver.
    let drag=null;
    const end=(e,cancel)=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x;
      const shift=drag.active;
      drag=null;
      const from=stage.style.transform;
      stage.style.removeProperty('transform');
      if(!shift)return;
      const next=current-Math.sign(dx);
      if(!cancel && tabs[next] && Math.abs(dx)>Math.min(90,stage.offsetWidth*.16)) travel(next);
      else if(from && !reduced.matches && stage.animate)stage.animate([{transform:from},{transform:'none'}],
        {id:'qs-llegada',duration:215,easing:'cubic-bezier(.15,.65,.3,1)'});
    };
    stage.addEventListener('pointerdown',e=>{
      if(!e.isPrimary){if(drag)end({pointerId:drag.id},true);return;}
      if(e.pointerType!=='touch'||e.clientX<26||e.clientX>innerWidth-26)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
    });
    stage.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.active){
        if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
        if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.4)return;
        drag.active=true;
        // Transferir la captura al contenedor impide que al soltar se abra el enlace inicial.
        stage.setPointerCapture(e.pointerId);
      }
      if(!reduced.matches)stage.style.transform='translate3d('+Math.max(-48,Math.min(dx*.32,48))+'px,0,0)';
    });
    for(const event of ['pointercancel','pointerup','lostpointercapture'])stage.addEventListener(event,e=>{
      if(event!=='lostpointercapture'||e.target===stage)end(e,event!=='pointerup');
    });
    if(Number.isInteger(history.state?.sigueVista))travel(history.state.sigueVista,false,false);
    if(window.ResizeObserver)new ResizeObserver(()=>travel(current,false,false)).observe(rail);
  }

  function shortcuts(){
    const nav=one('.atajos'), items=all('a',nav);
    const chapters=items.map(a=>one(a.hash));
    const top=one('.cabeza'), field=one('#frase');
    if(!field)items.forEach((link,i)=>link.addEventListener('click',event=>{
      if(event.altKey||event.ctrlKey||event.shiftKey||event.metaKey)return;
      event.preventDefault();
      const section=chapters[i];
      if(event.detail===0){
        section.tabIndex=-1;
        section.focus({preventScroll:true});
      }
      section.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
    }));
    let pending=false, selected=-1;
    function update(){
      pending=false;
      top.classList.toggle('deslizada',scrollY>18);
      if(!nav.offsetHeight)return;
      const cut=Math.max(top.offsetHeight+35,innerHeight*.34);
      let n=field?(one('.buscar').contains(document.activeElement)?1:chapters[2].getBoundingClientRect().top<cut?2:0):
        chapters.reduce((best,el,i)=>el.getBoundingClientRect().top<=cut?i:best,0);
      if(n===selected)return;
      selected=n;
      items.forEach((link,i)=>i===n?link.setAttribute('aria-current','location'):link.removeAttribute('aria-current'));
    }
    const request=()=>{if(!pending){pending=true;requestAnimationFrame(update);}};
    for (const event of ['scroll','resize','pageshow','focusin','focusout'])addEventListener(event,request,{passive:true});
    if(window.ResizeObserver)new ResizeObserver(request).observe(one('main'));
    update();
  }

  function initIndex(){
    initRoutes();
    const container=one('.buscar');
    const form=one('#buscar');
    const input=one('#frase');
    const compact=matchMedia('(max-width:780px)');
    const placeSearch=()=>{
      const active=container.contains(document.activeElement);
      one(compact.matches?'.busqueda-movil':'.umbral').append(container);
      if(active)input.focus({preventScroll:true});
    };
    placeSearch();
    compact.addEventListener?.('change',placeSearch);
    const clear=one('#limpiar-frase');
    const theme=one('#tema');
    const topics=new Map(all('option',theme).map(el=>[el.value,el.textContent]));
    const hints=one('#sugerencias');
    const hintStatus=one('#n-sugerencias');
    const list=one('#listado');
    const directory=one('#guias');
    const heading=one('#titulo-lista');
    const cards=all('[data-fila]',list);
    const showMore=one('#mostrar');
    const step=12;
    const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
    const ignore=new Set(('a ahi al ante ahora antes asi algo como con cual cuanto cuando de del dentro desde despues dio dijeron donde e el ella ese es esta estaba estan estas este esto falta fue fueron hacer hay hice hecho la las le lo los me mi mis muy o para pero por que quien se si sigue sin sobre soy su sus tal te tengo terminar termino tras tu un una unos ya y yo nos no en se ha mas dieron hacer tengo todavia solo quiero mismo ahora').split(' '));
    const synonyms=[
      'alimentos alimentaria alimentarias alimentario alimenticia manutencion',
      'deuda deudas adeudan debo adeudo atraso atrasos impago', 'sueldo sueldos salario salarial salarios haberes',
      'familia familiar','pago pagos pague pagado pagaron abono pagar abonaron cobre cobrar',
      'banco bancaria bancario bancos', 'papá padre', 'mama madre', 'hijo hija hijos nene nena menor',
      'tarea trabajo trabajos laboral empleador empresa empleo', 'vivienda casa departamento casa depto inmueble',
      'alquilo alquiler inquilino alquileres locacion', 'propietario dueno locador',
      'fianza garantia garante fiador', 'mojado humedad gotera perdida filtracion filtraciones',
      'arreglo arreglaron arreglada arreglado repararon reparada reparacion',
      'demora demoro tardanza retraso tarde demorada demorado retrasada retrasado',
      'chico chica pequeno pequena achico calza talle medida',
      'levantada levantado levantar levantaron levantamiento levanto desembargo',
      'sucesion sucesiones herencia herede heredada heredados heredero herederos',
      'compra compras compre consumo pedido producto','venta vender vendimos comprador',
      'devolver devolvi devolucion reintegro devolvieron reembolso plata','importe dinero monto plata',
      'coche vehiculo auto automotor', 'accidente transito choque chocaron choco chocado',
      'seguro aseguradora seguros inspector', 'bicicleta bici', 'valija valijas equipaje maleta',
      'seclo conciliacion', 'salud prepaga cobertura', 'remedio medicamento medicacion farmacia',
      'discapacidad cud', 'colectivo sube bondi', 'colegio escuela escolar',
      'juez tribunal judicial judiciales juzgado', 'descuento descontaron descuentan retencion retenido',
      'respuesta contesto respondieron respondio contestaron', 'embargo embargaron embargos embargada retuvieron',
      'acta acuerdo convenio', 'tarjeta resumen credito','autorizacion autorizaron autorizada permiso',
      'lavarropas electrodomestico service', 'edictos edicto','recibo recibos', 'vuelo viaje pasaje',
      'cambió cambiaron cambio cambiamos cambiar reprogramado reprogramaron modificación modificaron',
      'débito débitos debitaron debitado debitando',
      'mensaje whatsapp', 'superintendencia sssalud', 'indicacion receta orden', 'estafa fraude robo',
      'telegrama carta documento', 'propiedad registro rpi', 'horas hora horario horarios jornada',
      'operacion operaciones', 'cancelacion cancele cancelado cancelada precancelacion',
      'licencia maternidad lactancia', 'cuotas cuota', 'caducidad vencimiento vence plazo'
    ].map(row=>clean(row).split(' '));
    const relatives=new Map(synonyms.flatMap(group=>group.map(s=>[s,group])));
    const words=s=>clean(s).split(' ').filter(Boolean);
    const rows=cards.map((node,i)=>{
      const title=one('h3',node).textContent;
      const haystack=words(title+' '+node.dataset.terminos);
      const area=new Set(words(one('.rubro',node).textContent));
      return {node,i,title,area,head:clean(title),token:new Set(words(title)),set:new Set(haystack),topic:node.dataset.grupo};
    });
    function find(raw,topic){
      const base=rows.filter(r=>topic==='todas'||r.topic===topic);
      const q=clean(raw);
      if(!raw.trim())return base;
      const ident=q.match(/^(?:sigue |guia )?0*(\d{1,2})$/);
      if(ident)return base.filter(r=>+r.node.dataset.fila===+ident[1]);
      const parts=[...new Set(words(q).filter(s=>!ignore.has(s)))];
      if(!parts.length)return [];
      const hits=[];
      for(const row of base){
        let count=0, score=row.head.includes(q)?18:0;
        for(const word of parts){
          const value=row.token.has(word)?10:row.set.has(word)?7:
            word.length>=3&&[...row.set].some(s=>s.startsWith(word))?4:
            relatives.get(word)?.some(s=>row.set.has(s))?3:
            row.area.has(word)?1:0;
          if(value){count++;score+=value;}
        }
        if(count===parts.length||(parts.length>=3&&count>=Math.ceil(.64*parts.length)))
          hits.push({...row,score:score+count*12});
      }
      return hits.sort((a,b)=>b.score-a.score||a.i-b.i);
    }
    const label=n=>n===1?'1 guía':n+' guías';
    function hideHints(){
      hints.hidden=true;
      hintStatus.textContent='';
    }
    function suggest(){
      clear.hidden=!input.value;
      if(input.value.trim().length<2){hideHints();return;}
      const hits=find(input.value,theme.value);
      hints.replaceChildren();
      for(const row of hits.slice(0,3)){
        const link=newEl('a',row.title);
        link.href=one('a',row.node).href;
        hints.append(link);
      }
      hintStatus.textContent=label(hits.length);
      if(hits.length){
        const allButton=newEl('button','Ver '+label(hits.length));
        allButton.type='button';
        allButton.addEventListener('click',()=>set(input.value,theme.value));
        hints.append(allButton);
      }else{
        hints.append(newEl('p','No encontramos esa frase. Probá con menos palabras o cambiá el tema.'));
      }
      hints.hidden=false;
    }
    const byId=new Map(rows.map(row=>[row.node.dataset.fila,row]));
    let selection=rows,limit=step,filtered=false;
    // Volver desde una guía conserva el listado de esa pestaña. La consulta se descarta.
    function rememberList(hash){
      const snapshot={topic:theme.value,limit,ids:filtered?selection.map(row=>row.node.dataset.fila):null};
      try{
        if(hash&&location.hash!==hash)history.pushState({sigueVista:history.state?.sigueVista,cyaGuias:snapshot},'',hash);
        else history.replaceState({...history.state,cyaGuias:snapshot},'');
      }catch(_){if(hash&&location.hash!==hash)location.hash=hash;}
    }
    function render(more=false) {
      const before=limit;
      if(more)limit+=step;
      for (const [i,row]of selection.entries()) row.node.hidden=i>=limit;
      one('.cuenta').textContent=label(selection.length);
      one('.vacio').hidden=selection.length!==0;
      showMore.hidden=selection.length<=limit;
      one('span',showMore).textContent='Mostrar más guías ('+Math.min(selection.length,limit)+' de '+selection.length+')';
      if(more && selection[before]){
        one('a',selection[before].node).focus({preventScroll:true});
        selection.slice(before,before+3).forEach((r,i)=>enter(r.node,9,240,i*35));
      }
    }
    function set(text='',topic='todas',jump=true,previous=null){
      if(!topics.has(topic))topic='todas';
      menu.open=false;
      if(favorites.open)favorites.close();
      hideHints();
      text=text.trim();
      input.value=text;
      clear.hidden=!text;
      theme.value=topic;
      for (const link of all('[data-tema]')) {
        if (link.dataset.tema===topic) link.setAttribute('aria-current','true');
        else link.removeAttribute('aria-current');
      }
      const saved=previous?.topic===topic?previous:null;
      const restore=Array.isArray(saved?.ids)&&saved.ids.every(id=>byId.has(id));
      selection=restore?saved.ids.map(id=>byId.get(id)):find(text,topic);
      filtered=restore||!!text;
      limit=Number.isInteger(saved?.limit)?Math.max(step,Math.min(saved.limit,rows.length)):step;
      const active=filtered||topic!=='todas';
      one('.filtro').hidden=!active;
      const description=restore?'Búsqueda anterior':text?'«'+text+'»':'';
      one('#terminos').textContent=[description,topic==='todas'?'':topics.get(topic)].filter(Boolean).join('  ·  ');
      heading.textContent=active?'Resultados':'Todas las guías';
      directory.classList.toggle('filtrado',active);
      const hits=new Set(selection.map(r=>r.node));
      for(const card of cards){
        card.hidden=true;
        card.toggleAttribute('data-fuera',!hits.has(card));
      }
      list.append(...selection.map(r=>r.node));
      render();
      if(!jump)return;
      // El hash identifica el tema, nunca contiene la búsqueda.
      rememberList(topic==='todas'?'#guias':'#tema-'+topic);
      selection.slice(0,3).forEach((r,i)=>enter(r.node,5,225,i*35));
      directory.focus({preventScroll:true});
      directory.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
    }
    input.addEventListener('input',suggest);
    input.addEventListener('focus',suggest);
    clear.addEventListener('click',()=>{
      input.value='';hideHints();clear.hidden=true;input.focus();
      set('',theme.value,false);rememberList();
    });
    form.addEventListener('submit',e=>{e.preventDefault();set(input.value,theme.value);});
    theme.addEventListener('change',()=>set(input.value,theme.value));
    showMore.addEventListener('click',()=>{render(true);rememberList();});
    one('#restaurar').addEventListener('click',()=>set());
    all('[data-tema]').forEach(el=>el.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();set('',el.dataset.tema);
    }));
    document.addEventListener('pointerdown',e=>{if(!container.contains(e.target))hideHints();});
    // En WebKit, al pulsar un enlace se enfoca primero el contenedor con tabindex=-1.
    // Dejar la sugerencia en su sitio hasta que se complete el clic o el toque.
    document.addEventListener('focusin',e=>{
      if(e.target!==directory&&!container.contains(e.target))hideHints();
    });
    container.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!hints.hidden){e.preventDefault();input.focus();hideHints();return;}
      if(hints.hidden||!['ArrowDown','ArrowUp'].includes(e.key))return;
      const items=[input,...all('a,button',hints)];
      const pos=items.indexOf(e.target);
      if(pos<0)return;
      e.preventDefault();
      items[(pos+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
    });
    function openSearch(){
      menu.open=false;
      input.focus({preventScroll:true});
      (compact.matches?directory:container).scrollIntoView({behavior:'instant',block:compact.matches?'start':'center'});
    }
    for(const button of all('.atajos [href="#buscar"], .portada .lupa')){
      button.addEventListener('click',e=>{e.preventDefault();openSearch();});
    }
    if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
      one('.portada .lupa').hidden=entry.isIntersecting||entry.boundingClientRect.top>=0;
    },{rootMargin:'-80px 0px 0px 0px'}).observe(form);
    const fromHash=start=>{
      if(location.hash==='#buscar'){
        if(start) set('','todas',false);
        requestAnimationFrame(openSearch);
        return;
      }
      if(location.hash && !/^#(guias|tema-[a-z]+)$/.test(location.hash))return;
      const m=location.hash.match(/^#tema-([a-z]+)$/);
      const move=!!m||location.hash==='#guias';
      const back=start&&performance.getEntriesByType?.('navigation')?.[0]?.type==='back_forward';
      set('',m?m[1]:'todas',false,history.state?.cyaGuias);
      if(move&&!back)requestAnimationFrame(()=>{
        directory.scrollIntoView({behavior:'instant',block:'start'});
        if(!start)directory.focus({preventScroll:true});
      });
    };
    window.addEventListener('hashchange',()=>fromHash(false));
    fromHash(true);
  }
  function initMotion(){
    const fine=matchMedia('(hover:hover) and (pointer:fine)');
    const banner=one('.consulta');
    let lastGlint=-Infinity;
    function glint(){
      if(reduced.matches || document.hidden || performance.now()-lastGlint<2400)return;
      lastGlint=performance.now();
      banner.classList.add('reflejo');
    }
    banner.addEventListener('animationend',event=>{
      if(event.animationName==='qs-reflejo')banner.classList.remove('reflejo');
    });
    banner.addEventListener('pointerenter',ev=>{ if(fine.matches && ev.pointerType!=='touch')glint(); });
    banner.addEventListener('focusin',ev=>{ if(ev.target.matches(':focus-visible'))glint(); });
    if(window.IntersectionObserver){
      const flash=new IntersectionObserver(([entry])=>{
        if(entry.isIntersecting && entry.intersectionRatio>=.30) glint();
      },{threshold:.30});
      flash.observe(banner);
      // El contenido existe y es visible desde el primer render, incluso si el navegador no ejecuta JS.
      const watch=new IntersectionObserver((entries,observer)=>{
        for(const entry of entries){
          if(!entry.isIntersecting)continue;
          observer.unobserve(entry.target);
          if(entry.boundingClientRect.top>innerHeight*.56)enter(entry.target,9,320);
        }
      },{threshold:0});
      for(const el of all('.ficha,.texto,.referencias,.siguientes,.destacada'))watch.observe(el);
    }
    const bar=one('.trayecto'), article=one('.lectura');
    if(bar){
      let raf=0;
      const measure=()=>{
        raf=0;
        const end=article.getBoundingClientRect().bottom+scrollY-innerHeight;
        bar.style.transform='scaleX('+Math.min(1,Math.max(0,scrollY/Math.max(1,end)))+')';
      };
      const update=()=>{if(!raf)raf=requestAnimationFrame(measure);};
      addEventListener('scroll',update,{passive:true});
      addEventListener('resize',update,{passive:true});
      addEventListener('pageshow',update);
      if(window.ResizeObserver)new ResizeObserver(update).observe(article);
      update();
    }
    reduced.addEventListener?.('change',()=>{
      if(!reduced.matches)return;
      banner.classList.remove('reflejo');
      document.getAnimations?.().filter(a=>a.id==='qs-llegada').forEach(a=>a.cancel());
    });
  }
  all('[data-selector]').forEach(initChoice);
  if(one('#listado'))initIndex();
  document.documentElement.classList.add('ready');
  shortcuts();
  initMotion();
})();
