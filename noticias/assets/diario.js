(() => {
  'use strict';
  const one = (s, root = document) => root.querySelector(s);
  const current = one('meta[name="cya-ref"]').content;
  const popup = one('#asesoria');
  const form = one('form', popup);
  const go = one('[data-wa-final]', popup);
  const hint = one('#hint', popup);
  const initialHint = hint.textContent;
  // Desplegable nativo. La fila de secciones funciona aun sin JavaScript.
  const menu = one('.sections-menu');
  const trigger = one('summary', menu);
  function dismiss(ev) {
    if (menu.open && !menu.contains(ev.target)) menu.open = false;
  }
  trigger.addEventListener('keydown', ev => {
    if (!['ArrowDown','ArrowUp'].includes(ev.key)) return;
    ev.preventDefault();
    menu.open = true;
    one(ev.key === 'ArrowDown' ? 'nav a:first-child' : 'nav a:last-child', menu).focus();
  });
  document.addEventListener('click', dismiss);
  document.addEventListener('focusin', dismiss);
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && menu.open) {
      menu.open = false;
      trigger.focus({ preventScroll:true });
    }
  });
  menu.addEventListener('click', ev => {
    if (ev.target.closest('a')) menu.open = false;
  });
  // La preferencia del dispositivo prevalece sobre la de esta publicación.
  const root = document.documentElement;
  const motion = one('[data-motion]');
  const key = 'noticias.pausarEfectos';
  function displayEffects(paused) {
    root.toggleAttribute('data-static', paused);
    motion.textContent = paused ? 'Activar efectos' : 'Pausar efectos';
  }
  function readEffects() {
    try { displayEffects(localStorage.getItem(key) === '1'); } catch { /* sesión privada */ }
  }
  readEffects();
  motion.hidden = false;
  motion.addEventListener('click', () => {
    const paused = !root.hasAttribute('data-static');
    displayEffects(paused);
    try { localStorage.setItem(key, paused ? '1':'0'); } catch { /* solo esta página */ }
  });
  window.addEventListener('storage', ev => { if (ev.key === key) readEffects(); });
  const ads = document.querySelectorAll('.ad-face');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries)
        entry.target.classList.toggle('in-view', entry.isIntersecting && entry.intersectionRatio >= .12);
    }, {threshold:[0,.12]});
    ads.forEach(ad => observer.observe(ad));
  } else ads.forEach(ad => ad.classList.add('in-view'));
  let origin;
  function refresh() {
    const zone = form.elements.zona.value;
    const ok = popup.open && ['CABA','PBA'].includes(zone) &&
      form.elements.arancel.checked && /^NOTICIAS-\d{3,5}$/.test(current);
    go.setAttribute('aria-disabled', String(!ok));
    go.tabIndex = ok ? 0 : -1;
    hint.textContent = ok ? 'Se abrirá un borrador. Vos decidís si lo enviás.' : initialHint;
    if (!ok) {
      go.removeAttribute('href');
      return false;
    }
    const message = '¡Hola! *' + current + '*\n\nSoy de ' + zone +
      '. Quisiera conocer los honorarios y la disponibilidad para coordinar una asesoría jurídica arancelada con Cárdenas & Asociados.';
    go.href = 'https://api.whatsapp.com/send?phone=5491131166233&text=' + encodeURIComponent(message);
    return true;
  }
  form.addEventListener('change', refresh);
  form.addEventListener('submit', e => e.preventDefault());
  popup.addEventListener('close', () => { form.reset(); refresh(); });
  go.addEventListener('click', e => {
    if (!refresh()) { e.preventDefault(); return; }
    // El clic expresa intención de contacto. No se registra como mensaje enviado.
    window.dataLayer?.push({event:'noticias_whatsapp_click', noticia:current, ubicacion:origin});
  });
  function open(d) {
    menu.open = false;
    d.showModal();
    d.scrollTop = 0;
  }
  document.querySelectorAll('[data-ask]').forEach(button => {
    button.setAttribute('aria-haspopup','dialog');
    button.addEventListener('click', () => {
      origin = button.dataset.ask;
      form.reset();
      open(popup);
      refresh();
    });
  });
  window.addEventListener('pagehide', () => {
    menu.open = false;
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    form.reset();
    refresh();
  });
  window.addEventListener('pageshow', () => { readEffects(); if (!popup.open) { form.reset(); refresh(); } });
  document.querySelectorAll('dialog').forEach(d => {
    one('[data-close]',d).addEventListener('click', () => d.close());
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
  });
  const query = one('#query'), results = one('#results'), status = one('#matches');
  const norm = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,' ').trim();
  let catalog, loading;
  function lookup() {
    if (!catalog) return;
    const term = norm(query.value);
    const ref = term.match(/\bnoticias? (\d{3,5})\b/) || term.match(/^(?:noticias? )?(\d{1,3}|0\d{3,4})$/);
    const words = term.split(' ').filter(word => !['la','el','las','los','de','del','y','en'].includes(word));
    const hits = catalog.filter(item => ref ? +item.id === +ref[1] : words.every(word => item.index.includes(word)));
    status.textContent = !term ? 'Todas las noticias' : hits.length ? hits.length+(hits.length===1?' resultado':' resultados') : 'No encontramos noticias. Probá con otra palabra.';
    results.replaceChildren();
    for (const {id, path, title, section} of hits) {
      const li=document.createElement('li'), link=document.createElement('a'), small=document.createElement('span');
      link.href=path;
      small.textContent=section+' · '+id;
      link.append(small,title);
      li.append(link);
      results.append(li);
    }
  }
  async function search() {
    query.value='';
    query.focus();
    if (!catalog) {
      status.textContent='Cargando la edición…';
      try {
        loading ||= fetch('/noticias/assets/indice.json?v=5').then(r => {
          if (!r.ok) throw new Error();
          return r.json();
        });
        catalog=(await loading).slice().sort((a,b) => Math.floor((+b[0]-1)/100)-Math.floor((+a[0]-1)/100)).map(([id,path,title,section,...meta]) =>
          ({id,path,title,section,index:norm([title,section,...meta].join(' '))}));
      } catch {
        loading=null;
        status.textContent='No se pudo cargar el buscador. Cerrá esta ventana y volvé a probar.';
        return;
      }
    }
    lookup();
  }
  query.addEventListener('input', lookup);
  document.querySelectorAll('[data-open]').forEach(btn => {
    btn.setAttribute('aria-haspopup','dialog');
    btn.addEventListener('click', () => {
      open(document.getElementById(btn.dataset.open));
      if (btn.dataset.open === 'find') search();
    });
  });
  const canonical=one('link[rel=canonical]').href;
  async function copy() {
    const msg=one('#status');
    try {
      await navigator.clipboard.writeText(canonical);
      msg.textContent='Enlace copiado';
      setTimeout(() => { msg.textContent=''; },2600);
    } catch { window.prompt('Copiá el enlace de la noticia', canonical); }
  }
  one('[data-copy]')?.addEventListener('click',copy);
  one('[data-share]')?.addEventListener('click',async () => {
    if (!navigator.share) return copy();
    try { await navigator.share({title:one('h1').textContent,url:canonical}); }
    catch (err) { if (err.name !== 'AbortError') copy(); }
  });
  const nav=one('.topics'), tab=one('[aria-current]',nav);
  if (tab && tab.offsetLeft+tab.offsetWidth>nav.clientWidth) nav.scrollLeft=tab.offsetLeft - nav.offsetLeft - 36;
})();
