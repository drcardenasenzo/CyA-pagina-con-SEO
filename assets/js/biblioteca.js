(() => {
  'use strict';
  const root = document.querySelector('.cya-library');
  if (!root) return;
  const local = s => root.querySelector(s);
  const region = local('.cya-lookup'), field = local('input'), clear = local('.cya-clear');
  const box = local('#cya-results'), list = local('ul'), more = local('.cya-more');
  const status = local('[role=status]'), details = local('.cya-topics');
  const here = root.dataset.current, english = here === 'EN';
  const nrm = value => value.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const ignore = new Set((english ? 'the a for or and in is how what when do to can i my'
    : 'en de del por con es son si los que para como puedo hay las el la al una un mi me se tu su y o a mis').split(' '));
  // Variantes de búsqueda locales para preguntas habituales y contenidos de la guía.
  const variants = {
    'FAM-001': 'planilla presupuesto gastos hijos cuota alimentaria por hijo porcentaje uno dos tres',
    'FAM-061': 'tickets recibos comprobantes prueba gastos',
    'FAM-050': 'despues declaratoria herederos que sigue tracto abreviado',
    'FAM-431': 'inscripcion declaratoria herederos inmueble rpi capital federal',
    'FAM-432': 'hacer sucesion unico heredero',
    'FAM-433': 'acciones bonos herencia broker cuenta comitente caja valores',
    'CONC-041': 'plazo verificar credito verificacion tempestiva tardia',
    'CONC-055': 'declararse quiebra consecuencias persona humana',
    'CONC-056': 'presentar propia quiebra requisitos documentos papeles',
    'CONC-081': 'quiebra personal sin bienes falta activo clausura',
    'CONC-082': 'deudas tarjeta credito refinanciar sobreendeudamiento',
    'CONC-083': 'cerrar empresa srl deudas disolucion liquidacion',
    'CONC-084': 'veraz central deudores bcra rectificacion informe crediticio',
    'TRAB-004': 'integracion mes despido calculo ejemplo preaviso'
  };
  const chunk = 8;
  let lazy, timer, output = [], revision = 0, shown = 0;
  // Solo se descarga el índice público. Las palabras ingresadas se comparan en la página.
  function dictionary() {
    if (!lazy) lazy = fetch('/assets/js/article-refs.json?v=20261227-seo').then(r => {
      if (!r.ok) throw new Error('index');
      return r.json();
    }).then(data => Object.entries(data).flatMap(([code, record]) => {
      if (code === 'TRAM-000' || !Array.isArray(record)) return [];
      const [path, label] = record, area = code.split('-')[0];
      if (typeof label !== 'string' || !/^\/(?!\/)[a-z0-9/-]+\/$/.test(path)) return [];
      const name = nrm(label);
      return [{code, path, label, area, name, words:(name+' '+(variants[code] || '')).split(' ')}];
    })).catch(error => { lazy = null; throw error; });
    return lazy;
  }
  function rank(records, term) {
    const raw = nrm(term);
    const match = raw.match(/^([a-z]{2,7})\s*(\d{1,5})$/);
    if (match) {
      const code = match[1].toUpperCase() + '-' + match[2].padStart(3,'0');
      const exact = records.filter(item => item.code === code);
      if (exact.length) return exact;
    }
    const words = raw.split(' ').filter(Boolean);
    const kept = words.filter(w => !ignore.has(w));
    const terms = kept.length ? kept : words;
    if (!terms.length) return [];
    const found = [];
    for (const row of records) {
      if ((row.area === 'EN') !== english) continue;
      const full = row.name === raw;
      const prefix = row.name.startsWith(raw);
      let score = (full ? 500 : prefix ? 50 : row.name.includes(raw) ? 12 : 0)
        + (here === row.area ? 4 : 0);
      let include = true;
      for (const part of terms) {
        if (row.words.includes(part)) score += 8;
        else if (row.words.some(w => w.startsWith(part))) score += 5;
        else if (part.length > 4 && part.endsWith('s') &&
                 row.words.some(w => w === part.slice(0,-1) || (part.endsWith('es') && w === part.slice(0,-2)))) score += 3;
        else { include=false; break; }
      }
      if (include) found.push({row,score});
    }
    return found.sort((a,b) => b.score - a.score || a.row.label.length - b.row.label.length).map(x => x.row);
  }
  function append(focus) {
    let first;
    for (const row of output.slice(shown, shown+chunk)) {
      const item = document.createElement('li'), a = document.createElement('a');
      a.className = 'article-filter';
      a.href = row.path;
      a.textContent = row.label;
      a.hreflang = a.lang = row.area === 'EN' ? 'en' : 'es-AR';
      item.append(a);
      list.append(item);
      if (!first) first = a;
      shown++;
    }
    more.hidden = shown >= output.length;
    if (focus && first) first.focus();
  }
  function refresh() {
    const value = field.value.trim(), request = ++revision;
    clearTimeout(timer);
    clear.hidden = !field.value;
    output = [];
    list.replaceChildren();
    shown = 0;
    more.hidden = true;
    box.hidden = !value;
    if (!value) return;
    details.open = false;
    if (nrm(value).length < 2) {
      status.textContent = english ? 'Type at least two characters.' : 'Escribí al menos dos caracteres.';
      return;
    }
    status.textContent = english ? 'Searching…' : 'Buscando…';
    timer = setTimeout(async () => {
      try {
        const rows = await dictionary();
        if (request !== revision) return;
        output = rank(rows, value);
        const count = output.length;
        status.textContent = count === 0 ? (english ? 'No matches. Try a shorter search or browse topics.' :
          'No encontramos ese título. Probá con menos palabras o explorá las otras áreas.') :
          (english ? (count === 1 ? '1 result' : count + ' results') :
          (count === 1 ? '1 resultado' : count + ' resultados'));
        append(false);
      } catch {
        if (request === revision) status.textContent = english ?
          'Search is unavailable. Browse the articles below.' :
          'No se pudo cargar el buscador. Los artículos siguen disponibles abajo.';
      }
    },120);
  }
  // El buscador no comparte formulario con el PIN. Se conserva únicamente lo
  // escrito en esta página, incluso al volver desde un artículo.
  let query = '';
  function restore() { if (field.value !== query) field.value = query; }
  function reset() { query = ''; restore(); refresh(); field.focus(); }
  region.addEventListener('submit', event => event.preventDefault());
  field.addEventListener('focus', restore);
  field.addEventListener('input', () => {
    if (document.activeElement !== field || field.matches(':is(:autofill, :-webkit-autofill)')) {
      restore();
      return;
    }
    query = field.value;
    refresh();
  });
  field.addEventListener('keydown', e => {
    if (e.key === 'Escape' && field.value) { e.preventDefault(); reset(); }
    if (e.key === 'Enter') { e.preventDefault(); list.querySelector('a')?.focus(); }
  });
  clear.addEventListener('click',reset);
  more.addEventListener('click',() => append(true));
  window.addEventListener('pageshow', restore);
  restore();
  region.hidden = false;
})();
