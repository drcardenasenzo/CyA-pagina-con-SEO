(() => {
  const block = document.getElementById('planilla');
  const button = block?.querySelector('[data-abrir-planilla]');
  const frame = document.getElementById('planilla-gastos');
  if (!button || !frame) return;
  const root = document.documentElement;
  if ('IntersectionObserver' in window) {
    const active = new IntersectionObserver(entries => {
      root.classList.toggle('cya-interaccion-planilla', !frame.hidden && entries[entries.length - 1].isIntersecting);
    });
    active.observe(frame);
  }
  function expand() {
    root.classList.add('cya-uso-planilla');
    frame.hidden = false;
    if (!frame.getAttribute('src')) frame.src = frame.dataset.source;
    button.setAttribute('aria-expanded','true');
    button.textContent = 'Cerrar la planilla';
  }
  window.addEventListener('message',event => {
    if (event.source !== frame.contentWindow || event.origin !== 'null' ||
        event.data?.type !== 'cya-planilla-height') return;
    const height = event.data.height;
    if (Number.isSafeInteger(height) && height >= 240 && height < 12000 && frame.style.height !== height+'px') frame.style.height = height+'px';
  });
  button.addEventListener('click',() => {
    if (frame.hidden) expand();
    else {
      frame.hidden = true;
      root.classList.remove('cya-uso-planilla','cya-interaccion-planilla');
      button.setAttribute('aria-expanded','false');
      button.textContent = 'Volver a la planilla';
    }
  });
  button.hidden = false;
  document.querySelectorAll('a[href="#planilla"]').forEach(a=>a.addEventListener('click', expand));
  window.addEventListener('hashchange',() => { if (location.hash === '#planilla') expand(); });
  if (location.hash === '#planilla') expand();
})();
