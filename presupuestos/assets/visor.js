'use strict';
(() => {
  const gallery = document.querySelector('.gallery');
  const reel = gallery.querySelector('.reel');
  const sheets = Array.from(reel.querySelectorAll('.sheet'));
  const controls = gallery.querySelector('.controls');
  const status = controls.querySelector('.status');
  const expand = gallery.querySelector('.expand');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;
  let target = 0;
  function sync() {
    const left = reel.getBoundingClientRect().left;
    const visible = sheets.findIndex(item => Math.abs(item.getBoundingClientRect().left - left) < 2);
    if (visible === -1 || current === visible) return;
    current = target = visible;
    expand.href = sheets[current].querySelector('a').href;
    status.replaceChildren(...Array.from(sheets[current].querySelector('figcaption').children, el => el.cloneNode(true)));
    sheets.forEach((sheet, i) => {sheet.inert = i !== current});
  }
  function move(step) {
    target = (target + step + sheets.length) % sheets.length;
    const dest = sheets[target].getBoundingClientRect().left - reel.getBoundingClientRect().left + reel.scrollLeft;
    reel.scrollTo({left: dest, behavior: reducedMotion.matches || Math.abs(current-target)>1 ? 'instant' : 'smooth'});
  }
  controls.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => move(Number(button.dataset.step)));
  });
  reel.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    reel.focus({preventScroll:true});
    move(event.key === 'ArrowRight' ? 1 : -1);
  });
  reel.addEventListener('scroll', sync, {passive:true});
  gallery.classList.add('ready');
  controls.hidden = false;
  expand.hidden = false;
  sync();
})();
