'use strict';
// Una sola lista para todos los campos. El foco permanece en el botón mientras se navega.
const Choices=(()=>{
  const sameLabel=items=>items.map(text=>[text,text]);
  const groups={
    payment:sameLabel(['Efectivo','Transferencia','Tarjeta de crédito','Tarjeta de débito','A convenir','Otro']),
    dayType:[['corridos','Días corridos'],['hábiles','Días hábiles']],
    docType:sameLabel(['DNI','CUIT']),
    iva:[['','Sin especificar'],...sameLabel(['Consumidor final','Monotributista','Responsable inscripto','IVA exento','No alcanzado'])]
  };
  const menu=document.getElementById('choiceMenu');
  const options=field=>groups[field.dataset.choice];
  let control=null,current=0,prefix='',lastKey=0,frame=0;
  function set(field,value){
    if(!field.dataset.choice){field.value=value;return}
    const [key,label]=options(field).find(([k])=>k===value)||options(field)[0];
    field.value=key;
    field.firstElementChild.textContent=label;
  }
  function close(){
    if(!control)return;
    control.removeAttribute('aria-activedescendant');
    control.setAttribute('aria-expanded','false');
    control=null;prefix='';
    menu.hidden=true;
    menu.replaceChildren();
  }
  function highlight(index){
    current=Math.max(0,Math.min(menu.children.length-1,index));
    const item=menu.children[current];
    for(const choice of menu.children)choice.classList.toggle('active',choice===item);
    control.setAttribute('aria-activedescendant',item.id);
    const top=item.offsetTop-5,end=item.offsetTop+item.offsetHeight+5;
    if(top<menu.scrollTop)menu.scrollTop=top;
    else if(end>menu.scrollTop+menu.clientHeight)menu.scrollTop=end-menu.clientHeight;
  }
  function position(){
    if(!control)return;
    const r=control.getBoundingClientRect(),v=window.visualViewport;
    const x=v?.offsetLeft||0,y=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight;
    const bar=document.querySelector(document.getElementById('nuevo').hidden?'.savebar':'.summary');
    const limit=getComputedStyle(bar).position==='fixed'?Math.min(y+h,bar.getBoundingClientRect().top):y+h;
    if(!r.width||r.bottom<=y||r.top>=limit){close();return}
    const width=Math.min(Math.max(146,r.width),w-20);
    menu.style.width=width+'px';
    menu.style.left=Math.max(x+10,Math.min(r.left,x+w-width-10))+'px';
    const below=limit-r.bottom-14,above=r.top-y-14;
    const up=below<menu.scrollHeight+2&&above>below;
    menu.style.maxHeight=Math.min(328,Math.max(52,up?above:below))+'px';
    menu.style.top=(up?r.top-6-menu.offsetHeight:r.bottom+6)+'px';
    menu.classList.toggle('above',up);
  }
  function reposition(){
    if(!control||frame)return;
    frame=requestAnimationFrame(()=>{frame=0;position()});
  }
  function open(field){
    close();
    field.focus({preventScroll:true});
    control=field;
    field.setAttribute('aria-expanded','true');
    menu.setAttribute('aria-label',field.getAttribute('aria-label'));
    let initial=0;
    options(field).forEach(([key,text],i)=>{
      const item=document.createElement('div');
      item.id='choice-'+i;
      item.setAttribute('role','option');
      item.setAttribute('aria-selected',String(key===field.value));
      item.textContent=text;
      if(key===field.value)initial=i;
      menu.append(item);
    });
    menu.hidden=false;
    position();
    if(control)highlight(initial);
  }
  function select(index){
    const field=control;
    const value=options(field)[index][0];
    close();
    field.focus({preventScroll:true});
    if(value===field.value)return;
    set(field,value);
    for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}));
  }
  function keydown(e){
    const field=e.currentTarget;
    if(e.ctrlKey||e.metaKey||e.isComposing)return;
    if(e.key==='Tab'){close();return}
    if(e.key==='Escape'){
      if(control){e.preventDefault();e.stopPropagation();close()}
      return;
    }
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if(!e.repeat)control===field?select(current):open(field);
      return;
    }
    const arrow=e.key==='ArrowDown'||e.key==='ArrowUp';
    if(arrow||e.key==='Home'||e.key==='End'){
      e.preventDefault();
      if(control!==field){open(field);if(arrow)return}
      if(!control)return;
      if(e.key==='Home')highlight(0);
      else if(e.key==='End')highlight(menu.children.length-1);
      else highlight(current+(e.key==='ArrowDown'?1:-1));
    }else if(e.key.length===1&&!e.altKey){
      e.preventDefault();
      if(control!==field)open(field);
      if(!control)return;
      const now=Date.now(),key=e.key.toLocaleLowerCase('es');
      prefix=(now-lastKey>700||prefix===key?'':prefix)+key;
      lastKey=now;
      const items=options(field);
      for(let step=1;step<=items.length;step++){
        const i=(current+step)%items.length;
        if(items[i][1].toLocaleLowerCase('es').startsWith(prefix)){highlight(i);break}
      }
    }
  }
  function init(icon){
    for(const field of document.querySelectorAll('[data-choice]')){
      field.setAttribute('role','combobox');
      field.setAttribute('aria-haspopup','listbox');
      field.setAttribute('aria-expanded','false');
      field.setAttribute('aria-controls',menu.id);
      field.innerHTML='<span></span>'+icon('chevron-down');
      field.addEventListener('click',()=>control===field?close():open(field));
      field.addEventListener('keydown',keydown);
    }
    menu.addEventListener('mousedown',e=>e.preventDefault());
    menu.addEventListener('click',e=>{
      const item=e.target.closest('[role=option]');
      if(item&&control)select([...menu.children].indexOf(item));
    });
    const outside=e=>{
      if(control&&!control.contains(e.target)&&!menu.contains(e.target))close();
    };
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('focusin',outside);
    window.addEventListener('blur',close);
    window.addEventListener('scroll',reposition,{passive:true});
    window.addEventListener('resize',reposition);
    window.visualViewport?.addEventListener('resize',reposition);
    window.visualViewport?.addEventListener('scroll',reposition);
  }
  return {init,set,close};
})();
