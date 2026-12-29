(function () {
  const isProduction = ['cardenasyasociados.com.ar', 'www.cardenasyasociados.com.ar'].includes(location.hostname);
  window.CYA_IS_PRODUCTION = isProduction;
  const lab = location.pathname.startsWith('/laboral-empleadores/');
  const en = location.pathname.startsWith('/en/');
  const scope = lab ? 'cya_lab' : en ? 'cya_en' : 'cya';

  // Mantener los contenedores, claves y formatos que ya usan los paneles de conversión.
  if (isProduction) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({'gtm.start': Date.now(), event:'gtm.js'});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + (lab ? 'GTM-NR759R97' : 'GTM-P9BRX6NS');
    document.head.appendChild(script);
  }
  const areas=[
    ['/quien-se-hace-cargo/','CARGO'],
    ['/en-claro/','EC'],
    ['/y-mi-mascota/','ANI'],
    ['/detalle/','DETALLE'],
    ['/fallos/','FALLO'],
    ['/que-sigue/','SIGUE'],
    ['/alertas/','ALERTA'],
    ['/tramites/','TRAM'],
    ['/noticias/','NOTICIAS'],
    ['/amparos-de-salud/','SALUD'],
    ['/ejecuciones-fiscales-arca/','ARCA'],
    ['/laboral-trabajadores/','TRAB'],
    ['/concursos-y-quiebras/','CONC'],
    ['/defensa-consumidor/','CONS'],
    ['/patrimonial/','PATR'],
    ['/penal/','PENAL'],
    ['/previsional/','PREV'],
    ['/accidentes-laborales/','ART'],
    ['/accidentes-transito/','TRANS']
  ];
  const area = areas.find(([path]) => location.pathname.startsWith(path)) ||
    ['/','FAM'];
  const code = en ? 'EN' : lab ? 'LAB' : area[1];
  const ownRef = document.querySelector('meta[name="cya-ref"]')?.content || '';
  // Noticias crea su propio enlace una vez que se confirma el arancel y la zona.
  // Se identifica solo la página actual, sin reutilizar códigos ni datos de visitas anteriores.
  if (code === 'NOTICIAS') return;
  const now = new Date();
  const pad = n => String(n).padStart(2,'0');
  const formatted = [now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join('-') +
    ' ' + [now.getHours(),now.getMinutes(),now.getSeconds()].map(pad).join(':');
  const params = new URLSearchParams(location.search);
  const incoming = params.get('gclid');
  const gKey = scope + '_gclid', tKey = gKey + '_time', savedKey = scope + '_saved_at';
  let gclid = incoming, time = incoming ? formatted : null;
  const maxAge = 90 * 86400000;
  try {
    if (incoming) {
      localStorage.setItem(gKey, incoming);
      localStorage.setItem(tKey, formatted);
      localStorage.setItem(savedKey, String(now.getTime()));
    } else {
      const savedTime = localStorage.getItem(tKey);
      // Las versiones anteriores sólo guardaban la hora local en TIME.
      const saved = Number(localStorage.getItem(savedKey)) || Date.parse((savedTime || '').replace(' ', 'T'));
      if (savedTime && now - saved >= 0 && now - saved < maxAge) {
        gclid = localStorage.getItem(gKey);
        time = savedTime;
      } else if (savedTime || localStorage.getItem(gKey)) {
        [gKey, tKey, savedKey].forEach(k => localStorage.removeItem(k));
      }
    }
  } catch (_) { /* El contacto sigue disponible si el navegador bloquea el almacenamiento. */ }

  // Referencias editoriales públicas. La entrada de la visita no se deduce de un GCLID anterior.
  const visitKey = 'cya_entry_' + code;
  let entry = ownRef;
  function referrer() {
    try { return new URL(document.referrer); } catch (_) { return null; }
  }
  const from = referrer();
  const external = from && from.origin !== location.origin;
  let channel = incoming || params.has('gbraid') || params.has('wbraid') ? 'Ads' :
    external && /(^|\.)google\.(com(\.ar)?|es)$/.test(from.hostname) ? 'Google' : '';
  try {
    // Si cambia el área, tomar el canal de la página de origen real.
    // Conservar la separación entre los contenedores y los códigos de cada área.
    const fromPath = from && !external ? from.pathname : '';
    const fromCode = fromPath.startsWith('/laboral-empleadores/') ? 'LAB' :
      fromPath.startsWith('/en/') ? 'EN' :
      areas.find(([path]) => fromPath.startsWith(path))?.[1] || 'FAM';
    const fromGuide = fromPath && ['TRAM','ALERTA','SIGUE','FALLO','DETALLE','CARGO','EC','ANI'].includes(fromCode) && code !== fromCode;
    const differentArea = fromPath && fromCode !== code;
    const fromKey = differentArea ? 'cya_entry_' + fromCode : visitKey;
    const prev = JSON.parse(sessionStorage.getItem(fromKey) || 'null');
    const nav = performance.getEntriesByType?.('navigation')?.[0]?.type;
    const continuing = (from && !external) || (!from && ['reload', 'back_forward'].includes(nav));
    if (continuing && !incoming && !channel && prev && now - prev.at < 1800000 &&
        now - prev.at >= 0 && (!prev.entry || /^[A-Z]+-\d{3,5}$/.test(prev.entry)) &&
        ['', 'Ads', 'Google'].includes(prev.channel)) {
      // Una entrada directa por un servicio no debe borrar la primera nota leída.
      entry = ['TRAM','ALERTA','SIGUE','FALLO','DETALLE','CARGO','EC','ANI'].includes(code) || (differentArea && !fromGuide) ? ownRef : prev.entry || ownRef;
      channel = prev.channel;
    }
    sessionStorage.setItem(visitKey, JSON.stringify({entry,channel,at:now.getTime()}));
  } catch (_) { /* Sin almacenamiento se identifica igualmente la página actual. */ }
  const primary = ownRef || entry;
  const references = ownRef && entry && ownRef !== entry ? ownRef + ' / ' + entry : primary || code;
  const heading = (en ? 'Hello!' : '¡Hola!') + ' *' + references + '*' + (channel ? ' · ' + channel : '');
  const tracking = gclid && time ? (en
    ? ' My automatic enquiry code is: GCLID ' + gclid + '; TIME ' + time + '. [Please do not delete].'
    : ' Mi código automático de consulta es: GCLID ' + gclid + '; TIME ' + time + '. [Por favor, no borrar].') : '';
  // ¿Quién se hace cargo? conserva la referencia de la nota y el canal al abrir WhatsApp.
  if (code === 'CARGO' && document.querySelector('[data-wa-final]')) {
    window.cyaCargo = Object.freeze({heading});
    return;
  }
  // La consulta de mascotas conserva su propio control de zona y arancel.
  if (code === 'ANI' && document.querySelector('[data-wa-final]')) {
    window.cyaMascota = Object.freeze({heading});
    return;
  }
  // En claro conserva la referencia de la nota y el canal al abrir WhatsApp.
  if (code === 'EC' && document.querySelector('[data-wa-final]')) {
    window.cyaEnClaro = Object.freeze({heading});
    return;
  }
  // El diálogo de Un detalle cambia todo conserva la referencia local y el canal.
  if (code === 'DETALLE' && document.querySelector('[data-wa-final]')) {
    window.cyaDetalle = Object.freeze({heading});
    return;
  }
  // El diálogo de Fallos agrega exclusivamente su referencia y el canal.
  if (code === 'FALLO' && document.querySelector('[data-wa-final]')) {
    window.cyaFallos = Object.freeze({heading});
    return;
  }
  // El contacto de ¿Qué sigue? se habilita en su propio diálogo y sin adjuntar elecciones.
  if (code === 'SIGUE' && document.querySelector('[data-wa-final]')) {
    window.cyaSigue = Object.freeze({heading});
    return;
  }
  // En Alertas la confirmación se hace en la página. El borrador no incluye datos del caso.
  if (code === 'ALERTA' && document.querySelector('[data-wa-final]')) {
    window.cyaAlertas = Object.freeze({heading});
    return;
  }
  // En Trámites, el enlace sólo existe una vez confirmados el arancel y la zona.
  // El diálogo compone su borrador y conserva la atribución de la visita.
  if (code === 'TRAM' && document.querySelector('[data-wa-final]')) {
    window.cyaTramites = Object.freeze({heading, tracking});
    return;
  }
  const body = en
    ? "I'm contacting *Cárdenas & Associates* through your website. I'd like to know your fees and availability for a legal consultation.\n\n_If you receive an automatic reply in Spanish, feel free to write or send a voice message in English. The lawyer will reply in English._"
    : 'Me contacto desde la web de *Cárdenas & Asociados*. Quisiera conocer los honorarios y la disponibilidad para una asesoría jurídica.';
  const message = heading + '\n\n' + body + (tracking ? '\n\n' + tracking.trimStart() : '');

  const selector = 'a[href*="wa.me"],a[href*="api.whatsapp.com"]';
  // Chrome serializa el apóstrofo como %27 en href. Usar el mismo formato evita reescrituras en bucle.
  const encoded = encodeURIComponent(message).replace(/'/g, '%27');
  function update(link) {
    const href = link.getAttribute('href') || '';
    if (!/^https:\/\/(?:api\.whatsapp\.com|wa\.me)\//i.test(href)) return;
    const phone = href.match(/(?:phone=|\/)([0-9]{10,15})/)?.[1] || '5491131166233';
    const next = 'https://api.whatsapp.com/send?phone=' + phone + '&text=' + encoded;
    if (link.href !== next) link.href = next;
  }
  const apply = () => document.querySelectorAll(selector).forEach(update);
  apply();
  window.addEventListener('load', apply);
  document.addEventListener('click', event => {
    const link = event.target.closest?.(selector);
    if (link) update(link);
  }, true);
  if (lab && isProduction) document.addEventListener('click', event => {
    const link = event.target.closest?.(selector);
    if (link && ['wa.me','api.whatsapp.com'].includes(link.hostname))
      window.dataLayer.push({event:'cya_lab_whatsapp',area:'LAB'});
  });
  new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'attributes' && change.target.matches(selector)) update(change.target);
      for (const child of change.addedNodes) {
        if (child.matches?.(selector)) update(child);
        child.querySelectorAll?.(selector).forEach(update);
      }
    }
  }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});

  // Resolver la referencia en el panel existente sin enviar mensajes ni datos del cliente.
  const input = document.getElementById('capiPasteInput');
  if (!input) return;
  const output = document.createElement('div');
  output.setAttribute('aria-live','polite');
  output.hidden = true;
  input.after(output);
  let dictionary, newsIndex, version = 0;
  function clear() {
    ++version;
    output.replaceChildren();
    output.hidden = true;
  }
  const panel = input.closest('#adminPanel');
  if (panel) new MutationObserver(() => {
    if (panel.style.display === 'none' || !input.value.trim()) clear();
    else resolveRefs();
  }).observe(panel, {attributes:true, attributeFilter:['style']});
  input.addEventListener('input', resolveRefs);
  async function resolveRefs() {
    clear();
    const request = version;
    const refs = [...new Set(input.value.toUpperCase().match(/\b(?:FAM|SALUD|ARCA|TRAB|CONC|CONS|PATR|PENAL|PREV|ART|TRANS|EN|LAB|TRAM|ALERTA|SIGUE|FALLO|DETALLE|CARGO|EC|ANI|NOTICIAS)-\d{3,5}\b/g) || [])].slice(0,2);
    if (!refs.length) return;
    try {
      const data = Object.create(null);
      if (refs.some(ref => !ref.startsWith('NOTICIAS-'))) {
        dictionary ||= fetch('/assets/js/article-refs.json?v=20261229-mascota-1').then(response => {
          if (!response.ok) throw new Error('refs');
          return response.json();
        });
        Object.assign(data, await dictionary);
      }
      if (refs.some(ref => ref.startsWith('NOTICIAS-'))) {
        data['NOTICIAS-000'] = ['/noticias/', 'Qué Cambia · Portada o sección'];
        try {
          newsIndex ||= fetch('/noticias/assets/indice.json').then(response => {
            if (!response.ok) throw new Error('noticias');
            return response.json();
          });
          for (const [id, url, title] of await newsIndex) {
            if (/^\/noticias\/[a-z0-9-]+\/$/.test(url)) data['NOTICIAS-' + id] = [url, title];
          }
        } catch (_) { newsIndex = null; }
      }
      if (request !== version) return;
      for (const ref of refs) {
        if (!data[ref]) continue;
        const [url, title] = data[ref];
        const a = document.createElement('a');
        a.href = url;
        a.rel = 'noopener noreferrer';
        a.target = '_blank';
        a.textContent = ref + ' · ' + title;
        a.style.cssText = 'display:block;text-decoration:underline;color:inherit;margin:.5em 0;font-size:.9em';
        output.append(a);
        output.hidden = false;
      }
    } catch (_) { dictionary = null; }
  }
})();
