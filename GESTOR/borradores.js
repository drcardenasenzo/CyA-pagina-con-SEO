/* Un borrador conserva también las entradas incompletas, sin validar ni emitir el PDF. */
window.mountBudgetDrafts=function(work,services){
  'use strict';
  const {el,addCost,refresh,notify,confirmAction}=services;
  const form=el('budget-form'),picker=el('draft-list'),status=el('draft-status');
  const create=el('draft-new'),remove=el('draft-delete'),costs=el('budget-cost-list');
  const fields=['scope','mode','amount','installments','first-due','date','notes'];
  const costFields=['concept','amount','when','date'];
  const actions=new AbortController();
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:actions.signal});
  const field=name=>el('budget-'+name);
  let drafts=[],selected=null,dirty=false,busy=false,saving,debounce,retry;
  let ready=false,closed=false,autoSelect=true,deferred=false;
  function read(){
    const data=Object.fromEntries(fields.map(name=>[name,field(name).value]));
    data.costs=Array.from(costs.children,row=>Object.fromEntries(costFields.map(name=>
      [name,row.querySelector('.budget-cost-'+name).value])));
    return data;
  }
  function choose(item){
    selected=item||null;
    const data=item?.data||{mode:'pesos',installments:'1','first-due':'acceptance'};
    for(const name of fields)field(name).value=data[name]??'';
    field('first-due').dispatchEvent(new Event('change'));
    costs.replaceChildren();
    for(const value of data.costs||[])addCost(value);
    el('bq-validation')?.remove();
    form.querySelectorAll('[aria-describedby="bq-validation"]').forEach(e=>{
      e.removeAttribute('aria-invalid');e.removeAttribute('aria-describedby');
    });
    refresh();
    deferred=false;
    options();
    status.textContent=item?'Guardado en el estudio':'Guardado automático';
  }
  function options(){
    const items=drafts.map(item=>{
      const scope=item.data.scope.trim().replace(/\s+/g,' ');
      const label=scope.length>45?scope.slice(0,44)+'…':scope||'Sin título';
      const date=new Date(item.updated).toLocaleString('es-AR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
      return new Option(label+' · '+date,item.id);
    });
    if(!selected||!drafts.some(x=>x.id===selected.id))items.unshift(new Option(selected?'Borrador en edición':'Nuevo presupuesto',''));
    picker.replaceChildren(...items);
    picker.value=drafts.some(x=>x.id===selected?.id)?selected.id:'';
    picker.disabled=busy||!ready||items.length<2;
    remove.disabled=busy||!selected||dirty||!!saving;
    create.disabled=busy;
  }
  function reconcile(){
    if(closed||!ready)return;
    options();
    if(dirty||saving||busy)return;
    const next=autoSelect?drafts[0]:drafts.find(x=>x.id===selected?.id);
    if(next?.id===selected?.id&&next?.rev===selected?.rev){
      status.textContent=selected?'Guardado en el estudio':'Guardado automático';
      return;
    }
    if(form.contains(document.activeElement)){
      deferred=true;
      status.textContent='Hay cambios en otro dispositivo';
      return;
    }
    if(next)autoSelect=false;
    choose(next);
  }
  function changed(){
    if(closed||busy)return;
    autoSelect=false;
    dirty=true;remove.disabled=true;
    clearTimeout(debounce);clearTimeout(retry);
    status.textContent='Guardando…';
    debounce=setTimeout(flush,750);
  }
  async function flush(){
    if(closed)return false;
    clearTimeout(debounce);clearTimeout(retry);
    if(saving)return (await saving)&&flush();
    if(!dirty)return true;
    const id=selected?.id||crypto.randomUUID(),rev=selected?.rev||0;
    dirty=false;
    status.textContent='Guardando…';
    saving=work.saveDraft(id,rev,read()).then(({draft,conflict})=>{
      if(closed)return false;
      selected=draft;
      if(conflict)notify('El borrador cambió en otro dispositivo. Guardamos su edición como una copia.');
      return true;
    }).catch(error=>{
      if(closed)return false;
      dirty=true;
      const full=error.message==='size';
      status.textContent=full?'Sin espacio. No se guardó el borrador.':'Sin sincronizar. Mantenga abierta esta ventana.';
      if(!full&&error.code!=='permission-denied')retry=setTimeout(flush,30000);
      return false;
    }).finally(()=>{
      saving=null;
      reconcile();
    });
    return saving;
  }
  async function switchTo(id,deleting){
    if(closed||busy)return;
    busy=true;options();form.inert=true;
    try{
      if(!await flush()||closed)return;
      if(deleting){
        if(selected?.id!==id||selected.rev!==deleting.rev){
          notify('El borrador cambió. Revisalo antes de eliminarlo.','error');
          return;
        }
        await work.removeDraft(id,deleting.rev);
        id='';
      }
      if(closed)return;
      autoSelect=false;
      choose(drafts.find(x=>x.id===id));
    }catch{
      if(!closed)notify('No se pudo eliminar el borrador. Revisá la conexión y la última versión.','error');
    }finally{
      busy=false;form.inert=false;
      if(!closed)reconcile();
    }
  }
  for(const event of ['input','change'])on(form,event,e=>{
    if(e.target!==field('uma-value'))changed();
  });
  on(form,'focusout',()=>queueMicrotask(()=>{
    if(!form.contains(document.activeElement)){
      if(dirty)flush();else if(deferred)reconcile();
    }
  }));
  on(document,'visibilitychange',()=>{if(document.hidden&&dirty)flush()});
  on(window,'online',()=>{if(dirty)flush()});
  on(picker,'change',()=>switchTo(picker.value));
  on(create,'click',()=>switchTo(''));
  on(remove,'click',()=>{
    const requested=selected;
    if(requested)confirmAction('Se eliminará este borrador de ambas cuentas y de todos los dispositivos.',
      ()=>switchTo(requested.id,requested),'¿Eliminar borrador?','Eliminar');
  });
  return {
    changed,flush,
    sync(items){drafts=items;ready=true;reconcile()},
    unavailable(){status.textContent='No se pudieron sincronizar los borradores.'},
    get pending(){return dirty||!!saving||busy},
    get unsaved(){return dirty||!!saving},
    close(){
      closed=true;actions.abort();clearTimeout(debounce);clearTimeout(retry);
      picker.replaceChildren();costs.replaceChildren();form.reset();form.inert=false;
    }
  };
};
