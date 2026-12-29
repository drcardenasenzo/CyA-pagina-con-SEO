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
    node.getAnimations().filter(a=>a.id==='fl-llegada').forEach(a=>a.cancel());
    node.animate([{opacity:.45,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],
      {id:'fl-llegada',duration,delay,easing:'cubic-bezier(.22,.63,.28,1)',fill:'backwards'});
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
    window.dataLayer?.push({event:'fallos_'+name, fallo:code, ubicacion:origin});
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
  const validCode = /^FALLO-\d{3,5}$/.test(code) && one('.referencia',contact).textContent===code;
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
    const origin = window.cyaFallos?.heading;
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

  // Marcadores explícitos. Sólo se almacenan los números de los fallos guardados.
  const savedKey='cya_fallos_guardados_v1';
  const favorites=one('#guardados');
  const savedBox=one('.favoritas');
  const records=new Map();
  const marks=all('[data-guardar]');
  // Los marcadores se resuelven solo contra los enlaces públicos de los fallos.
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
    trigger.setAttribute('aria-label',saved.size?'Guardados '+saved.size+(saved.size===1?' fallo':' fallos'):'Guardados');
    trigger.classList.toggle('activo',saved.size>0);
    for (const b of marks) {
      const active=saved.has(+b.dataset.guardar);
      b.setAttribute('aria-pressed',String(active));
      b.setAttribute('aria-label',(active?'Guardado. Quitar fallo. ':'Guardar fallo. ')+b.dataset.nombre);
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
    const field=one('#enlace-fallo');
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


  // La navegación inicial por fragmento puede ocurrir antes de que se resuelvan la letra y el filtro.
  // Después de la carga, corregir la posición una sola vez y únicamente si el lector aún no interactuó.
  function landAt(node) {
    if(!node)return;
    const hash=location.hash;
    let pending=true;
    const cancel=()=>{pending=false;};
    const manual=['wheel','pointerdown','touchstart','keydown'];
    for(const type of manual)addEventListener(type,cancel,{passive:true,once:true});
    const settle=()=>{
      for(const type of manual)removeEventListener(type,cancel);
      if(!pending || hash!==location.hash)return;
      const expected=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
      if(Math.abs(node.getBoundingClientRect().top-expected)>2)
        node.scrollIntoView({behavior:'instant',block:'start'});
    };
    addEventListener('pageshow',event=>{
      if(event.persisted)cancel();
      Promise.resolve(document.fonts?.ready).then(()=>requestAnimationFrame(()=>requestAnimationFrame(settle)));
    },{once:true});
  }

  function library() {
    const library=one('#casos'), list=one('#listado'), search=one('#buscar');
    const count=one('#cantidad'), more=one('#mostrar'), clear=one('[data-limpiar]');
    const themes=all('.rubros a');
    const size=9;
    const skip=new Set(('mi mis la las del el los les para por con sin un una que hay eso soy me al de se en no como hacer cuando si es a lo y o su sus '+
      'le te fue tengo pasa quiero pueden puedo sigo hace mismo misma otra otro ya yo el esa este ese estas estar esta estoy estan estaba estaban estando '+
      'siendo son era resulta nunca aun todavia cuando ahora despues otra sigue donde debo necesito tuvo tuve quien cuanto dieron ir iba yendo al pero '+
      'nuestro nuestra nuestros nuestras mas antes durante que cual puedo persona cada alguien aparece llevarlo').split(' '));
    const plain=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
    const words=t=>plain(t).split(' ').filter(w=>w&&!skip.has(w));
    // Vocabulario de consultas cotidianas. La coincidencia se hace por palabra para que ART
    // no signifique «parte» y «auto» no aparezca por «autorización».
    const families=[
      'abuelo abuela abuelos abuelas','nieto nieta nietos nietas','hijo hija hijos hijas chicos chico chica chicas',
      'padre papa madre mama progenitores','cuota cuotas','alimentos alimentaria alimentario alimentarias alimentarios',
      'pago paga pague pagar pagaron pagos pagado pagan abonado abone abonar abonando abona deposito depositar deposita depositos',
      'reclamo reclamar reclama reclaman reclamarle reclamaron reclamos',
      'descuento descuentos descontando descuentan descontaron descontar descontarme retencion retienen retenido',
      'escuela colegio escolar','matricula inscripcion','estudios estudio estudia estudiando estudiante',
      'firmo firma firme firmar firmamos firmado','alquiler alquileres alquilar alquilada','casa vivienda inmueble inmuebles',
      'plazo tiempo','mudanza mudar mudo mudaron mudamos mudado traslado','administrar administrador administradora administra',
      'herencia herede heredamos heredado heredada heredados heredar sucesion','heredero herederos hermanos hermanas',
      'dividir division dividirlos reparto repartir particion','garante garantes fiador fiadores',
      'renovacion renovo renovaron renovar prorroga prorrogar','recibo recibos','filtraciones filtracion gotera goteras',
      'dinero plata','vecinos vecino vecina','celular telefono telefonia movil','duplicar duplicacion clonaron duplicaron clonar',
      'prestamo prestamos credito creditos','pedir pedi solicite solicitar saque saco pedirlo','cuenta cuentas','linea chip sim',
      'auto autos coche vehiculo','entrega entregar entregaron entregan','muerte fallecio fallecimiento murio',
      'falla fallas falla fallando desperfecto','colectivo bondi micro omnibus','lesion lesiones lesionado lastime lastimado',
      'caida cai caer','choque choco chocar chocaron','registro licencia carnet','vencido vencida vencimiento',
      'mora impago impaga atrasada atrasado','trabajo trabajar laburo laboral empleo','despido despidieron echaron echan despedir',
      'enfermedad enfermo enferma enfermarme salud','direccion domicilio','vieja viejo anterior',
      'embarazo embarazada','avisar avise aviso','denuncie denuncia denunciar','prueba probar probado pruebas',
      'horas hora','extra extras suplementarias','servicios servicio','obra obras','cubrir cubre cubren cobertura cubrio',
      'rechaza rechazaron rechazo rechazar','medicacion medicamento medicamentos remedio remedios','cirugia operacion operar',
      'medico medica medicos','demora tardan tardanza','responde contestan contesta responder responden respuesta'
    ];
    const roots=new Map();
    for(const group of families){
      const forms=group.split(' ');
      for(const form of forms)roots.set(form,forms[0]);
    }
    const root=w=>roots.get(w)||w;
    const synonyms={
      '1 2':'nietos nietas abuelas abuelos cuota alimentos pension padre pagar reclamo',
      '3 4':'colegio escolar escuela cuota alimentos gastos extraordinarios pagar hijos aparte',
      '5':'universidad facultad 21 22 23 24 25 años cuota alimentaria alimentos estudio estudiando carreras estudiante recibirme',
      '6 7 8':'separacion vivienda familiar divorcio pareja',
      '6 19':'casa vivienda alquiler vivir vive ocupa uso hijo ex canon',
      '9 10':'hijos juicio ex mudanza domicilio cuidado tenencia visitas comunicacion',
      '11 12 13 14 15 16':'herencia herederos sucesion repartir bienes',
      '11':'cuentas bienes rentas alquileres administrador cobro rendicion',
      '12':'administrador herencia nombrar designar elegir sucesor viuda',
      '13':'inmuebles heredados propiedades herede sucesion particion division dividir',
      '14':'tasacion inmuebles valuacion campos reparto igualdad particion',
      '15':'ceder ganancial gananciales derechos escritura cesion',
      '16':'desalojo inquilino inquilina contrato alquiler',
      '17 18':'locacion inquilino alquiler contrato',
      '17':'garante alquiler firma prorroga',
      '18':'recibo expensas pagar deuda',
      '19':'condominio copropiedad alquiler',
      '20 21 22':'gotera perdida agua humedad filtracion filtraciones daños consorcio',
      '20':'vecino arriba entrar abre acceso',
      '23':'telefono celular clonaron linea vaciaron vaciamiento SIM',
      '23 24 25':'fraude estafa banco bancaria bancario homebanking cuenta movimientos desconocidos',
      '24 25':'credito prestamo no pedi saque solicitaron',
      '26 27 28 29 30':'auto coche vehiculo 0km concesionaria',
      '26':'prenda prendario prendado financiado credito financiacion',
      '27 28 29':'plan ahorro cuotas',
      '27':'licitacion demora entrega',
      '29':'fallecimiento seguro vida titular',
      '30':'taller arreglar reparacion repuestos desperfecto fabrica garantia falla',
      '31 32':'pasajero transporte colectivo micro caida accidente lesiones',
      '33 34 35 36':'accidente choque moto auto seguro transito',
      '35':'carnet registro licencia manejaba manejar vencimiento',
      '37':'salud enfermedad ausencia abandono',
      '38':'carta telegrama direccion anterior abandono',
      '41':'denunciar acoso represalia',
      '42':'embarazo preaviso indemnizacion',
      '36':'poliza mora aseguradora',
      '37 38 41 42':'telegrama despido echaron despidieron trabajo laboral',
      '39 40':'horas extras extra impagas jornada sueldo pagar',
      '43 44':'accidente laboral trabajo itinere art incapacidad indemnizacion pago',
      '45 46 47 48 49 50':'obra social prepaga amparo cobertura salud',
      '45':'cartilla reintegro medico cirujano operacion',
      '46':'tratamiento fertilizacion fertilidad intento reproduccion asistida',
      '47':'diabetes infusora insulina bomba',
      '48':'cud certificado discapacidad enfermedad pulmonar fibrosis',
      '49':'responde responden responder respuesta contestan demora urgente silencio',
      '48 49 50':'medicacion medicamento remedios remedio tratamiento',
    };
    // El texto queda en este campo, sin parámetros de búsqueda ni almacenamiento persistente.
    const order=all('#listado>.ficha');
    const rows=order.map(node=>{
      const id=node.dataset.num;
      const title=plain(node.querySelector('h3').textContent);
      const tags=Object.entries(synonyms).filter(([k])=>k.split(' ').includes(id)).map(e=>e[1]).join(' ');
      const aliases=plain(tags);
      const raw=plain([title,node.dataset.claves,node.dataset.grupo,aliases].join(' '));
      const titleWords=new Set(words(title).map(root));
      const terms=new Set(words(raw));
      const forms=new Set(Array.from(terms,root));
      const keywords=new Set(words(aliases).map(root));
      return {node,title,terms,forms,keywords,titleWords,aliases,group:node.dataset.grupo,id:Number(id)};
    });
    let topic='todos', limit=size;
    function draw(flash=false) {
      const needle=plain(search.value);
      const number=/^(?:fallo |caso |n )?0*(\d{1,4})$/.exec(needle);
      const tokens=[...new Set(words(needle))];
      let filtered=rows.filter(r=>topic==='todos'||topic===r.group);
      let partial=false;
      if(number)filtered=filtered.filter(r=>r.id===Number(number[1]));
      else if(tokens.length){
        // Las palabras equivalentes se reconocen aunque cambie el verbo. Con frases largas,
        // solo si falta una coincidencia completa, se admiten temas cercanos y se lo indicamos.
        const scores=filtered.map(row=>{
          let hits=0,score=row.title.includes(needle)?12:0;
          if(row.aliases.includes(tokens.join(' ')))score+=3;
          for(const t of tokens){
            const stem=root(t);
            if(row.forms.has(stem)){
              hits++;
              score+=2+3*row.titleWords.has(stem)+Number(row.keywords.has(stem))+Number(row.terms.has(t));
            }else if(t.length>=4&&Array.from(row.terms).some(w=>w.startsWith(t))){
              hits++;score++;
            }
          }
          return {row,score,hits};
        });
        const exact=scores.filter(s=>s.hits===tokens.length);
        const selected=exact.length||tokens.length<4?exact:scores.filter(s=>s.hits>=Math.ceil(.74*tokens.length));
        partial=!exact.length&&selected.length>0;
        filtered=selected.sort((a,b)=>b.hits-a.hits||b.score-a.score).map(s=>s.row);
      }else if(topic==='todos')filtered.push(filtered.shift()); // La apertura ya presenta el caso 001.
      const visible=filtered.slice(0,limit);
      rows.forEach(r=>{r.node.hidden=!visible.includes(r);});
      let before=list.firstElementChild;
      visible.forEach(({node})=>{
        if(node!==before)list.insertBefore(node,before);
        before=node.nextElementSibling;
      });
      if(flash&&visible.length)enter(list,6,210);
      one('.vacio').hidden=!!filtered.length;
      more.hidden=limit>=filtered.length;
      clear.hidden=!search.value;
      more.querySelector('span').textContent='Ver más casos ('+(filtered.length-visible.length)+')';
      count.textContent=(filtered.length===1?'1 caso':filtered.length+' casos')+(partial?(filtered.length===1?' relacionado':' relacionados'):'');
      for (const link of themes){
        if(link.dataset.tema===topic)link.setAttribute('aria-current','true');
        else link.removeAttribute('aria-current');
      }
    }
    function focusSearch(){
      search.scrollIntoView({behavior:'instant',block:'center'});
      search.focus({preventScroll:true});
    }
    function changeTopic(key,go=false) {
      if(!themes.some(t=>t.dataset.tema===key))key='todos';
      topic=key;limit=size;search.value='';menu.open=false;
      if(favorites.open)favorites.close();
      draw(go);
      if(go){
        library.focus({preventScroll:true});
        library.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
      }
    }
    function remember(){
      try{history.replaceState({...history.state,paginaFallos:limit,temaFallos:topic},'');}catch(_){}
    }
    all('[data-tema]').forEach(link=>link.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      const tag=link.dataset.tema;
      const hash=tag==='todos'?'#casos':'#tema-'+tag;
      if(location.hash!==hash){
        try{history.pushState({},'',hash);}catch(_){location.hash=hash;}
      }
      changeTopic(tag,true);remember();
    }));
    more.addEventListener('click',()=>{
      const last=limit;
      limit+=size;draw();remember();
      const next=all('.ficha:not([hidden])',list)[last];
      if(next){
        const keyboard=more.matches(':focus-visible');
        if(keyboard||more.hidden)one('a',next).focus({preventScroll:true});
        if(keyboard)next.scrollIntoView({block:'start',behavior:'instant'});
      }
    });
    search.addEventListener('input',()=>{limit=size;draw();});
    search.addEventListener('keydown',event=>{
      if(event.key==='Enter'){event.preventDefault();one('.ficha:not([hidden]) a',list)?.focus();}
    });
    clear.addEventListener('click',()=>{search.value='';limit=size;draw();search.focus();});
    one('.lupa').addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();menu.open=false;focusSearch();
    });
    function fromURL(start=false){
      const m=location.hash.match(/^#tema-([a-z]+)$/);
      if(!start&&!m&&!['#casos','#buscar',''].includes(location.hash))return;
      const back=start&&performance.getEntriesByType?.('navigation')?.[0]?.type==='back_forward';
      if(!back)changeTopic(m?m[1]:'todos');
      else {
        topic=history.state?.temaFallos||m?.[1]||'todos';
        limit=Math.min(54,Math.max(size,Number(history.state?.paginaFallos)||size));
        draw();
      }
      if(back)return;
      if(location.hash==='#buscar')requestAnimationFrame(focusSearch);
      else if(m||location.hash==='#casos')requestAnimationFrame(()=>library.scrollIntoView({block:'start',behavior:'instant'}));
      else if(start&&location.hash==='#comparar')one('.contrapunto').open=true;
      if(start){
        if(m||location.hash==='#casos')landAt(library);
        else if(location.hash==='#comparar')landAt(one('#comparar'));
        else if(/^#par-\d+$/.test(location.hash)){
          const pair=document.getElementById(location.hash.slice(1));
          if(pair?.matches('.contrapunto')){pair.open=true;landAt(pair);}
        }
      }
    }
    all('a[href$="#comparar"]').forEach(a=>a.addEventListener('click',()=>{
      menu.open=false;
      if(!one('.contrapunto[open]'))one('.contrapunto').open=true;
    }));
    addEventListener('hashchange',()=>fromURL());
    addEventListener('pageshow',()=>draw());
    fromURL(true);
  }

  function readings(){
    if(one('#listado'))library();
    else {
      sharingDialog();
      const differences=one('.varia');
      if(performance.getEntriesByType?.('navigation')?.[0]?.type!=='back_forward'){
        if(location.hash==='#comparar'&&one('.contrapunto')){
          one('.contrapunto').open=true;landAt(one('#comparar'));
        }else if(location.hash==='#fuente')landAt(one('#fuente'));
      }
      let fold=false;
      addEventListener('beforeprint',()=>{fold=!differences.open;differences.open=true;});
      addEventListener('afterprint',()=>{if(fold)differences.open=false;fold=false;});
      one('[data-imprimir]')?.addEventListener('click',()=>window.print());
    }
    // Una apertura no debe empujar la siguiente pregunta fuera de la pantalla al cerrar la anterior.
    all('.varia,.contrapunto').forEach(detail=>{
      detail.addEventListener('toggle',()=>{
        if(!detail.open)return;
        enter(one(':scope>div',detail),-5,215);
        if(!detail.closest('.opares'))return;
        const rect=detail.getBoundingClientRect();
        if(one('summary',detail).matches(':focus') && (rect.top<one('.cabeza').offsetHeight||rect.top>innerHeight*.65))
          detail.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
      });
    });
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
      if(event.animationName==='fl-reflejo')banner.classList.remove('reflejo');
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
      for(const el of all('.ficha,.fuente,.decision,.preparar,.comparar,.siguientes'))watch.observe(el);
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
      document.getAnimations?.().filter(a=>a.id==='fl-llegada').forEach(a=>a.cancel());
    });
  }
  document.documentElement.classList.add('ready');
  readings();
  initMotion();
})();
