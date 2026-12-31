'use strict';
// Un gesto táctil equivale a cerrar con la cruz. Se respeta la cancelación
// nativa de cada diálogo y nunca se pulsa su acción primaria.
(()=>{
 let drag=null;
 const menus=new WeakMap(),animations=new WeakMap();
 window.CyAMenuDeslizable=(element,close)=>menus.set(element,close);
 const finish=(dismiss=false)=>{
   const g=drag;if(!g)return;
   drag=null;g.controller.abort();
   const el=g.el;
   if(!g.moved)return;
   el.style.removeProperty('translate');
   const valid=()=>el.isConnected&&el.firstElementChild===g.first&&
     (el.open||menus.has(el))&&!el.closest('[inert]');
   if(!valid())return;
   function end(){
     if(!dismiss||!valid())return;
     if(menus.has(el))menus.get(el)();
     else if(el.requestClose)el.requestClose();
     else if(el.dispatchEvent(new Event('cancel',{cancelable:true})))el.close();
   }
   if(g.reduce||!el.animate)return end();
   const to=dismiss?Math.max(g.dy+20,innerHeight-g.top):0;
   const a=el.animate([{translate:'0 '+g.dy+'px'},{translate:'0 '+to+'px'}],
      {duration:dismiss?180:195,easing:'cubic-bezier(.25,.72,.2,1)'});
   animations.set(el,a);
   a.onfinish=()=>{if(animations.get(el)===a){animations.delete(el);end()}};
 };
 const start=e=>{
   finish();
   if(e.touches.length!==1||window.visualViewport?.scale>1.01||window.getSelection()?.isCollapsed===false)return;
   const path=e.composedPath(),t=path[0];
   if(!t?.closest||t.closest('input,textarea,select,[contenteditable=true],canvas,a,[role=slider],[role=switch]'))return;
   const el=path.find(node=>menus.has(node)||node.matches?.('dialog[open]:not(#confirm,#agenda-dialog)'));
   if(!el||el.closest('[inert]')||el.matches('.portrait-open')||animations.has(el))return;
   const top=t.closest('.modal-head,.co-header,.finder-input,dialog>header');
   const p=e.touches[0],r=el.getBoundingClientRect();
   if(p.clientY<r.top||p.clientY>r.bottom||p.clientX<r.left||p.clientX>r.right)return;
   if(!top){
     if(t.closest('button:not(.topic,[role=option]),label:has(input):not(.topic),[role=button]'))return;
     // Desplazar la lista hacia su comienzo no debe cerrar el panel en
     // ese mismo gesto. En el título siempre se puede arrastrar.
     for(const n of path){
       if(n.scrollTop>1)return;
       if(n===el)break;
     }
   }else if(t.closest('button'))return;
   const controller=new AbortController(),signal=controller.signal;
   const g=drag={controller,el,first:el.firstElementChild,top:r.top,x:p.clientX,y:p.clientY,
     id:p.identifier,start:e.timeStamp,dy:0,moved:false,
     limit:Math.max(64,Math.min(112,r.height*.19)),reduce:matchMedia('(prefers-reduced-motion: reduce)').matches};
   const move=ev=>{
     const point=ev.touches[0];
     if(ev.touches.length!==1||point.identifier!==g.id||!ev.cancelable)return finish();
     const dx=Math.abs(point.clientX-g.x),dy=point.clientY-g.y;
     if(!g.moved){
       if(Math.max(dx,Math.abs(dy))<7)return;
       if(dy<7||dy<dx*1.35)return finish();
       g.moved=true;
     }
     ev.preventDefault();
     g.dy=Math.max(0,dy);
     if(!g.reduce)el.style.translate='0 '+g.dy+'px';
   };
   document.addEventListener('touchmove',move,{capture:true,passive:false,signal});
   document.addEventListener('touchend',ev=>{
     if(!g.moved||ev.touches.length)return finish();
     if(ev.cancelable)ev.preventDefault();
     finish(g.dy>=g.limit||(g.dy>=48&&g.dy/Math.max(1,ev.timeStamp-g.start)>.58));
   },{capture:true,passive:false,signal});
   const stop=()=>finish();
   document.addEventListener('touchcancel',stop,{capture:true,passive:true,signal});
   el.addEventListener('close',stop,{once:true,signal});
   window.addEventListener('blur',stop,{once:true,signal});
 };
 document.addEventListener('touchstart',start,{passive:true,capture:true});
})();
