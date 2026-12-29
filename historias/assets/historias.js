(() => {
  'use strict';
  const $ = (query, root = document) => root.querySelector(query);
  const $$ = (query, root = document) => [...root.querySelectorAll(query)];
  const fragment = selector => $(selector).content.firstElementChild.cloneNode(true);
  const icon = (name, solid = false) =>
    `<svg class="icon${solid ? ' solid' : ''}" aria-hidden="true"><use href="#${name}"/></svg>`;
  const pad = n => String(n).padStart(3, '0');
  const plain = text => text.replace(/<[^>]+>/g,'');
  const normalize = str => str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const base = '/historias/';
  const pathFor = (story,read = false) => story ? base + story.slug + '/' + (read ? '#articulo' : '') : base;
  const stories = window.HISTORIAS;
  let original = document.querySelector('[data-start]');
  const firstReader = document.querySelector('#reader article');
  const documents = new Map(), pending = new Map();
  if (original) documents.set(+original.dataset.start, firstReader.innerHTML);
  const rootTitle = 'Historias jurídicas en video | Cárdenas y Asociados';
  const homeDescription = 'Videos y artículos sobre alimentos, divorcio, sucesiones, trabajo y salud en Argentina. Asesoría jurídica arancelada con coordinación previa por WhatsApp.';
  const homeGraph = {"@context":"https://schema.org","@graph":[{"@type":"CollectionPage","name":"Historias · Cárdenas y Asociados","url":"https://www.cardenasyasociados.com.ar/historias/","publisher":{"@type":"Organization","name":"Estudio Jurídico Cárdenas y Asociados","url":"https://www.cardenasyasociados.com.ar/"},"description":"Videos y artículos sobre alimentos, divorcio, sucesiones, trabajo y salud en Argentina. Asesoría jurídica arancelada con coordinación previa por WhatsApp.","inLanguage":"es-AR"}]};
  function updateStoryGraph(story, url) {
    const id = String(story?.id || 0);
    let tag = $('script[type="application/ld+json"][data-page]');
    if (tag?.dataset.page === id) return;
    let graph = homeGraph;
    if (story) {
      const collection = homeGraph['@graph'][0];
      const {publisher, inLanguage} = collection;
      const name = story.ldName || plain(story.title);
      const description = story.description;
      const uploadDate = story.uploadDate || story.published;
      const image = [new URL(story.image, collection.url).href];
      const videoId = url + '#video';
      const page = {'@type':'WebPage', '@id':url + '#pagina', url, name:story.seoTitle, description,
        inLanguage, mainEntity:{'@id':videoId}, hasPart:{'@id':url + '#articulo'}};
      graph = {
        '@context': homeGraph['@context'],
        '@graph': [
          {'@type':'VideoObject', '@id':videoId, name, description:story.videoDescription || description, thumbnailUrl:image,
            contentUrl:new URL(story.video, collection.url).href, uploadDate,
            duration:story.duration, inLanguage, publisher, url, encodingFormat:'video/mp4',
            isAccessibleForFree:true, mainEntityOfPage:page},
          {'@type':'Article', '@id':url + '#articulo', isPartOf:{'@id':page['@id']}, url,
            headline:name, image:new URL(story.shareImage, collection.url).href,
            datePublished:story.published, dateModified:story.modified, inLanguage, description,
            articleSection:story.category, author:publisher, publisher, video:{'@id':videoId}},
          {'@type':'BreadcrumbList', itemListElement:[
            {'@type':'ListItem', position:1, name:'Historias', item:collection.url},
            {'@type':'ListItem', position:2, name, item:url}
          ]}
        ]
      };
    }
    if (!tag) {
      tag = document.createElement('script');
      tag.type = 'application/ld+json';
    }
    tag.dataset.page = id;
    tag.textContent = JSON.stringify(graph).replace(/</g, '\\u003c');
    if (!tag.isConnected) document.head.append(tag);
  }
  function updateMeta(story) {
    const title = story ? story.seoTitle || plain(story.title) : rootTitle;
    const description = story ? story.description : homeDescription;
    const url = 'https://www.cardenasyasociados.com.ar' + pathFor(story);
    document.title = title;
    $('link[rel=canonical]').href = url;
    $('meta[name=description]').content = description;
    $('meta[property="og:url"]').content = url;
    $('meta[property="og:type"]').content = story ? 'video.other' : 'website';
    $('meta[property="og:title"]').content = title;
    $('meta[property="og:description"]').content = description;
    const picture = new URL(story ? story.shareImage : stories[0].image, homeGraph['@graph'][0].url).href;
    const alt = story ? (story.ldName || plain(story.title)) : rootTitle;
    const setEntry = (prop, key, value) => {
      let entry = document.head.querySelector('meta['+prop+'="'+key+'"]');
      if (!value) {
        entry?.remove();
        return;
      }
      if (!entry) {
        entry = document.createElement('meta');
        entry.setAttribute(prop, key);
        document.head.appendChild(entry);
      }
      entry.content = String(value);
    };
    const info = {image:picture, 'image:alt':alt, 'image:width':story ? 1200 : 450,
      'image:height':story ? 630 : 800, 'image:type':story ? 'image/jpeg' : 'image/webp'};
    for (const [key,value] of Object.entries(info)) setEntry('property', 'og:'+key, value);
    for (const [key,value] of Object.entries({title,description,image:picture,'image:alt':alt})) {
      setEntry('name', 'twitter:'+key, value);
    }
    const media = story && new URL(story.video, url).href;
    setEntry('property','og:video',media);
    setEntry('property','og:video:secure_url',media);
    setEntry('property','og:video:type',media && 'video/mp4');
    updateStoryGraph(story, url);
  }
  function loadText(story) {
    if (documents.has(story.id)) return Promise.resolve(documents.get(story.id));
    const name = story.file;
    if (!pending.has(name)) pending.set(name,
      fetch(name).then(response => {
        if (!response.ok) throw Error('Artículo no disponible');
        return response.json();
      }).then(group => {
        for (const [key, html] of Object.entries(group)) documents.set(+key, html);
      }).finally(() => pending.delete(name)));
    return pending.get(name).then(() => documents.get(story.id));
  }
  const bySlug = new Map(stories.map(s => [s.slug,s]));
  const searchIndex = new Map(stories.map(s => [s, normalize(
    `Historias-${pad(s.id)} ${s.voice || ''} ${s.category} ${plain(s.title)} ${s.seoTitle} ${s.description} ${s.videoDescription || ''} ${s.deck} ${s.keywords}`
  )]));
  const home = $('#home'), feed = $('.feed'), gallery = $('#gallery'), reader = $('#reader');
  const consult = $('#consult'), share = $('#share'), form = $('#consult form');
  const player = $('#player'), film = $('video'), tap = $('.surface'), indicator = $('.big-play');
  const sound = document.createElement('button'), hint = document.createElement('button');
  sound.className = 'story-sound';
  sound.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M11 4 5.5 9H2.8v6h2.7l5.5 5z"/>
    <path class="waves" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5a9 9 0 0 1 0 14"/>
    <path class="cross" d="m16 9 5.5 6m0-6L16 15"/></svg>`;
  hint.className = 'swipe-hint';
  hint.hidden = true;
  hint.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12 7-7 7 7"/><path opacity=".65" d="m5 19 7-7 7 7"/></svg>
    <span class="swipe-label">Deslizá para ver más</span><span class="wheel-label">Más historias</span>`;
  player.append(hint,sound);
  const desktop = matchMedia('(min-width: 820px), (orientation: landscape)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey = 'cya.historias.guardadas.v1';
  const state = new Map();
  let saved = new Set(), active = null, index = -1, list = stories, sections = [];
  let onlySaved = false, topic = '', limit = 12, matches = [], lastGrid = gallery.dataset.initial, gridY = 0;
  let noticeTimer, frame, sourceVersion = 0, playAttempt = 0;
  const minVisible = .8, swipePixels = 5;
  let changingStory = false, lastTop = 0, touchStart = null, dragged = false;
  let soundOff = false, hintTimer, hintShown = false;
  try {
    saved = new Set(JSON.parse(localStorage.getItem(storageKey) || '[]').filter(s => bySlug.has(s)));
  } catch { /* El almacenamiento puede no estar disponible en una vista privada. */ }

  function message(text) {
    clearTimeout(noticeTimer);
    const el = $('#notice');
    ($('.prompt[open]') || (reader.open && !desktop.matches ? reader : document.body)).append(el);
    el.textContent = text;
    noticeTimer = setTimeout(() => { el.textContent = ''; }, 2450);
  }

  function markSaved(root = document) {
    $('.saved-count').hidden = !saved.size;
    $('.saved-count').textContent = saved.size;
    $$('.save',root).forEach(btn => {
      const s = bySlug.get(btn.dataset.slug);
      const selected = saved.has(s.slug);
      btn.setAttribute('aria-pressed',selected);
      const title = selected ? 'Quitar de guardadas' : 'Guardar historia';
      btn.setAttribute('aria-label',btn.closest('.card') ? title + ' · ' + plain(s.title) : title);
      if ($('span',btn)) $('span',btn).textContent = selected ? 'Guardada' : 'Guardar';
    });
  }

  function toggleSaved(slug) {
    const was = saved.has(slug);
    if (was) saved.delete(slug);
    else saved.add(slug);
    let persistent = true;
    try { localStorage.setItem(storageKey, JSON.stringify([...saved])); }
    catch { persistent = false; }
    markSaved();
    if (onlySaved && !home.hidden) showCards();
    message(was ? 'Se quitó de guardadas' : persistent ? 'Historia guardada en este dispositivo' : 'Guardada para esta visita');
  }

  // La portada conserva la búsqueda y la posición al volver de un episodio.
  const topics = ['Alimentos','Divorcio','Crianza','Comunicación','Violencia','Sucesiones','Laboral',
    'Filiación','Patrimonio','Viajes','Consumo','Salud','Privacidad','ARCA','Contravenciones','Concursos y quiebras']
    .filter(name => stories.some(s => s.category === name));
  const subjects = $('.subjects'), query = $('#query');
  subjects.innerHTML = ['', ...topics.slice(0,7)].map(name =>
    `<button data-topic="${name}">${name || 'Todas'}</button>`).join('');
  const topicsToggle = $('#more-topics'), menu = $('#topic-list');
  // En una pantalla angosta también se ofrecen las opciones que quedaron fuera de la fila.
  const options = ['',...topics];
  menu.innerHTML = options.map(name => `<button role="menuitemradio" tabindex="-1" data-choice="${name}">
    <span>${name || 'Todos los temas'}</span>${icon('Check')}</button>`).join('');
  function closeTopics(restore = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    topicsToggle.setAttribute('aria-expanded','false');
    if (restore) topicsToggle.focus({preventScroll:true});
  }
  function placeTopics() {
    if (menu.hidden) return;
    const r = topicsToggle.getBoundingClientRect();
    const below = innerHeight - r.bottom - 18;
    const above = r.top - 18;
    const upwards = below < 215 && above > below;
    Object.assign(menu.style, {
      left: Math.min(innerWidth - menu.offsetWidth - 14, Math.max(14, r.right - menu.offsetWidth)) + 'px',
      top: upwards ? 'auto' : r.bottom + 7 + 'px',
      bottom: upwards ? innerHeight - r.top + 7 + 'px' : 'auto',
      maxHeight: Math.max(105,upwards ? above : below) + 'px'
    });
  }
  function openTopics() {
    const overflow = subjects.scrollWidth > subjects.clientWidth + 1;
    $$('[data-choice]',menu).forEach(btn => {
      btn.hidden = !overflow && topics.slice(0,7).includes(btn.dataset.choice);
    });
    menu.hidden = false;
    topicsToggle.setAttribute('aria-expanded','true');
    placeTopics();
    const selected = $('[aria-checked=true]:not([hidden])',menu) || $('button',menu);
    selected.focus({preventScroll:true});
    menu.scrollTop = Math.max(0, selected.offsetTop - menu.clientHeight / 2);
  }
  topicsToggle.onclick = () => menu.hidden ? openTopics() : closeTopics(true);
  topicsToggle.onkeydown = e => {
    if (['ArrowDown','ArrowUp'].includes(e.key)) {e.preventDefault();openTopics();}
  };
  menu.onclick = e => {
    const choice = e.target.closest('[data-choice]');
    if (choice) {closeTopics(true);filter(choice.dataset.choice);}
  };
  menu.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); closeTopics(true); return; }
    if (e.key === 'Tab') { closeTopics(true); return; }
    const buttons = $$('button:not([hidden])',menu), n = buttons.indexOf(document.activeElement);
    const indices = {ArrowUp:n-1, ArrowDown:n+1, Home:0, End:buttons.length-1};
    if (Object.hasOwn(indices,e.key)) {
      e.preventDefault();
      buttons[(indices[e.key]+buttons.length)%buttons.length].focus();
    }
  };
  function dismissMenu(e) {
    if (!menu.contains(e.target) && !topicsToggle.contains(e.target)) closeTopics();
  }
  document.addEventListener('pointerdown',dismissMenu);
  document.addEventListener('focusin',dismissMenu);
  home.addEventListener('scroll',()=>closeTopics(),{passive:true});
  window.addEventListener('resize',placeTopics);
  function filter(name) {
    topic = name;
    limit = 12;
    home.scrollTop = 0;
    showCards();
  }
  subjects.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (btn) filter(btn.dataset.topic);
  });
  query.oninput = () => filter(topic);

  function showCards() {
    const terms = normalize(query.value).split(/\s+/);
    matches = stories.filter(s => (!onlySaved || saved.has(s.slug)) &&
      (!topic || topic === s.category) && terms.every(t => searchIndex.get(s).includes(t)));
    $$('[data-topic]').forEach(btn => btn.setAttribute('aria-pressed',topic === btn.dataset.topic));
    const chosenTab = $('[data-topic][aria-pressed=true]',subjects);
    if (chosenTab) {
      const offset = chosenTab.getBoundingClientRect().left - subjects.getBoundingClientRect().left;
      if (offset < 0 || offset + chosenTab.offsetWidth > subjects.clientWidth - 18)
        subjects.scrollLeft += offset - (subjects.clientWidth - chosenTab.offsetWidth) / 2;
    }
    const extra = topicsToggle;
    if (extra) {
      const chosen = topics.slice(7).includes(topic);
      $('span',extra).textContent = chosen ? topic : 'Más temas';
      $$('[data-choice]',menu).forEach(b => b.setAttribute('aria-checked', b.dataset.choice === topic));
      extra.classList.toggle('chosen',chosen);
    }
    $('#total').textContent = matches.length + (matches.length === 1 ? ' historia' : ' historias');
    const directory = $('.directory');
    if (directory) directory.hidden = onlySaved || !!topic || !!query.value.trim();
    const nothingSaved = onlySaved && !saved.size;
    $('.empty').hidden = !!matches.length;
    $('.empty h2').textContent = nothingSaved ? 'Sus historias guardadas' : 'Sin resultados';
    $('.empty p').textContent = nothingSaved
      ? 'Use el marcador de una historia para volver a encontrarla en este dispositivo.'
      : 'Pruebe con otro nombre o tema.';
    $('#more').hidden = matches.length <= limit;
    const ids = matches.slice(0,limit).map(s => s.id).join(',');
    if (ids !== lastGrid) {
      lastGrid = ids;
      gallery.innerHTML = matches.slice(0,limit).map(s => `
        <div class="card">
          <a href="${pathFor(s)}" data-route>
            <div class="still"><img alt="" loading="lazy" decoding="async" width="450" height="385" srcset="${s.small} 270w, ${s.cover} 450w" sizes="(max-width:649px) 45vw, (min-width:1300px) 370px, 29vw" src="${s.cover}"><i>${icon('Play',true)}</i></div>
            <span class="category">${s.category}</span>
            <h2>${plain(s.title)}</h2>
          </a>
          <div class="cover-end"><button class="save" data-slug="${s.slug}">${icon('Bookmark')}</button></div>
        </div>`).join('');
    }
    markSaved();
  }
  $('#more').onclick = () => {
    const next = limit;
    limit += 12;
    showCards();
    $$('a',gallery)[next]?.focus({preventScroll:true});
  };

  function showHome(mode,reset) {
    if (active) release();
    clearAhead();
    feed.replaceChildren();
    sections = [];
    singleEntry = false;
    feed.removeEventListener("wheel", firstWheel);
    active = null;
    index = -1;
    feed.hidden = true;
    home.hidden = false;
    $('#position').textContent = '';
    updateMeta(null);
    if (mode) document.title = 'Guardadas · Historias';
    if ($('#home-title').tagName !== 'H1') {
      const title = document.createElement('h1');
      title.id = 'home-title';
      $('#home-title').replaceWith(title);
    }
    $('#home-title').innerHTML = mode ? 'Historias <em>guardadas</em>' : 'Todas las <em>historias</em>';
    if (mode !== onlySaved || reset) {
      query.value = '';
      topic = '';
      limit = 12;
      gridY = 0;
      subjects.scrollLeft = 0;
    }
    onlySaved = mode;
    $('.bar [data-open="' + (mode ? 'saved' : 'all') + '"]').setAttribute('aria-current','page');
    showCards();
    home.scrollTop = gridY;
    home.focus({preventScroll:true});
  }

  // Una URL directa arranca con el video ya presente en el HTML, sin moverlo
  // ni colocar títulos de otros episodios por delante del contenido principal.
  let singleEntry = false;
  function setList(sequence) {
    if (sequence.length === sections.length && sequence.every((s,n) => s === list[n])) return;
    list = [...sequence];
    const initial = original ? list.findIndex(s => s.id === +original.dataset.start) : -1;
    singleEntry = initial >= 0;
    sections = [];
    if (singleEntry) {
      sections[initial] = original;
      feed.addEventListener('wheel',firstWheel,{passive:false});
    } else {
      sections = list.map(anchor);
      feed.replaceChildren(...sections);
    }
    original = null;
  }

  function anchor(s) {
    const section = document.createElement('section');
    section.className = 'story';
    section.setAttribute('aria-labelledby','story-' + s.id);
    section.inert = true;
    section.setAttribute('aria-hidden','true');
    return section;
  }

  // Incorporar los puntos de desplazamiento al empezar a navegar. El nodo
  // del reproductor se conserva para que el primer gesto mantenga el audio.
  function enableSequence() {
    if (!singleEntry || !active) return;
    singleEntry = false;
    feed.removeEventListener('wheel',firstWheel);
    const current = sections[index];
    sections = list.map((s,n) => n === index ? current : anchor(s));
    feed.prepend(...sections.slice(0,index));
    feed.append(...sections.slice(index+1));
    mount(index-1);
    mount(index+1);
    align();
  }

  function toolsFor(s) {
    const group = fragment('#utilities');
    $('.save',group).dataset.slug = s.slug;
    return group;
  }
  function mount(n) {
    const el = sections[n], s = list[n];
    if (!el || $('.pager',el)) return;
    const stage = el.firstElementChild || fragment('#stage'), copy = $('.copy',stage);
    const categoryIcon = {Divorcio:'llave',Patrimonio:'llave',Sucesiones:'llave',
      Alimentos:'calendario',Laboral:'calendario',Viajes:'calendario',ARCA:'calendario'};
    $('.cinema',stage).style.setProperty('--poster',`url("${new URL(s.image,document.baseURI).href}")`);
    $('.topic use',copy).setAttribute('href','#' + (categoryIcon[s.category] || 'dialogo'));
    $('.category',copy).textContent = s.category;
    $('.time',copy).textContent = s.minutes + ' min de lectura';
    const title = $('.story-title',copy);
    title.id = 'story-' + s.id;
    title.innerHTML = s.title;
    const emph = $('em',title);
    if (emph && emph.textContent.length > 11) emph.classList.add('multi');
    copy.classList.toggle('long',title.textContent.length > 51);
    $('.deck',copy).textContent = s.deck;
    $('.read',copy).href = pathFor(s,true);
    $('.read',copy).dataset.route = '';
    const pager = fragment('#pager');
    $('.ordinal',pager).innerHTML = `<b>${n+1}</b><i>/</i>${list.length}`;
    $('.prev',pager).disabled = n === 0;
    $('.next',pager).disabled = n === list.length-1;
    if (list.length === 1) pager.hidden = true;
    copy.append(toolsFor(s),pager);
    if (!stage.parentNode) el.append(stage);
  }

  // Un único recurso por adelantado. No se compite con el arranque de la historia actual.
  let ahead, aheadTimer, currentObject, textTimer;
  function clearAhead() {
    clearTimeout(aheadTimer);
    if (ahead) {
      ahead.controller.abort();
      if (ahead.url) URL.revokeObjectURL(ahead.url);
      ahead = null;
    }
  }
  function mayPrefetch() {
    const network = navigator.connection;
    return !network?.saveData && !/2g|3g/.test(network?.effectiveType || '') &&
      !(network?.downlink > 0 && network.downlink < 2) && document.visibilityState === 'visible';
  }
  function scheduleNext() {
    clearTimeout(aheadTimer);
    const current = active;
    const next = list[index+1];
    if (!next || ahead || !mayPrefetch()) return;
    aheadTimer = setTimeout(async function warm() {
      if (active !== current || ahead || !canPlay() || film.paused || !mayPrefetch()) return;
      const buffered = film.buffered;
      if (!buffered.length || buffered.end(buffered.length-1) < Math.min(film.duration - .15,film.currentTime + 3)) {
        aheadTimer = setTimeout(warm,950);
        return;
      }
      const slot = {target:next,controller:new AbortController()};
      ahead = slot;
      try {
        const response = await fetch(next.video,{priority:'low',signal:slot.controller.signal});
        if (!response.ok || !response.headers.get('content-type')?.startsWith('video/')) throw Error('Sin video');
        const blob = await response.blob();
        if (ahead === slot) slot.url = URL.createObjectURL(blob);
      } catch { if (ahead === slot) clearAhead(); }
    },1500);
  }
  function takeSource(s) {
    const url = ahead?.target === s && ahead.url;
    if (url) { currentObject = url; ahead = null; }
    clearAhead();
    return url || s.video;
  }
  function releaseObject() {
    if (currentObject) URL.revokeObjectURL(currentObject);
    currentObject = null;
  }
  navigator.connection?.addEventListener?.('change',()=>{ if (!mayPrefetch()) clearAhead(); });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) clearAhead(); });

  function canPlay() {
    return active && !changingStory && !document.hidden && !consult.open && !share.open && (!reader.open || desktop.matches);
  }
  const playback = () => state.get(active);
  function progress() {
    cancelAnimationFrame(frame);
    const fraction = film.duration ? film.currentTime / film.duration : 0;
    $('.progress i').style.transform = `scaleX(${fraction})`;
    if (!film.paused && active) frame = requestAnimationFrame(progress);
  }
  function surface(action, text = '') {
    tap.setAttribute('aria-label',action);
    indicator.hidden = action === 'Pausar' || action === 'Cargando';
    $('span',indicator).textContent = text;
  }
  // La pista se anima sobre el video sin desplazar el contenido ni tocar el audio.
  function hideHint() {
    clearTimeout(hintTimer);
    hint.hidden = true;
  }
  function showHint() {
    if (hintShown || reader.open || list.length < 2) return;
    hintShown = true;
    const back = index === list.length - 1;
    hint.classList.toggle('back',back);
    hint.setAttribute('aria-label',back ? 'Ver la historia anterior' : 'Ver la historia siguiente');
    hint.hidden = false;
    hintTimer = setTimeout(() => {
      if (!hint.matches(':focus-visible')) hideHint();
    },5000);
  }
  hint.onblur = hideHint;
  hint.onclick = () => go(index + (index === list.length - 1 ? -1 : 1));

  // El silencio durante un gesto no modifica la elección de sonido de la visita.
  function setSoundOff(off) {
    soundOff = off;
    film.muted = off;
    sound.classList.toggle('muted',off);
    sound.setAttribute('aria-label',off ? 'Activar sonido' : 'Silenciar');
    sound.title = sound.getAttribute('aria-label');
  }
  setSoundOff(false);
  sound.onclick = () => {
    if (!canPlay()) return;
    setSoundOff(!soundOff);
    if (film.paused && !playback().paused) sync();
  };
  film.addEventListener('playing',() => {
    if (!canPlay() || playback().paused) return film.pause();
    surface('Pausar');
    showHint();
    progress();
    scheduleNext();
  });
  film.addEventListener('pause',() => {
    if (!active || !film.paused) return;
    progress();
    if (canPlay() && !film.error) surface('Reanudar');
  });
  film.addEventListener('error',() => {
    if (!active || !film.error) return;
    if (currentObject) {
      film.src = active.video;
      releaseObject();
      sync();
    } else surface('Reintentar','Reintentar video');
  });
  function suspend() {
    ++playAttempt;
    hideHint();
    film.pause();
    cancelAnimationFrame(frame);
  }
  // Una pausa por desplazamiento no cambia la pausa elegida por el usuario.
  function pauseForScroll() {
    if (changingStory) return;
    changingStory = true;
    film.muted = true;
    suspend();
  }
  function resumeAfterScroll() {
    if (!changingStory) return;
    changingStory = false;
    sync();
  }
  function sync() {
    if (!canPlay()) return suspend();
    if (playback().paused) return surface('Reanudar');
    if (!film.paused) {
      if (film.readyState >= 2) showHint();
      return;
    }
    const attempt = ++playAttempt;
    film.muted = soundOff;
    surface('Cargando');
    film.play().catch(err => {
      if (attempt !== playAttempt || !canPlay()) return;
      if (err.name !== 'NotAllowedError') return surface('Reintentar','Reintentar video');
      // En enlaces directos el navegador puede permitir solo el inicio sin sonido.
      if (soundOff) return surface('Iniciar video');
      setSoundOff(true);
      sync();
    });
  }
  function toggleFilm() {
    if (!canPlay()) return;
    const current = playback();
    if (!film.paused) {
      current.paused = true;
      suspend();
      return surface('Reanudar');
    }
    current.paused = false;
    if (film.error) film.load();
    sync();
  }
  tap.onclick = toggleFilm;
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',suspend);
  window.addEventListener('pageshow',sync);

  function release() {
    const previous = playback();
    ++sourceVersion;
    if (film.readyState) previous.time = film.currentTime;
    suspend();
    clearTimeout(textTimer);
    film.onloadedmetadata = null;
    film.removeAttribute('src');
    film.load();
    releaseObject();
    player.hidden = true;
    document.body.append(player);
  }
  function select(n) {
    if (!list[n]) return;
    if (active) enableSequence();
    if (active) {
      release();
      sections[index].inert = true;
      sections[index].setAttribute('aria-hidden','true');
      // Solo estas tres secciones podían estar montadas antes del cambio.
      for (const j of [index-1,index,index+1]) {
        if (Math.abs(n-j) > 1) sections[j]?.replaceChildren();
      }
    }
    active = list[n];
    index = n;
    sections[n].inert = false;
    sections[n].setAttribute('aria-hidden','false');
    (singleEntry ? [n] : [n,n-1,n+1]).forEach(j => {
      mount(j);
      if (!sections[j]) return;
      const heading = $('.story-title',sections[j]), tag = n===j ? 'H1' : 'H2';
      if (heading.tagName !== tag) {
        const updated = document.createElement(tag);
        updated.className = heading.className;
        updated.id = heading.id;
        updated.innerHTML = heading.innerHTML;
        heading.replaceWith(updated);
      }
    });
    const cinema = $('.cinema',sections[n]);
    if (player.parentNode !== cinema) cinema.append(player);
    player.hidden = false;
    if (film.getAttribute('poster') !== active.image) film.poster = active.image;
    film.setAttribute('aria-label',plain(active.title) + ' Video subtitulado.');
    if (!state.has(active)) state.set(active,{paused:false,time:0});
    const local = playback(), version = sourceVersion;
    film.onloadedmetadata = () => {
      if (version !== sourceVersion) return;
      if (local.time > 0) film.currentTime = Math.min(local.time,film.duration - .05);
      progress();
    };
    const source = takeSource(active);
    if (film.getAttribute('src') !== source) film.src = source;
    $('.progress i').style.transform = 'scaleX(0)';
    surface('Cargando');
    updateMeta(active);
    const story = active;
    const existing = documents.get(story.id);
    if (firstReader.dataset.article !== String(story.id)) {
      firstReader.innerHTML = existing || '';
      firstReader.dataset.article = String(story.id);
    }
    if (!existing) textTimer = setTimeout(() => {
      loadText(story).then(html => {
        if (story === active && !reader.open) firstReader.innerHTML = html;
      }).catch(()=>{});
    },240);
    $('#position').textContent = `Historia ${n+1} de ${list.length}. ${plain(active.title)}`;
    markSaved(feed);
  }

  // El lector ocupa la segunda columna en escritorio y es una hoja modal en celular.
  function openReader() {
    if (reader.open) return;
    hideHint();
    const section = sections[index];
    $('.reader-tools').replaceChildren(toolsFor(active));
    $('#article-head').replaceChildren($('.copy .meta',section).cloneNode(true));
    $('#article-title').textContent = plain(active.title);
    const story = active;
    const html = documents.get(story.id);
    if (!html) {
      firstReader.innerHTML = '<p role="status">Cargando artículo…</p>';
      loadText(story).then(content => {
        if (story === active) firstReader.innerHTML = content;
      }).catch(() => {
        if (story === active) firstReader.innerHTML = `<p>No se pudo cargar el texto. <a class="fallback-link" href="${pathFor(story,true)}">Volver a abrir el artículo</a></p>`;
      });
    } else if (!firstReader.querySelector('p.answer')) firstReader.innerHTML = html;
    placeReader();
    $('.pages').scrollTop = 0;
    markSaved();
  }

  function placeReader() {
    const stage = $('.stage',sections[index]);
    const scroll = $('.pages').scrollTop;
    if (reader.open) reader.close();
    resetPull();
    $('.copy',stage).hidden = desktop.matches;
    if (desktop.matches) {
      stage.append(reader);
      reader.show();
    } else {
      document.body.append(reader);
      reader.showModal();
    }
    $('.pages').scrollTop = scroll;
    sync();
  }
  function hideReader() {
    if (!reader.open) return;
    resetPull();
    reader.close();
    document.body.append(reader);
    const copy = $('.copy', sections[index]);
    copy.hidden = false;
    if (desktop.matches) {
      copy.classList.add('returning');
      copy.onanimationend = () => copy.classList.remove('returning');
    }
    $('.read',copy).focus({preventScroll:true});
  }

  function align() {
    if (!active || !feed.clientHeight) return;
    feed.scrollTop = sections[index].offsetTop;
    lastTop = feed.scrollTop;
    resumeAfterScroll();
  }
  desktop.addEventListener('change',() => {
    if (reader.open && !$('.prompt[open]')) placeReader();
    align();
  });
  new ResizeObserver(align).observe(feed);

  // El gesto solo toma el control al bajar desde el inicio del texto o desde la cabecera.
  let pull = null, returning = 0;
  const scrollBox = $('.pages',reader);
  const grip = $('.dialog-top',reader);
  function resetPull() {
    pull = null;
    clearTimeout(returning);
    reader.classList.remove('pulling','settle');
    reader.style.removeProperty('--pull');
    reader.style.removeProperty('--dimness');
  }
  function startPull(event,x,y,handle) {
    if (desktop.matches || !reader.open || $('.prompt[open]') || event.target.closest('button,a,input') ||
        (!handle && scrollBox.scrollTop > 1) || window.getSelection()?.type === 'Range') return;
    resetPull();
    pull = {x,y,t:performance.now(),dy:0,handle};
  }
  function movePull(x,y,event) {
    if (!pull) return;
    const dy=y-pull.y, dx=x-pull.x;
    if (!pull.dy && Math.max(Math.abs(dx),Math.abs(dy)) < 6) return;
    if (!pull.dy && (dy<=0 || Math.abs(dx) > dy || (!pull.handle && scrollBox.scrollTop > 1))) return resetPull();
    if (event.cancelable) event.preventDefault();
    pull.dy=Math.max(0,dy);
    reader.classList.add('pulling');
    reader.style.setProperty('--pull',Math.round(pull.dy*.89)+'px');
    reader.style.setProperty('--dimness',Math.max(.12,.64-pull.dy/innerHeight));
  }
  function finishPull(cancelled) {
    if (!pull || !pull.dy) return resetPull();
    const close = !cancelled && (pull.dy>Math.min(124,reader.clientHeight*.17) ||
      (pull.dy>52 && pull.dy/(performance.now()-pull.t)>.48));
    pull = null;
    reader.classList.replace('pulling','settle');
    reader.style.setProperty('--pull',close ? '105%' : '0px');
    reader.style.setProperty('--dimness',close ? 0 : .64);
    returning = setTimeout(() => {
      resetPull();
      if (close && reader.open) closeReader();
    },reduced.matches ? 0 : 185);
  }
  scrollBox.addEventListener('touchstart',e => {
    if (e.touches.length !== 1) return resetPull();
    const p=e.touches[0];
    startPull(e,p.clientX,p.clientY,false);
  },{passive:true});
  scrollBox.addEventListener('touchmove',e => {
    if (e.touches.length !== 1) return resetPull();
    const p=e.touches[0];
    movePull(p.clientX,p.clientY,e);
  },{passive:false});
  scrollBox.addEventListener('touchend',()=>finishPull(false),{passive:true});
  scrollBox.addEventListener('touchcancel',()=>finishPull(true),{passive:true});
  grip.addEventListener('pointerdown',e=>{
    if (e.button!==0 || !e.isPrimary) return;
    startPull(e,e.clientX,e.clientY,true);
    if (pull) grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointermove',e=>{ if (pull?.handle) movePull(e.clientX,e.clientY,e); });
  grip.addEventListener('pointerup',()=>{ if (pull?.handle) finishPull(false); });
  grip.addEventListener('pointercancel',()=>{ if (pull?.handle) finishPull(true); });

  function route(reset = false) {
    closeTopics();
    changingStory = false;
    touchStart = null;
    let slug = location.pathname.slice(base.length).split('/')[0];
    const [legacy, previous] = location.hash.slice(1).split('/');
    if (!slug && bySlug.has(legacy)) {
      slug = legacy;
      history.replaceState(null,'',pathFor(bySlug.get(slug),previous==='articulo'));
    }
    const target = bySlug.get(slug);
    const reading = location.hash === '#articulo' && !!target;
    $$('nav [aria-current]').forEach(btn => btn.removeAttribute('aria-current'));
    $$('.prompt[open]').forEach(d => d.close());
    if (reader.open && (!reading || target !== active)) hideReader();
    if (!target) return showHome(legacy === 'guardadas',reset);
    if (!home.hidden) {
      gridY = home.scrollTop;
      home.hidden = true;
      setList(matches.includes(target) ? matches : stories);
    } else if (!list.includes(target) || !sections.length) {
      if (active) { release(); active = null; }
      setList(stories);
    }
    feed.hidden = false;
    if (target !== active) {
      select(list.indexOf(target));
      feed.focus({preventScroll:true});
    }
    align();
    if (reading) openReader();
    else sync();
  }

  // Una entrada por selección, sin añadir al historial cada movimiento vertical.
  function navigate(url,reset = false) {
    const dest = new URL(url,location.href);
    if (location.href !== dest.href) {
      const fromStory = active && dest.pathname + dest.hash === pathFor(active,true);
      history.pushState({reader:!!fromStory},'',dest);
    }
    route(reset);
  }
  function closeReader() {
    if (!reader.open) return;
    if (history.state?.reader) history.back();
    else {
      history.replaceState(null,'',pathFor(active));
      route();
    }
  }
  reader.addEventListener('cancel',event => {event.preventDefault();closeReader();});
  window.addEventListener('popstate',()=>route());
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // Detectar la intención de deslizar antes de que el navegador empiece a mover la página.
  // El primer giro puede empezar antes de que el navegador conozca los
  // nuevos puntos de ajuste. Aplicarlo una vez con la lista ya dispuesta.
  function firstWheel(e) {
    if (!singleEntry || !e.deltaY || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (e.cancelable) e.preventDefault();
    enableSequence();
    if (!e.cancelable) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? feed.clientHeight : 1;
    feed.scrollBy({top:e.deltaY * unit, behavior:reduced.matches ? 'instant' : 'smooth'});
  }
  feed.addEventListener('touchstart',e => {
    enableSequence();
    dragged = false;
    const point = e.touches[0];
    touchStart = !reader.open && e.touches.length === 1 ? {x:point.clientX,y:point.clientY} : null;
  },{passive:true});
  function trackSwipe(point) {
    if (!touchStart || !point) return;
    const dy = touchStart.y - point.clientY;
    if (Math.abs(dy) < swipePixels || Math.abs(dy) <= Math.abs(touchStart.x - point.clientX)) return;
    touchStart = null;
    dragged = true;
    if (sections[index + Math.sign(dy)]) pauseForScroll();
  }
  feed.addEventListener('pointermove',e => { if (e.pointerType === 'touch') trackSwipe(e); },{passive:true});
  feed.addEventListener('touchmove',e => trackSwipe(e.touches[0]),{passive:true});
  function finishSwipe() {
    touchStart = null;
    // El gesto puede haber sido demasiado corto para producir un evento de scroll.
    if (changingStory && Math.abs(feed.scrollTop - sections[index].offsetTop) <= 1) resumeAfterScroll();
  }
  feed.addEventListener('touchend',finishSwipe,{passive:true});
  feed.addEventListener('touchcancel',finishSwipe,{passive:true});
  // Un arrastre corto puede generar también un clic, que invertiría la pausa al soltar.
  feed.addEventListener('pointerdown',() => { dragged = false; enableSequence(); },{passive:true});
  feed.addEventListener('click',e => {
    if (dragged && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
  },true);

  feed.addEventListener('scroll',() => {
    if (singleEntry || !active || reader.open) return;
    const height = feed.getBoundingClientRect().height;
    if (!height) return;
    const top = Math.max(0,Math.min(feed.scrollTop,(list.length-1)*height));
    const delta = top - lastTop;
    const wasAway = Math.abs(lastTop - index * height) > 1;
    lastTop = top;
    const offset = top - index * height;
    if (Math.abs(offset) <= 1) {
      if (wasAway) resumeAfterScroll();
      return;
    }
    // Silenciar al salir, pero dejar que la historia entrante termine de encajar con audio.
    if (offset * delta > 0) pauseForScroll();
    const next = Math.round(top / height);
    const distance = top - next * height;
    if (next === index || height - Math.abs(distance) < minVisible * height) return;
    select(next);
    history.replaceState(null,'',pathFor(active));
    // En un salto rápido se puede haber pasado ya el centro de otra historia.
    if (Math.abs(distance) <= 1 || distance * delta < 0) resumeAfterScroll();
  },{passive:true});
  function go(n) {
    if (!list[n] || n === index) return;
    enableSequence();
    pauseForScroll();
    feed.scrollTo({top:sections[n].offsetTop,behavior:reduced.matches || Math.abs(index-n)>1 ? 'instant' : 'smooth'});
  }

  function popup(dialog) {
    suspend();
    dialog.showModal();
  }
  for (const dialog of $$('dialog')) {
    dialog.addEventListener('click',event => {
      if (event.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom)
        dialog === reader ? closeReader() : dialog.close();
    });
    if (dialog !== reader) dialog.addEventListener('close',() => {
      if (reader.open && reader.matches(':modal') === desktop.matches) placeReader();
      sync();
    });
  }
  function updateConsult() {
    const region = form.elements.region.value;
    const allowed = !!region && form.elements.accept.checked;
    const button = $('button[type=submit]',form);
    button.disabled = !allowed;
    if (!allowed || !active) {
      delete button.dataset.target;
      return;
    }
    const body = `¡Hola! *HISTORIAS-${pad(active.id)}*\n\nSoy de ${region}. Quisiera coordinar una asesoría jurídica arancelada.\n\nVengo de la historia «${plain(active.title)}».`;
    button.dataset.target = 'https://wa.me/5491131166233?text=' + encodeURIComponent(body);
  }
  form.oninput = updateConsult;
  form.onsubmit = event => {
    event.preventDefault();
    updateConsult();
    const to = $('button[type=submit]',form).dataset.target;
    if (to && form.checkValidity()) window.open(to,'_blank','noopener,noreferrer');
  };

  // En una vista privada se puede compartir el MP4. El enlace público usa la ruta actual.
  const preview = !['www.cardenasyasociados.com.ar','cardenasyasociados.com.ar'].includes(location.hostname);
  let preparedFile;
  async function shareStory() {
    const s = active;
    const title = plain(s.title);
    const url = new URL(pathFor(s,reader.open), location.href).href;
    if (!preview && navigator.share) {
      try { await navigator.share({title,url}); return; }
      catch (err) { if (err.name === 'AbortError') return; }
    }
    preparedFile = null;
    $('#share-title').textContent = reader.open ? 'Compartir artículo' : 'Compartir historia';
    $('#link').value = url;
    $('#link').hidden = true;
    $('#copy').hidden = !/^https?:$/.test(location.protocol);
    $('#copy span').textContent = preview ? 'Copiar enlace local' : 'Copiar enlace';
    $('#download').href = s.video;
    $('#download').download = 'Historias-' + pad(s.id) + '.mp4';
    $('#share-info').textContent = !preview ? title : $('#copy').hidden
      ? 'Puede compartir el video como archivo. El enlace al artículo estará disponible cuando se publique la sección.'
      : 'Puede compartir el video como archivo. El enlace local solo funciona en este equipo.';
    $('#native').hidden = true;
    popup(share);
    if (navigator.canShare && navigator.share) {
      try {
        const blob = await (await fetch(s.video)).blob();
        if (active !== s || !share.open) return;
        const file = new File([blob],$('#download').download,{type:'video/mp4'});
        if (navigator.canShare({files:[file]})) {
          preparedFile = file;
          $('#native').hidden = false;
        }
      } catch { /* Se mantiene disponible la descarga directa en navegadores sin Web Share. */ }
    }
  }
  // Los navegadores ignoran download si la URL pertenece a otro origen.
  $('#download').addEventListener('click', async event => {
    const link = event.currentTarget;
    if (new URL(link.href).origin === location.origin) return;
    event.preventDefault();
    if (link.dataset.busy) return;
    const {href, download} = link;
    link.dataset.busy = '1';
    try {
      const response = await fetch(href);
      if (!response.ok) throw Error(response.status);
      const file = URL.createObjectURL(await response.blob());
      const local = document.createElement('a');
      local.href = file;
      local.download = download;
      document.body.append(local);
      local.click();
      local.remove();
      setTimeout(() => URL.revokeObjectURL(file), 60000);
    } catch {
      message('No se pudo descargar el video. Volvé a intentarlo.');
    } finally {
      delete link.dataset.busy;
    }
  });
  $('#native').onclick = async () => {
    try { await navigator.share({files:[preparedFile],title:plain(active.title)}); }
    catch (err) { if (err.name !== 'AbortError') message('Puede descargar el video y compartirlo como archivo.'); }
  };
  $('#copy').onclick = async () => {
    const input = $('#link');
    try {
      await navigator.clipboard.writeText(input.value);
    } catch {
      input.hidden = false;
      input.select();
      if (!document.execCommand('copy')) return message('Seleccione y copie el enlace.');
    }
    message(preview ? 'Enlace local copiado' : 'Enlace copiado');
  };

  document.addEventListener('click',event => {
    const control = event.target.closest('a,button');
    if (!control || event.defaultPrevented || event.button !== 0) return;
    if (control.matches('a[data-route],.brand')) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(control.href,control.matches('.brand'));
    } else if (control.dataset.open) {
      navigate(control.dataset.open === 'all' ? base : base+'#guardadas',true);
    } else if (control.matches('.save')) toggleSaved(control.dataset.slug);
    else if (control.matches('.share')) shareStory();
    else if (control.matches('.wa')) {
      form.reset();
      updateConsult();
      popup(consult);
    } else if (control.matches('.close')) {
      const dialog = control.closest('dialog');
      dialog === reader ? closeReader() : dialog.close();
    } else if (control.matches('.prev')) go(index-1);
    else if (control.matches('.next')) go(index+1);
  });
  document.addEventListener('keydown',event => {
    if (!active || $('.prompt[open]') || event.metaKey || event.altKey || event.ctrlKey) return;
    if (reader.open) {
      if (event.key === 'Escape' && desktop.matches) { event.preventDefault(); closeReader(); }
      return;
    }
    if (event.key === ' ' && !event.target.closest('button,a')) {
      event.preventDefault();
      toggleFilm();
    }
    const keys = {ArrowDown:index+1,PageDown:index+1,ArrowUp:index-1,PageUp:index-1,Home:0,End:list.length-1};
    if (Object.hasOwn(keys,event.key)) {
      event.preventDefault();
      go(keys[event.key]);
    }
  });
  film.controls = false;
  film.loop = true;
  route();
})();
