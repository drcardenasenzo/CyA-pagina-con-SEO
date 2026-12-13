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
    ['/amparos-de-salud/','SALUD','Amparos de Salud','Necesito asesoramiento porque mi obra social o prepaga:'],
    ['/ejecuciones-fiscales-arca/','ARCA','Ejecuciones Fiscales de ARCA','Recibí una intimación, demanda o embargo y necesito asesoramiento sobre:'],
    ['/laboral-trabajadores/','TRAB','Derecho Laboral para Trabajadores','Necesito asesoramiento por un conflicto laboral sobre:'],
    ['/concursos-y-quiebras/','CONC','Concursos y Quiebras','Necesito asesoramiento sobre:'],
    ['/defensa-consumidor/','CONS','Defensa del Consumidor','Necesito asesoramiento por un reclamo de consumo sobre:'],
    ['/patrimonial/','PATR','Contratos, Desalojos y Trámites','Quisiera consultar por:'],
    ['/penal/','PENAL','Derecho Penal en CABA','Necesito asesoramiento por:'],
    ['/previsional/','PREV','Derecho Previsional','Quisiera consultar por:'],
    ['/accidentes-laborales/','ART','Accidentes Laborales y ART','Necesito asesoramiento por un accidente o enfermedad laboral:'],
    ['/accidentes-transito/','TRANS','Accidentes de Tránsito','Necesito asesoramiento por un accidente con lesiones:']
  ];
  const area = areas.find(([path]) => location.pathname.startsWith(path)) ||
    ['/','FAM','Derecho de Familia','Necesito asesoramiento sobre lo siguiente:'];
  const code = en ? 'EN' : lab ? 'LAB' : area[1];
  const ownRef = document.querySelector('meta[name="cya-ref"]')?.content || '';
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
    const prev = JSON.parse(sessionStorage.getItem(visitKey) || 'null');
    const nav = performance.getEntriesByType?.('navigation')?.[0]?.type;
    const continuing = (from && !external) || (!from && ['reload', 'back_forward'].includes(nav));
    if (continuing && !incoming && !channel && prev && now - prev.at < 1800000 &&
        now - prev.at >= 0 && (!prev.entry || /^[A-Z]+-\d{3,5}$/.test(prev.entry)) &&
        ['', 'Ads', 'Google'].includes(prev.channel)) {
      entry = prev.entry || '';
      channel = prev.channel;
    }
    sessionStorage.setItem(visitKey, JSON.stringify({entry,channel,at:now.getTime()}));
  } catch (_) { /* Sin almacenamiento se identifica igualmente la página actual. */ }
  const primary = ownRef || entry;
  const refs = [primary, ownRef && entry && ownRef !== entry ? entry : '', channel].filter(Boolean);
  const reference = refs.length ? ' Ref. ' + refs.join(' / ') + '.' : '';
  const tracking = gclid && time ? (en
    ? ' My automatic enquiry code is: GCLID ' + gclid + '; TIME ' + time + '. [Please do not delete].'
    : ' Mi código automático de consulta es: GCLID ' + gclid + '; TIME ' + time + '. [Por favor, no borrar].') : '';
  const message = en
    ? 'Hello! *EN* — I am contacting Cárdenas & Associates through the English-language website.' + reference + tracking +
      ' I need advice about a legal matter connected to Argentina. Please note: you may receive an automatic reply in Spanish, but you can write or send a voice message in English. The lawyer will reply in English. My enquiry is: '
    : lab
    ? '¡Hola! *LAB* — Me contacto desde Laboral Empleadores de Cárdenas & Asociados. Recibí un reclamo laboral y necesito asesoramiento.' +
      reference + tracking + ' Necesito asesoramiento sobre lo siguiente: '
    : '¡Hola! *' + code + '* — Me contacto desde ' + area[2] + ' de Cárdenas & Asociados.' + reference + tracking + ' ' + area[3] + ' ';

  const selector = 'a[href*="wa.me"],a[href*="api.whatsapp.com"]';
  const encoded = encodeURIComponent(message);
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
  let dictionary, version = 0;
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
    const refs = [...new Set(input.value.toUpperCase().match(/\b(?:FAM|SALUD|ARCA|TRAB|CONC|CONS|PATR|PENAL|PREV|ART|TRANS|EN|LAB)-\d{3,5}\b/g) || [])].slice(0,2);
    if (!refs.length) return;
    try {
      dictionary ||= fetch('/assets/js/article-refs.json?v=20261213').then(response => {
        if (!response.ok) throw new Error('refs');
        return response.json();
      });
      const data = await dictionary;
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
