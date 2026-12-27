(() => {
  'use strict';
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const pressed = (el, state) => el.setAttribute('aria-pressed', String(state));
  const storageKey = 'cya.tramites.guardadas.v1';
  const notice = one('.notice');
  let timer;
  function announce(message) {
    clearTimeout(timer);
    notice.textContent = message;
    timer = setTimeout(() => { notice.textContent = ''; }, 2900);
  }

  const ribbon = one('.ribbon');
  const motion = one('.motion', ribbon);
  motion.addEventListener('click', () => {
    const paused = ribbon.classList.toggle('paused');
    motion.title = paused ? 'Reanudar anuncio' : 'Pausar anuncio';
    motion.setAttribute('aria-label', motion.title);
  });

  const dialog = one('#asesoria');
  const form = one('form', dialog);
  const next = one('[data-wa-final]', dialog);
  const note = one('.consult-note', dialog);
  const hint = note.textContent;
  const topic = document.body.hasAttribute('data-private-topic') ? '' : (one('.intro h1')?.textContent || 'Directorio de trámites');
  const reference = one('meta[name="cya-ref"]').content;

  function updateContact() {
    const enabled = dialog.open && form.matches(':valid');
    next.setAttribute('aria-disabled', String(!enabled));
    note.textContent = enabled ? 'Se abrirá un borrador. Usted decide si lo envía.' : hint;
    if (!enabled) {
      next.removeAttribute('href');
      return false;
    }
    const zone = form.elements.zona.value;
    const {heading = '¡Hola! *' + reference + '*', tracking = ''} = window.cyaTramites || {};
    const draft = heading + '\nTrámites' + (topic ? ' · ' + topic : '') + '\n\nSoy de ' + zone +
      '. Quisiera conocer los honorarios y la disponibilidad para coordinar una asesoría jurídica arancelada con el Estudio Jurídico Cárdenas y Asociados.' +
      (tracking ? '\n\n' + tracking.trimStart() : '');
    next.href = 'https://api.whatsapp.com/send?phone=5491131166233&text=' + encodeURIComponent(draft);
    return true;
  }
  all('[data-consulta]').forEach(button => button.addEventListener('click', () => {
    form.reset();
    dialog.showModal();
    dialog.scrollTop = 0;
    updateContact();
  }));
  form.addEventListener('change', updateContact);
  form.addEventListener('submit', event => event.preventDefault());
  next.addEventListener('click', event => {
    if (!updateContact()) event.preventDefault();
  });
  one('[data-close]', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    form.reset();
    updateContact();
  });
  window.addEventListener('pagehide', () => {
    if (dialog.open) dialog.close();
  });

  // Solo se conservan los nombres de las guías que el lector marca expresamente.
  function readSaved() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(data)) return new Set(data.filter(x => typeof x === 'string' &&
        !['reclamar-cobertura-obra-social-prepaga','iniciar-reclamo-defensa-consumidor'].includes(x)));
    } catch (_) { /* El directorio funciona incluso si el almacenamiento está bloqueado. */ }
    return new Set();
  }
  let saved = readSaved();
  const saveButtons = all('[data-save]');
  const count = one('.count');
  function paintSaved() {
    count.textContent = saved.size;
    count.hidden = !saved.size;
    saveButtons.forEach(button => {
      const marked = saved.has(button.dataset.save);
      pressed(button, marked);
      button.title = marked ? 'Quitar de guardadas' : 'Guardar guía';
      button.setAttribute('aria-label', button.title + ' · ' + button.dataset.title);
      one('span', button).textContent = marked ? 'Guardada' : 'Guardar guía';
    });
  }
  let updateSavedView = () => {};
  saveButtons.forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.save;
    const removing = saved.has(key);
    const next = new Set(saved);
    if (removing) next.delete(key);
    else next.add(key);
    try {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
    } catch (_) {
      announce('Este navegador no permite guardar guías. Puede agregar la página a favoritos.');
      return;
    }
    saved = next;
    paintSaved();
    updateSavedView(button);
    announce(removing ? 'Guía quitada de Guardadas' : 'Guía guardada en este navegador');
  }));
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      saved = readSaved();
      paintSaved();
      updateSavedView();
    }
  });
  window.addEventListener('pageshow', () => {
    saved = readSaved();
    paintSaved();
    updateSavedView();
  });
  paintSaved();

  const directory = one('.catalog');
  if (directory) {
    const query = one('#buscar');
    const compact = window.matchMedia('(max-width: 575px), (min-width: 741px) and (max-width: 980px)');
    const prompt = () => {
      query.placeholder = onlyNew
        ? (compact.matches ? 'Tema o #42' : 'Tema o número de guía, por ejemplo #42')
        : (compact.matches ? 'Ej. alimentos' : 'Cuota alimentaria, jubilación, multas…');
    };
    compact.addEventListener?.('change', prompt);
    const filters = all('[data-filter]');
    const zones = all('[data-zone]');
    const narrow = window.matchMedia('(max-width: 575px)');
    let zone = '';
    function paintPicker(group, value) {
      const picker = one('.picker-' + group);
      const trigger = one('.choose', picker);
      const menu = one('.choices', picker);
      const current = all('button', menu).find(btn => btn.dataset[group] === value);
      const label = menu.getAttribute('aria-label');
      const text = current.textContent;
      const short = group === 'zone' ? value : (text === 'Casas particulares' ? 'Casas part.' : text);
      one('span', trigger).textContent = narrow.matches ? (value ? short : label) :
        (value === 'PBA' ? 'Provincia (PBA)' : text);
      trigger.setAttribute('aria-label', label + ', ' + text);
      trigger.classList.toggle('active', Boolean(value));
      all('button', menu).forEach(b => pressed(b, b === current));
    }
    function paintPickers() {
      paintPicker('filter', topic);
      paintPicker('zone', zone);
    }
    narrow.addEventListener?.('change', paintPickers);
    for (const picker of all('.picker')) {
      const trigger = one('.choose', picker);
      const menu = one('.choices', picker);
      function close(focus = false) {
        if (menu.hidden) return;
        menu.hidden = true;
        trigger.setAttribute('aria-expanded','false');
        if (focus) trigger.focus({preventScroll:true});
      }
      function position() {
        if (menu.hidden) return;
        const r = trigger.getBoundingClientRect();
        const above = r.top - one('.ribbon').getBoundingClientRect().height - 18;
        // En pantallas angostas el contacto ocupa una barra al pie.
        const contact = one('.floating-wa').getBoundingClientRect();
        const lowerEdge = contact.left === 0 && contact.height ? contact.top : window.innerHeight;
        const below = lowerEdge - r.bottom - 18;
        const up = below < Math.min(315,menu.scrollHeight) && above > below;
        menu.classList.toggle('above',up);
        menu.style.maxHeight = Math.max(100, Math.min(402, up ? above : below)) + 'px';
      }
      function open() {
        menu.hidden = false;
        trigger.setAttribute('aria-expanded','true');
        position();
        one('[aria-pressed=true]',menu).focus({preventScroll:true});
        document.activeElement.scrollIntoView({block:'nearest'});
      }
      trigger.addEventListener('click', () => menu.hidden ? open() : close());
      picker.addEventListener('keydown', e => {
        if (e.key === 'Escape') {close(true);return;}
        if (!['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
        e.preventDefault();
        if (menu.hidden) return open();
        const items = all('button:not([hidden])',menu);
        const index = items.indexOf(document.activeElement);
        const target = e.key === 'Home' ? 0 : e.key === 'End' ? items.length-1 :
          (index + items.length + (e.key === 'ArrowUp' ? -1 : 1)) % items.length;
        items[target].focus();
      });
      menu.addEventListener('click', e => {if (e.target.closest('button')) close(true);});
      document.addEventListener('pointerdown', e => {if (!picker.contains(e.target)) close();});
      document.addEventListener('focusin', e => {if (!picker.contains(e.target)) close();});
      window.addEventListener('resize', position);
      window.addEventListener('scroll', position, {passive:true});
    }
    const recent = one('.new-only');
    const showMore = one('.more-guides');
    const totalLabel = one('.result-total');
    const layouts = all('[data-view]');
    const container = one('.cards');
    const heading = one('#titulo-guias');
    const result = one('.resultbar');
    const empty = one('.empty');
    const savedLink = one('.saved-nav');
    const normalize = text => text.toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const cards = all('.card').map((element, order) => ({
      element,
      order,
      themes: element.dataset.theme.split(' '),
      region: element.dataset.region,
      idea: Number(element.dataset.idea),
      ref: element.dataset.search.split(' ')[0],
      link: one('.card-link',element),
      url: one('.card-link',element).getAttribute('href'),
      id: one('[data-save]', element).dataset.save,
      title: normalize(one('h3', element).textContent).split(' '),
      tags: normalize(one('.kicker', element).lastChild.textContent + ' ' + element.dataset.search).split(' '),
    }));
    // Priorizar el trámite principal sobre variantes de rectificación o uso.
    const priorities = [
      [/^(partidas?|(?:actas?|partidas?) (?:nacimiento|defuncion|matrimonio))$/, [5,20]],
      [/^(constancia )?cuil$/, [18]],
      [/^certificado (trabajo|laboral)$/, [125,88]],
      [/^(alimentos|cuota alimentaria|canasta crianza)$/, [28]],
      [/^(jubilacion|jubilacion anses|anses jubilacion)$/, [1]],
      [/^aportes$/, [4]],
      [/^(obra social|codem)$/, [3]],
      [/^(multas|infracciones)( transito)?$/, [10,11]],
      [/^(dni|primer dni)$/, [54,55,56]],
    ];
    const newTopics = new Set(cards.filter(c => c.idea).flatMap(c => c.themes));
    const fillers = new Set(('como tramito tramitar tramite tramites quiero necesito mi mis que el la los las un una unos unas para a por porfa en de del al se con y sin hacer me le es tengo puedo donde ' +
      'solicito solicitar sacar saco pido iniciar empezar pedir ver hago saber consultar conseguir obtener presento presentar ingresar abrir cuanto tarda cuales cual son requisitos descargar bajar imprimir').split(' '));
    // El orden de las palabras y las tildes no importan. Las consultas quedan en la página.
    function matches(words, word) {
      if (words.some(w => w.startsWith(word))) return true;
      if (word.length > 4 && word.endsWith('s') && words.includes(word.slice(0, -1))) return true;
      return word.length > 5 && word.endsWith('es') && words.includes(word.slice(0, -2));
    }
    let lastOrder = cards.map(c => c.id).join(' ');
    const pageSize = 12;
    let limit = pageSize;
    let topic = '';
    let onlyNew = false;
    let onlySaved = false;

    function showResults() {
      prompt();
      if (onlyNew && !newTopics.has(topic)) topic = '';
      for (const btn of filters) btn.hidden = Boolean(onlyNew && btn.dataset.filter && !newTopics.has(btn.dataset.filter));
      const input = query.value.trim();
      const words = normalize(input).split(' ').filter(Boolean);
      const byRef = input.match(/^tram[\s-]*(\d{1,3})$/i);
      const byIdea = input.match(/^(?:gu[ií]a\s*|(?:gu[ií]a\s*)?(?:#|n(?:\.?[º°o]|ro\.?|[uú]mero))\s*)(\d{1,3})$/i);
      const zoneWord = words.includes('pba') || /\bprovincia (de )?buenos aires\b/.test(words.join(' ')) ? 'PBA' :
        (words.includes('caba') || words.join(' ').includes('capital federal')) ? 'CABA' : '';
      const useful = zoneWord ? words.filter(w=>!['caba','capital','federal','pba','provincia','buenos','aires'].includes(w)) : words;
      const important = useful.filter(word => !fillers.has(word));
      const terms = important.length ? important : (zoneWord ? [] : useful);
      const preferred = priorities.find(([rx]) => rx.test(terms.join(' ')))?.[1] || [];
      const active = Boolean(input || topic || zone || onlyNew);
      let total = 0;
      for (const card of cards) {
        const {themes, region, idea, id, title, tags} = card;
        const inTitle = terms.filter(word => matches(title, word));
        const show = (!onlySaved || saved.has(id)) && (!topic || themes.includes(topic))
          && (!onlyNew || idea > 0) && (!zone || region === 'Ambas' || region === zone)
          && (!zoneWord || region === 'Ambas' || region === zoneWord)
          && (byRef ? card.ref === 'TRAM-' + byRef[1].padStart(3,'0') :
            byIdea ? idea > 0 && idea === Number(byIdea[1]) :
            terms.every(term => inTitle.includes(term) || matches(tags, term)));
        const priority = preferred.includes(Number(card.ref.slice(5)));
        const exact = title.length === words.length && title.every((word,i) => word === words[i]);
        card.score = show ? inTitle.length + (zoneWord && region===zoneWord ? 1 : 0)
          + (priority ? 10 : 0) + (exact ? 100 : 0) : -1;
        if (show) total++;
      }
      // Coincidencias en el título primero, manteniendo el mismo orden para el teclado.
      const ranked = [...cards].sort((a, b) => b.score - a.score || (onlyNew ? a.idea-b.idea : a.order-b.order));
      container.classList.toggle('reviewing', onlyNew);
      ranked.forEach((card, i) => {
        card.element.hidden = i >= limit || card.score < 0;
        const href = card.url + (onlyNew && card.idea ? '#revision' : '');
        if (card.link.getAttribute('href') !== href) card.link.setAttribute('href', href);
      });
      const order = ranked.map(c => c.id).join(' ');
      if (order !== lastOrder) {
        container.append(...ranked.map(c => c.element));
        lastOrder = order;
      }
      heading.textContent = onlySaved ? 'Guías guardadas' : 'Guías paso a paso';
      if (onlySaved) savedLink.setAttribute('aria-current', 'page');
      else savedLink.removeAttribute('aria-current');
      one('.saved-hint').hidden = !onlySaved;
      paintPickers();
      pressed(recent, onlyNew);
      const unit = document.createElement('span');
      unit.textContent = total === 1 ? ' guía' : ' guías';
      totalLabel.replaceChildren(String(total),unit);
      showMore.hidden = total <= limit;
      if (!showMore.hidden) {
        const quantity = Math.min(pageSize, total-limit);
        showMore.textContent = 'Ver ' + quantity + (quantity===1 ? ' guía más' : ' guías más');
      }
      result.hidden = !total || !(active || onlySaved);
      one('span', result).textContent = input ? 'Resultados para «' + input + '»' :
        (onlyNew ? 'Nuevas guías en orden de revisión' : zone ? 'Incluye trámites nacionales' : onlySaved ? 'Su selección' : filters.find(b => b.dataset.filter === topic).textContent);
      empty.hidden = total > 0;
      if (!total) {
        const noneSaved = onlySaved && !saved.size && !active;
        one('h3', empty).textContent = noneSaved ? 'Todavía no guardó ninguna guía' : 'No encontramos guías';
        one('p', empty).textContent = noneSaved ? 'Use el marcador de cada guía para volver a verla aquí.'
          : 'Pruebe con otra palabra o quite los filtros.';
      }
    }
    function applyFilters() {
      limit = pageSize;
      const hash = [onlySaved ? 'guardadas' : onlyNew ? 'nuevas' : '',topic,zone].filter(Boolean).join('/');
      rememberView(null, '#' + (hash || 'guias'));
      showResults();
    }
    function scrollToGuides() {
      heading.focus({ preventScroll:true });
      directory.scrollIntoView({block:'start'});
    }
    function readHash(scroll) {
      const hash = location.hash.slice(1);
      if (hash === 'arriba' || hash === 'principal') {showResults();return;}
      const parts = hash.split('/');
      onlySaved = parts.includes('guardadas');
      onlyNew = parts.includes('nuevas');
      topic = filters.find(b => parts.includes(b.dataset.filter))?.dataset.filter || '';
      zone = parts.find(z => z==='CABA' || z==='PBA') || '';
      const anchor = onlyNew && cards.find(c => c.idea && parts.includes(String(c.idea)));
      limit = anchor ? Math.ceil(anchor.idea / pageSize) * pageSize : pageSize;
      query.value = '';
      showResults();
      if (anchor && !anchor.element.hidden) {
        requestAnimationFrame(() => {anchor.link.focus({preventScroll:true});anchor.element.scrollIntoView({block:'center'});});
      } else if (scroll && (topic || onlySaved || onlyNew || zone || hash === 'guias')) scrollToGuides();
    }
    function reset() {
      history.replaceState(null, '', '#guias');
      onlySaved = false;
      onlyNew = false;
      zone = '';
      limit = pageSize;
      query.value = '';
      topic = '';
      showResults();
      scrollToGuides();
    }
    filters.forEach(btn => btn.addEventListener('click', () => {
      topic = btn.dataset.filter;
      applyFilters();
    }));
    zones.forEach(btn => btn.addEventListener('click', () => {
      zone = btn.dataset.zone;
      applyFilters();
    }));
    recent.addEventListener('click', () => {
      onlyNew = !onlyNew;
      onlySaved = false;
      if (onlyNew && !newTopics.has(topic)) topic = '';
      applyFilters();
    });
    showMore.addEventListener('click', () => {
      const count = limit;
      limit += pageSize;
      showResults();
      rememberView();
      all('.card:not([hidden]) .card-link', container)[count]?.focus({preventScroll:true});
    });
    function changeLayout(mode) {
      container.classList.toggle('list', mode === 'list');
      layouts.forEach(b => pressed(b, b.dataset.view === mode));
    }
    layouts.forEach(btn => btn.addEventListener('click', () => {
      changeLayout(btn.dataset.view);
      rememberView();
    }));
    all('.reset,.nav-guides').forEach(btn => btn.addEventListener('click', ev => {
      ev.preventDefault();
      reset();
    }));
    query.addEventListener('input', () => {
      limit = pageSize;
      showResults();
      // Descartar de inmediato la tarjeta de una búsqueda anterior.
      if (history.state?.guideView) rememberView();
    });
    one('.search').addEventListener('submit', ev => {
      ev.preventDefault();
      showResults();
      rememberView();
      scrollToGuides();
    });
    savedLink.addEventListener('click', ev => {
      if (location.hash === '#guardadas') {
        ev.preventDefault();
        readHash(true);
      }
    });
    updateSavedView = button => {
      showResults();
      if (button && button.closest('.card').hidden) {
        (one('.card:not([hidden]) .save') || one('.empty .reset')).focus({preventScroll:true});
      }
    };
    window.addEventListener('hashchange', () => readHash(true));
    // El historial de la pestaña mantiene los resultados sin exponer la búsqueda en la URL.
    function rememberView(card = null, url) {
      const guideView = {
        input: query.value, topic, zone, onlySaved, onlyNew, limit,
        list: container.classList.contains('list'), card
      };
      history.replaceState({...history.state, guideView}, '', url);
    }
    container.addEventListener('click', event => {
      const link = event.target.closest('.card-link');
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
      rememberView(link.getAttribute('href'));
    });
    function restore() {
      const view = history.state?.guideView;
      if (!view) return readHash(true);
      ({topic,zone,onlySaved,onlyNew,limit} = view);
      query.value = view.input;
      changeLayout(view.list ? 'list' : 'grid');
      showResults();
      const selected = cards.find(c => c.link.getAttribute('href') === view.card);
      if (selected && !selected.element.hidden) requestAnimationFrame(() => {
        selected.link.focus({preventScroll:true});
        selected.element.scrollIntoView({block:'center'});
      });
    }
    restore();
    window.addEventListener('pageshow', e => {
      if (!e.persisted && history.state?.guideView) restore();
    });
  }

  const review = all('.review-nav');
  if (review.length) {
    const back = one('[data-review-index]',review[0]).getAttribute('href');
    function showReview() {
      const open = location.hash === '#revision';
      review.forEach(nav => { nav.hidden = !open; });
      all('.reading .back').forEach(link => {
        link.href = open ? back : '/tramites/#guias';
        link.textContent = open ? 'Volver a la selección' : 'Todas las guías';
      });
    }
    one('.foot a').addEventListener('click', e => {
      if (location.hash === '#revision') {
        e.preventDefault();
        window.scrollTo(0,0);
        one('.toolbar .back').focus({preventScroll:true});
      }
    });
    window.addEventListener('hashchange',showReview);
    showReview();
  }
  const checklist = one('.checklist');
  if (checklist) {
    const boxes = all('input[type=checkbox]', checklist);
    const refresh = () => {
      const done = boxes.filter(box => box.checked).length;
      one('progress', checklist).value = done;
      one('output', checklist).textContent = done + ' de ' + boxes.length;
    };
    checklist.addEventListener('change', refresh);
    window.addEventListener('pageshow', refresh);
    refresh();
    one('[data-copy]').addEventListener('click', async () => {
      const url = location.origin + location.pathname;
      try {
        await navigator.clipboard.writeText(url);
        announce('Enlace de la guía copiado');
      } catch (_) {
        window.prompt('Copie el enlace de la guía', url);
      }
    });
    one('[data-print]').addEventListener('click', () => window.print());
    let collapsed = [];
    window.addEventListener('beforeprint', () => {
      collapsed = all('details:not([open])');
      collapsed.forEach(d => { d.open = true; });
    });
    window.addEventListener('afterprint', () => {
      collapsed.forEach(d => { d.open = false; });
    });
  }

  const video = one('#sigim');
  if (video) {
    const start = one('.start');
    const buttons = all('[data-second]');
    let target = null;
    function sync() {
      const time = video.currentTime;
      buttons.forEach((button, index) => {
        const next = buttons[index+1];
        pressed(button, time >= +button.dataset.second && (!next || time < +next.dataset.second));
      });
    }
    function failed() {
      start.hidden = true;
      one('.video-fallback').hidden = false;
    }
    function playAt(second) {
      if (Number.isFinite(second)) {
        if (video.readyState > 0) video.currentTime = second;
        else target = second;
      }
      video.play().catch(err => {
        if (err.name === 'NotSupportedError') failed();
        else if (err.name !== 'AbortError') announce('Use el botón de reproducción del video.');
      });
    }
    video.addEventListener('loadedmetadata', () => {
      if (target !== null) video.currentTime = target;
      target = null;
    });
    video.addEventListener('play', () => {
      start.hidden = true;
      const rect = video.getBoundingClientRect();
      if (rect.bottom > window.innerHeight || rect.top < 0) {
        video.scrollIntoView({block:'center'});
      }
    });
    video.addEventListener('ended', () => { start.hidden = false; });
    video.addEventListener('timeupdate', sync);
    video.addEventListener('error', failed);
    one('source', video).addEventListener('error', failed);
    start.addEventListener('click', () => playAt(video.ended ? 0 : target));
    buttons.forEach(button => button.addEventListener('click', () => {
      if (window.matchMedia('(max-width: 740px)').matches) video.scrollIntoView({block:'center'});
      playAt(+button.dataset.second);
    }));
    const segment = new URLSearchParams(location.search).get('t');
    if (segment && buttons.some(b => b.dataset.second === segment)) {
      target = +segment;
      video.preload = 'metadata';
    }
  }
  document.documentElement.classList.add('ready');
})();
