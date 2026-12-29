(() => {
  'use strict';
  const one=(s,r=document)=>r.querySelector(s);
  const all=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const soft=()=>reduce.matches?'instant':'smooth';
  const root=document.documentElement;
  const home=document.body.classList.contains('portada');
  const own=one('meta[name=cya-ref]').content;
  const valid=/^ANI-\d{3}$/.test(own) && own===one('#ref').textContent;
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const timed=(node,frames,time=300)=>{
    if(reduce.matches||!node.animate)return;
    node.getAnimations().forEach(a=>{if(!('animationName' in a || 'transitionProperty' in a))a.cancel()});
    node.animate(frames,{duration:time,easing:'cubic-bezier(.18,.76,.19,1)'});
  };
  const local=location.protocol==='file:';
  const route=slug=>'./'+slug+'/'+(local?'index.html':'');
  // En la revisión, los sitios externos deben abrirse fuera del simulador.
  if(local||window.self!==window.top){
    for(const a of all('a[href^="https://"]:not([data-contacto])')){
      a.target='_blank';
      a.rel='noopener noreferrer';
    }
  }
  if(local){
    all('a[href]').forEach(a=>{
      const v=a.getAttribute('href');
      if(/^\.\.?\/.*\/?(?:#.*)?$/.test(v)){
        const [path,hash]=v.split('#');
        if(path.endsWith('/'))a.setAttribute('href',path+'index.html'+(hash?'#'+hash:''));
      }
    });
  }

  // El número es el de la URL. El texto no expone los hechos de la consulta.
  const menu=one('#menu'), quick=one('#atajos'), dialog=one('#consulta'), form=one('form',dialog);
  const wa=one('[data-wa-final]'), hint=one('#estado'), aviso=one('.nota-penal',dialog);
  let source='';
  const signal=name=>{
    if(window.CYA_IS_PRODUCTION&&valid)
      window.dataLayer?.push({event:'y_mi_mascota_'+name,y_mi_mascota:own,ubicacion:source});
  };
  function contact(){
    const zone=form.elements.zona.value, paid=form.elements.arancel.checked;
    const ready=dialog.open && valid && ['CABA','PBA'].includes(zone) && paid;
    if(aviso)aviso.hidden=zone!=='PBA';
    wa.setAttribute('aria-disabled',String(!ready));
    hint.textContent= !valid ? 'Volvé a abrir la página para verificar la referencia.' :
      ready ? 'Se abre un borrador. Vos decidís si lo enviás.' :
      !zone && !paid ? 'Elegí tu zona y marcá la casilla.' :
      !zone ? 'Elegí de dónde sos.' : 'Confirmá que la asesoría es arancelada.';
    if(!ready){wa.removeAttribute('href');return false}
    const intro='¡Hola! *'+own+'*';
    const tracked=window.cyaMascota?.heading;
    const heading=[intro+' · Google',intro+' · Ads'].includes(tracked)?tracked:intro;
    const msg=heading+'\n\nSoy de '+(zone==='PBA'?'Provincia de Buenos Aires':'CABA')+
      '. Quisiera conocer los honorarios y la disponibilidad para coordinar una asesoría jurídica arancelada con Cárdenas & Asociados.';
    wa.href='https://api.whatsapp.com/send?phone=5491131166233&text='+encodeURIComponent(msg);
    return true;
  }
  function show(d){
    if(d.open)return;
    if(d===dialog)form.reset();
    d.style.removeProperty('translate');
    d.classList.remove('sale');
    d.showModal();
    d.scrollTop=0;
    if(d===dialog)contact();
    one('[data-cerrar]',d).focus({preventScroll:true});
  }
  function close(d,immediate=false){
    if(!d.open)return;
    function done(){
      clearTimeout(d._timeout);
      d.classList.remove('sale');
      d.style.removeProperty('translate');
      d.close();
      if(d===dialog){form.reset();contact()}
    }
    if(reduce.matches || immediate){done();return}
    if(d.classList.contains('sale'))return;
    d.classList.add('sale');
    if(d===dialog)wa.removeAttribute('href');
    d._timeout=setTimeout(done,165);
  }
  if(dialog.showModal){
    all('[data-contacto]').forEach(button=>button.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
      e.preventDefault();
      if(menu.open)close(menu,true);
      source=button.dataset.contacto;
      show(dialog);
      signal('consulta_abierta');
    }));
    one('[data-menu]').addEventListener('click',()=>show(menu));
    all('nav a',menu).forEach(a=>a.addEventListener('click',()=>close(menu,true)));
    one('[data-indice-movil]').addEventListener('click',()=>show(quick));
    all('nav a',quick).forEach(a=>a.addEventListener('click',()=>{
      close(quick,true);
      if(a.hash==='#fuentes')one('#fuentes').open=true;
    }));
    [menu,dialog,quick].forEach(d=>{
      one('[data-cerrar]',d).addEventListener('click',()=>close(d));
      d.addEventListener('cancel',e=>{e.preventDefault();close(d)});
      d.addEventListener('click',e=>{if(e.target===d)close(d)});
      const grip=one('.agarre',d);
      let start=null;
      grip.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        start=e.clientY;
        grip.setPointerCapture(e.pointerId);
      });
      grip.addEventListener('pointermove',e=>{
        if(start===null||reduce.matches)return;
        d.style.translate='0 '+Math.max(0,e.clientY-start)+'px';
      });
      function release(e){
        if(start===null)return;
        if(e.type==='pointerup' && e.clientY-start>60)close(d);
        else d.style.removeProperty('translate');
        start=null;
      }
      grip.addEventListener('pointerup',release);
      grip.addEventListener('pointercancel',release);
    });
    form.addEventListener('change',contact);
    form.addEventListener('submit',e=>e.preventDefault());
    wa.addEventListener('click',e=>{
      if(!contact()||dialog.classList.contains('sale')){e.preventDefault();return}
      signal('whatsapp_click');
    });
    window.addEventListener('pagehide',()=>[dialog,menu,quick].forEach(d=>close(d,true)));
  }

  if(home){
    // Tira de ilustraciones navegable con un dedo, selección explícita y teclado.
    const row=one('.fila-amigos'), choices=all('.opcion',row), stage=one('.escena[data-swipe]'), portrait=one('.retrato',stage);
    const mainPhoto=one('.amigo',stage), open=one('#abrir-caso'), question=one('#caso-activo');
    const position=one('#actual'), label=one('.autografo span'), count=choices.length;
    let current=0, serial=0;
    function reveal(item){
      const outer=row.getBoundingClientRect(),b=item.getBoundingClientRect();
      const pads=20;
      if(b.left<outer.left+pads-2||b.right>outer.right-pads+2){
        row.scrollTo({left:row.scrollLeft+b.left-outer.left-(outer.width-b.width)/2,behavior:soft()});
      }
    }
    function choose(index,animate=true,focus=false,remember=true){
      const target=(index+count)%count, el=choices[target], d=el.dataset;
      const prev=current;
      current=target;
      choices.forEach((button,j)=>{
        button.setAttribute('aria-pressed',String(target===j));
        button.tabIndex=j===target?0:-1;
      });
      position.textContent=String(current+1).padStart(2,'0');
      if(focus)el.focus({preventScroll:true});
      if(animate)reveal(el);
      if(remember)saveState();
      if(prev===current)return;
      stage.classList.add('estable');
      const ticket=++serial;
      const dx=(target-prev+count)%count>count/2?-1:1;
      const lively=d.trato!=='calma' && animate;
      const thumb=one('img',el).getAttribute('src');
      portrait.dataset.fondo=d.fondo;
      portrait.dataset.modo=d.trato;
      if(!lively)for(const prop of ['--x','--y','--prof'])portrait.style.removeProperty(prop);
      document.body.dataset.color=d.fondo;
      label.textContent=d.nombre;
      question.textContent=d.caso;
      one('span',open).textContent='Leer el caso de '+d.nombre;
      open.href=route(d.slug);
      mainPhoto.alt=d.nombre+', '+d.animal;
      mainPhoto.src=thumb;
      const full=new Image();
      full.decoding='async';
      full.src=d.grande;
      const ready=()=>{if(ticket===serial && full.naturalWidth>0)mainPhoto.src=d.grande};
      if(full.decode)full.decode().then(ready,()=>{if(full.complete)ready()});
      else if(full.complete)ready();
      else full.onload=ready;
      if(lively){
        timed(mainPhoto,[{opacity:.32,translate: (dx*28)+'px 6px',rotate:(dx*3)+'deg',scale:.94},{opacity:1,translate:'0 0',rotate:'0deg',scale:1}],370);
        timed(one('.autografo'),[{opacity:0,scale:.8},{opacity:1,scale:1.05,offset:.75},{scale:1}],440);
        timed(question,[{opacity:.45,translate:'0 5px'},{opacity:1,translate:'0 0'}],280);
      }else if(animate){
        mainPhoto.getAnimations().forEach(a=>a.cancel());
        timed(question,[{opacity:.7},{opacity:1}],180);
      }
    }
    choices.forEach((el,i)=>{
      el.addEventListener('click',()=>choose(i));
      el.tabIndex=i?-1:0;
    });
    row.addEventListener('keydown',e=>{
      const j=({ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:count-1})[e.key];
      if(typeof j==='number'){e.preventDefault();choose(j,true,true)}
    });
    let pointer,avoidUntil=0;
    all('[data-paso]').forEach(b=>b.addEventListener('click',e=>{
      if(b.closest('.escena')&&e.detail>0&&performance.now()<avoidUntil)return;
      choose(current+Number(b.dataset.paso));
    }));
    const touch=one('.tocar');
    stage.addEventListener('pointerdown',e=>{
      if(!e.isPrimary || e.button!==0)return;
      pointer={x:e.clientX,y:e.clientY,id:e.pointerId};
      touch.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove',e=>{
      if(pointer?.id!==e.pointerId||reduce.matches||portrait.dataset.modo==='calma')return;
      const dx=e.clientX-pointer.x;
      if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(e.clientY-pointer.y))mainPhoto.style.translate=Math.max(-18,Math.min(18,dx*.2))+'px 0';
    });
    function finishSwipe(e){
      if(e.pointerId!==pointer?.id)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
      pointer=null;
      mainPhoto.style.removeProperty('translate');
      if(e.type==='pointerup'&&Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.2){
        avoidUntil=performance.now()+400;
        choose(current+(dx<0?1:-1));
      }else if(Math.abs(dx)>9||Math.abs(dy)>9) avoidUntil=performance.now()+360;
    }
    stage.addEventListener('pointerup',finishSwipe);
    stage.addEventListener('pointercancel',finishSwipe);
    stage.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||pointer||reduce.matches||portrait.dataset.modo==='calma')return;
      const box=stage.getBoundingClientRect();
      portrait.style.setProperty('--x',((e.clientX-box.left)/box.width-.5)*14+'px');
      portrait.style.setProperty('--y',((e.clientY-box.top)/box.height-.5)*12+'px');
    });
    stage.addEventListener('pointerleave',()=>{portrait.style.removeProperty('--x');portrait.style.removeProperty('--y')});

    const input=one('#buscar'), chips=all('[data-filtro]'), clear=one('#limpiar'), counter=one('#cuenta');
    // Misma búsqueda para “perras”, “perro”, “perrita” y para variantes frecuentes.
    const tokens=s=>normalize(s)
      .replace(/\bperr(?:it)?[ao]s?\b/g,'perro')
      .replace(/\bgat(?:it)?[ao]s?\b/g,'gato')
      .replace(/\b(duen|vecin|veterinari|suelt|perdid|enferm|atropellad|herid|abandonad|encontrad)[oa]s?\b/g,'$1o')
      .replace(/\b([a-z]{4,}[aeo])s\b/g,'$1')
      .replace(/\bani *(\d{1,3})\b/g,(_,n)=>'ani'+n.padStart(3,'0'));
    const items=all('#resultados li').map(el=>({el,topic:el.dataset.tema,text:tokens(el.textContent+' '+el.dataset.claves)}));
    const comunes=new Set('mi mis de un una el la me en por los su sus es y del a al con que para le las lo sin se mascota mascotas animal animales'.split(' '));
    let filter='';
    function filterCases(motion=true){
      const words=tokens(input.value).split(' ').filter(w=>w&&!comunes.has(w));
      let found=0;
      for(const item of items){
        const match=(!filter||filter===item.topic)&&words.every(w=>item.text.includes(w));
        if(match){
          const changed=item.el.hidden;
          item.el.hidden=false;
          if(motion&&changed&&found<6)timed(item.el,[{opacity:.3,translate:'0 5px'},{opacity:1,translate:'0 0'}],220+found*26);
          found++;
        }else item.el.hidden=true;
      }
      chips.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filtro===filter)));
      clear.hidden=!input.value;
      one('#vacio').hidden=found>0;
      counter.textContent=found===1?'1 caso':found?found+' casos':'No encontramos coincidencias';
    }
    function saveState(){
      const state={...(history.state||{}),mascota:{current,filter}};
      try{history.replaceState(state,'')}catch{}
    }
    function restoreState(){
      const saved=history.state?.mascota;
      if(saved){
        if(chips.some(el=>el.dataset.filtro===saved.filter))filter=saved.filter;
        if(Number.isInteger(saved.current)&&saved.current>=0&&saved.current<count&&saved.current!==current){
          choose(saved.current,false,false,false);
          const el=choices[current];
          row.scrollTo({left:el.offsetLeft-row.offsetLeft-row.clientWidth/2+el.clientWidth/2,behavior:'instant'});
        }
      }
      filterCases(false);
    }
    input.addEventListener('input',()=>filterCases());
    input.addEventListener('keydown',e=>{
      if(e.key==='Enter'){
        e.preventDefault();
        const visible=items.filter(it=>!it.el.hidden);
        if(visible.length===1)one('a',visible[0].el).click();else input.blur();
      }
    });
    clear.addEventListener('click',()=>{input.value='';filterCases();input.focus({preventScroll:true})});
    one('#restablecer').addEventListener('click',()=>{filter='';input.value='';filterCases();saveState();chips[0].scrollIntoView({block:'nearest',inline:'nearest',behavior:soft()});chips[0].focus({preventScroll:true})});
    chips.forEach(b=>b.addEventListener('click',()=>{
      filter=b.dataset.filtro;
      filterCases();
      b.scrollIntoView({inline:'nearest',block:'nearest',behavior:soft()});
      saveState();
    }));
    one('[data-buscar]').addEventListener('click',e=>{e.preventDefault();one('#casos').scrollIntoView({behavior:soft()});input.focus({preventScroll:true})});
    window.addEventListener('pageshow',restoreState);
    restoreState();
  }else{
    const toc=one('.toc-movil');
    all('a',toc).forEach(a=>a.addEventListener('click',()=>{toc.open=false}));
    window.addEventListener('beforeprint',()=>{const box=one('#fuentes');box.dataset.previous=String(box.open);box.open=true});
    window.addEventListener('afterprint',()=>{const box=one('#fuentes');box.open=box.dataset.previous==='true'});
  }


  const hero=one('.retrato'), progress=one('.avance span');
  const sections=all('.cuerpo section'), indexLinks=all('.sumario a');
  let frame=0, active='', yStart=[], end=0;
  function measure(){
    yStart=sections.map(el=>el.getBoundingClientRect().top+scrollY);
    end=sections.length?one('#fuentes').getBoundingClientRect().top+scrollY-innerHeight*.65:0;
    requestFrame();
  }
  function paint(){
    frame=0;
    if(!reduce.matches&&hero.dataset.modo!=='calma'&&scrollY<innerHeight*1.6)
      hero.style.setProperty('--prof',Math.min(26,Math.max(0,scrollY*.064))+'px');
    if(!progress)return;
    progress.style.transform='scaleX('+Math.min(1,Math.max(0,scrollY/Math.max(1,end)))+')';
    const pos=scrollY+Math.min(innerHeight*.35,225);
    let n=yStart.length-1;
    while(n>0&&pos<yStart[n])n--;
    const cur='#'+sections[n].id;
    if(cur===active)return;
    active=cur;
    indexLinks.forEach(a=>{if(a.getAttribute('href')===cur)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
  }
  function requestFrame(){if(!frame)frame=requestAnimationFrame(paint)}
  window.addEventListener('scroll',requestFrame,{passive:true});
  window.addEventListener('resize',measure,{passive:true});
  if(!home&&window.ResizeObserver)new ResizeObserver(measure).observe(one('article'));
  if(document.fonts)document.fonts.ready.then(measure);
  if(window.IntersectionObserver){
    const io=new IntersectionObserver(entries=>entries.forEach(item=>{
      item.target.classList.toggle('en-pausa',!item.isIntersecting);
    }));
    for(const item of all('.retrato,.anuncio'))io.observe(item);
  }
  if(reduce.addEventListener)reduce.addEventListener('change',()=>{
    for(const prop of ['--prof','--x','--y'])hero.style.removeProperty(prop);
    measure();
  });
  root.classList.add('js');
  if(home&&location.hash==='#buscar')one('#buscar').focus({preventScroll:true});
  if(location.hash){
    const mark=document.getElementById(location.hash.slice(1));
    if(mark&&scrollY<1&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward')
      requestAnimationFrame(()=>mark.scrollIntoView({behavior:'instant'}));
  }
  measure();
})();
