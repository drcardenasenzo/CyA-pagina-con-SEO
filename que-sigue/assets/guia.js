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
  function initChoice() {
    const selector=one('[data-selector]');
    const buttons=all('[data-elegir]',selector);
    const branches=all('[data-opcion]');
    const article=one('.lectura');
    const checks=all('.papeles input');
    const renderProgress=()=>{
      if(!article)return;
      const visible=checks.filter(el=>!el.closest('[hidden]'));
      const done=visible.filter(el=>el.checked).length;
      one('#avance').textContent=done+' de '+visible.length;
      one('.progress span').style.width=(100*done/visible.length)+'%';
    };
    function select(index, userAction=false) {
      const changed = one('[aria-pressed=true]',selector)?.dataset.elegir!==index;
      for (const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.elegir===index));
      for (const el of branches)el.hidden=el.dataset.opcion!==index;
      if(!article){
        // La foto y el título respetan la opción elegida igual que el enlace de la respuesta.
        for(const link of all('.gran-foto a,#destacada-titulo a')) link.hash=index==='1'?'':'eleccion-'+index;
      }
      renderProgress();
      if(userAction && changed) {
        for(const el of branches) if(!el.hidden) enter(el);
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
      window.addEventListener('hashchange',initial);
      checks.forEach(el=>el.addEventListener('change',renderProgress));
      window.addEventListener('pageshow',renderProgress);
      one('[data-imprimir]').addEventListener('click',()=>window.print());
    }
  }

  function initIndex(){
    const container=one('.buscar');
    const form=one('#buscar');
    const input=one('#frase');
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
        if(hash&&location.hash!==hash)history.pushState({cyaGuias:snapshot},'',hash);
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
      one('#destacada').hidden=active;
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
    all('[data-ejemplo]').forEach(el=>el.addEventListener('click',()=>set(el.dataset.ejemplo)));
    document.addEventListener('pointerdown',e=>{if(!container.contains(e.target))hideHints();});
    document.addEventListener('focusin',e=>{if(!container.contains(e.target))hideHints();});
    container.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!hints.hidden){e.preventDefault();input.focus();hideHints();return;}
      if(hints.hidden||!['ArrowDown','ArrowUp'].includes(e.key))return;
      const items=[input,...all('a,button',hints)];
      const pos=items.indexOf(e.target);
      if(pos<0)return;
      e.preventDefault();
      items[(pos+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
    });
    const fromHash=start=>{
      if(location.hash==='#buscar'){
        if(start) set('','todas',false);
        requestAnimationFrame(()=>{
          container.scrollIntoView({behavior:'instant',block:'center'});
          input.focus({preventScroll:true});
        });
        return;
      }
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
  initChoice();
  if(one('#listado'))initIndex();
  document.documentElement.classList.add('ready');
  initMotion();
})();

