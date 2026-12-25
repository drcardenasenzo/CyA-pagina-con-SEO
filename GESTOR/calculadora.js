/* Los cálculos en curso son de sesión. La UMA y las constancias emitidas son del estudio. */
window.mountCyAFees = function(root,services) {
  'use strict';
  const {picker,notify,confirmAction,transfer,icon}=services;
  const api=window.CyAFees, receipt=window.CyAReceipt;
  if(!api||!receipt)throw Error('No se pudo abrir Calculadora. Actualizá el gestor.');
  const {calculate,money,exact,fmt,today,dateLabel,modes,parseRate}=api;
  const ui=(tag,cl='',text='')=>{
    const e=document.createElement(tag);
    if(cl)e.className=cl;
    if(text)e.textContent=text;
    return e;
  };
  const symbol=id=>{const span=ui('span','hc-icon');span.innerHTML=icon(id);return span};
  function button(text,action,cl='',glyph=''){
    const b=ui('button',cl);
    b.type='button';
    if(glyph)b.append(symbol(glyph));
    b.append(document.createTextNode(text));
    b.onclick=action;return b;
  }
  function details(label,name,content,open=false){
    const d=ui('details','hc-expand hc-'+name+'-toggle'),s=ui('summary','',label);
    const action=ui('span','hc-disclosure');
    action.setAttribute('aria-hidden','true');
    s.append(action);
    d.open=expanded[name]??open;
    d.ontoggle=()=>{if(d.isConnected)expanded[name]=d.open};
    d.append(s,content);return d;
  }
  function pair(key,value,cl=''){
    const line=ui('div','hc-pair '+cl);
    line.append(ui('span','',key),ui('strong','',value));return line;
  }
  function anchor(label,url){
    const a=ui('a','',label);a.href=url;a.target='_blank';a.rel='noreferrer noopener';return a;
  }
  let expanded={},saved=services.history(),current={},report,fields,result;
  let rateValue='',editingRate=false;
  function loadRate(){
    const v=parseRate(services.rate());
    rateValue=v?fmt(v,2,true):'';
    editingRate=false;
  }
  function rememberRate(){
    if(!editingRate)return;
    const v=parseRate(rateValue);
    if(!v)return;
    editingRate=false;
    rateValue=fmt(v,2,true);
    services.saveRate(v.decimal(2));
  }
  function syncRate(){
    if(editingRate||!report)return;
    const previous=rateValue;
    loadRate();
    if(previous===rateValue)return;
    for(const draft of drafts.values())delete draft.gradeOK;
    const entry=root.querySelector('#hc-manualRate');
    if(entry)entry.value=rateValue;
    recalculate();
  }
  // Confirmar también al salir con el campo todavía activo en un celular.
  const onVisibility=()=>{if(document.hidden)rememberRate()};
  window.addEventListener('pagehide',rememberRate);
  document.addEventListener('visibilitychange',onVisibility);
  loadRate();
  const drafts=new Map();
  const shareEnabled=receipt.canShare();
  let lastDealKind='',ordinaryKind='general';
  let mode='estimate',kind='general';
  const draftKey=()=>mode==='pay'?'pay':mode+'-'+kind;
  function loadDraft(){
    current=drafts.get(draftKey())||{mode,kind,date:today()};
    drafts.set(draftKey(),current);
  }
  loadDraft();
  const values=()=>calculate({...current,manualRate:rateValue});
  function restoreFocus(id,previousTop){
    const target=[...root.querySelectorAll('[id]')].find(x=>x.id===id);
    if(!target)return;
    target.focus({preventScroll:true});
    if(previousTop!=null&&target.getBoundingClientRect().top>innerHeight-50)
      target.scrollIntoView({block:'center'});
  }
  function set(key,value,id){
    const before=document.getElementById(id)?.getBoundingClientRect().top;
    if(key==='mode'||key==='kind'){
      const previous=current;
      if(key==='mode'){
        if(mode==='agreement')lastDealKind=kind;
        else if(mode!=='pay')ordinaryKind=kind;
        mode=value;
        if(mode==='agreement'){
          kind=previous.kind==='food'?'food':previous.kind==='general'&&previous.amount?'general':lastDealKind||'food';
        }else if(mode!=='pay')kind=ordinaryKind;
      }else kind=value;
      if(!drafts.has(draftKey())){
        const sameKind=previous.kind===kind;
        let carry={date:previous.date};
        if(mode==='agreement'&&sameKind){
          // Comparar sin trasladar etapas, homologación, propuestas ni reducciones de otro cálculo.
          const keys=kind==='food'?['quota','quotaType','income','deduct','percent','quotaMin','evidence','components','people','inKind','extraInfo']:['amount'];
          if(kind==='food'&&previous.action==='change')keys.push('action','change','oldQuota','newQuota','affected');
          for(const k of [...keys,'role','regime','scope'])if(previous[k]!==undefined)carry[k]=previous[k];
        }else if(key==='mode'&&sameKind&&mode!=='pay'&&previous.mode!=='pay'&&previous.mode!=='agreement'){
          carry={...previous};
        }
        drafts.set(draftKey(),{...carry,mode,kind});
      }
      loadDraft();
    }else {
      current[key]=value;
      if(mode==='agreement'&&key==='channel')delete current.timing;
      if(mode==='agreement'&&['action','change'].includes(key)){
        delete current.ask;delete current.askUMA;delete current.askARS;
      }
      if(['origin','breakdown'].includes(key))delete current.outcome;
      if(['decision','firstUnit'].includes(key)){
        delete current.firstFee;delete current.firstARS;delete current.firstRate;
      }
      if(key==='stage'||key==='outcome')delete current.stageNote;
      if(key==='incidentRule'||key==='change'){
        delete current.incidentLow;delete current.incidentHigh;delete current.precedent;
      }
    }
    if(!['gradeOK','ask','askUnit','approval'].includes(key))delete current.gradeOK;
    expanded={...expanded,archive:false};
    paint();
    restoreFocus(id,before);
  }
  function segment(row){
    const box=ui('div','hc-segment hc-'+row.key);
    box.setAttribute('role','group');box.setAttribute('aria-label',row.label);
    for(const [value,name] of Object.entries(row.list)){
      const id='hc-'+row.key+'-'+value;
      const b=button(name,()=>set(row.key,value,id));
      if(row.key==='mode'&&['check','pay'].includes(value)){
        b.setAttribute('aria-label',name);
        b.replaceChildren(ui('span','hc-long',name),ui('span','hc-short',value==='pay'?'Al pago':'Controlar'));
      }
      b.id=id;b.setAttribute('aria-pressed',String(value===row.value));
      box.append(b);
    }
    return box;
  }
  function choice(row){
    const box=ui('div','hc-field hc-pick hc-'+row.key);
    const label=ui('label','',row.label);
    const select=ui('select');
    label.htmlFor=select.id='hc-'+row.key;
    for(const [value,text] of Object.entries(row.list))select.add(new Option(text,value,false,value===row.value));
    box.append(label,select);
    select.addEventListener('change',()=>set(row.key,select.value,select.id+'-trigger'));
    return box;
  }
  const assetKeys=i=>Object.keys(current).filter(k=>k.startsWith('asset'+i)&&!/\d/.test(k.charAt(('asset'+i).length)));
  function dropAsset(index,count){
    for(let i=index;i<count;i++){
      for(const k of assetKeys(i))delete current[k];
      for(const k of assetKeys(i+1))current[k.replace('asset'+(i+1),'asset'+i)]=current[k];
    }
    current.assetsCount=count-1;paint();
  }
  function field(row){
    if(row.type==='segment')return segment(row);
    if(row.type==='pick')return choice(row);
    if(row.type==='add'){
      const b=button(row.label,()=>{
        current.assetsCount=row.count+1;paint();
        root.querySelector('#hc-asset'+row.count+'type-trigger')?.scrollIntoView({block:'center'});
      },'hc-minor','plus');b.disabled=row.count>=50;return b;
    }
    if(row.type==='item'){
      const title=ui('div','hc-asset',row.label);
      if(row.count>1)title.append(button('Quitar',()=>dropAsset(row.index,row.count),'hc-minor','trash'));
      return title;
    }
    const isRate=row.key==='manualRate';
    const line=ui('div','hc-field hc-'+row.type+(isRate?' hc-rate':''));
    if(row.unit==='UMA')line.classList.add('hc-quantity');
    const label=ui('label','',row.label),entry=ui('input'),wrap=ui('div','hc-input');
    label.htmlFor=entry.id='hc-'+row.key;
    entry.autocomplete='off';entry.maxLength=row.type==='number'?25:145;
    entry.value=row.value;
    if(row.type==='date'){
      entry.type='date';entry.value=row.value;
      entry.onchange=()=>set(row.key,entry.value,entry.id);
    }else if(row.type==='number'){
      entry.inputMode='decimal';entry.spellcheck=false;
      entry.placeholder=row.hint||(row.optional?'0':'0,00');
      if(row.unit){
        const unit=ui('span','hc-unit',row.unit);
        unit.setAttribute('aria-hidden','true');
        wrap.append(unit);
      }
      entry.setAttribute('aria-label',row.label+(row.unit&&!row.label.endsWith('en pesos')?' en '+(row.unit==='$'?'pesos':row.unit):''));
    }else entry.placeholder=row.hint;
    wrap.append(entry);line.append(label,wrap);
    entry.oninput=()=>{
      if(isRate){
        editingRate=true;rateValue=entry.value;
        for(const draft of drafts.values())delete draft.gradeOK;
      }else current[row.key]=entry.value;
      if(!['askARS','askUMA'].includes(row.key))delete current.gradeOK;
      if(row.type==='date')return;
      recalculate();
    };
    if(row.type==='number'){
      if(row.value&&api.read(row.value))entry.value=fmt(api.read(row.value),6,true);
      entry.addEventListener('focus',()=>{
        const v=api.read(entry.value);
        if(v&&entry.value.includes('.'))entry.value=fmt(v,6,true).replaceAll('.','');
      });
      if(isRate){
        entry.addEventListener('change',rememberRate);
        entry.addEventListener('keydown',event=>{if(event.key==='Enter')entry.blur()});
      }
      entry.addEventListener('blur',()=>{
        const v=api.read(entry.value);
        if(v&&entry.value.trim()&&!report.errors.some(e=>e.key===row.key)){
          entry.value=fmt(v,row.unit==='$'?2:6,true);
          if(isRate)rememberRate();else current[row.key]=entry.value;
        }
      });
    }
    return line;
  }
  // Mantener el foco y el teclado al cambiar el tramo o recibir otra UMA.
  function recalculate(){
    report=values();
    const grade=report.rows.find(f=>f.key==='gradeOK');
    const old=root.querySelector('.hc-gradeOK');
    if(!grade)old?.remove();
    else if(!old||old.querySelector('select').value!==grade.value){
      const node=field(grade);
      if(old)old.replaceWith(node);else fields.querySelector('.hc-group-main').append(node);
      picker(node.querySelector('select'));
    }
    output();
  }
  function panelOf(group,rows){
    const panel=ui('div','hc-fields hc-group-'+group);
    for(const row of rows)panel.append(field(row));
    return panel;
  }
  function archive(){
    const list=ui('div','hc-log');
    for(const item of saved){
      const row=ui('div','hc-log-row');
      row.append(ui('strong','',item.title+' · '+item.id),ui('span','',dateLabel(item.date)+'  /  '+modes[item.mode]));
      const buttons=ui('div','hc-actions');
      buttons.append(button('Descargar',async()=>{
        try{
          const pdf=await services.pdf(item.id);
          if(report)receipt.download(pdf,item.id);
        }catch{if(report)notify('No se pudo descargar la constancia. Revisá la conexión y el historial.','error')}
      },'hc-minor','download'),
        button('Usar como copia',()=>{
          current={...item.input};
          mode=current.mode;kind=current.kind;
          if(!parseRate(rateValue)||parseRate(rateValue).cmp(parseRate(item.rate)))delete current.gradeOK;
          drafts.set(draftKey(),current);expanded={};paint();
        },'hc-minor'));
      row.append(buttons);list.append(row);
    }
    list.append(ui('p','hc-note','Se conservan las últimas 15 constancias del estudio. Las copias usan la UMA actual.'));
    return list;
  }
  function output(){
    const r=report,valid=!r.errors.length;
    const previous=result.querySelector('#hc-result');
    const block=ui('section','hc-result hc-card');
    block.id='hc-result';block.setAttribute('aria-label','Resultado');
    const title=ui('div','hc-result-head');
    title.append(ui('h2','',r.deal?r.deal.route:r.mode==='pay'?'Saldo al pago':r.mode==='check'?'Control de regulación':r.instance==='first'?
      (r.kind==='extra'?'Honorarios':r.reason?'Revisión del caso':'Primera instancia'):r.instance==='appeal'?'Alzada':'Instancia ulterior'));
    if(valid&&r.grade)title.append(ui('span','hc-grade','Art. 21 · Grado '+r.grade));
    block.append(title);
    const meter=ui('div','hc-meter');
    meter.setAttribute('role','status');meter.setAttribute('aria-live','polite');
    const uncertainty=r.errors[0]?.message||r.reason;
    const preview=!valid&&r.errors.every(e=>['gradeOK','askARS','askUMA'].includes(e.key));
    const parts=receipt.summary(r);
    for(const [idx,[what,value,ars]] of parts.entries()){
      const part=ui('div','hc-limit');
      part.append(ui('div','hc-caption',what));
      const amounts=ui('div','hc-amounts');
      const show=valid||preview;
      const amount=ui('strong',show&&(!ars&&r.mode!=='pay'||value.length>16)?'hc-smaller':'',show?value:'—');
      amounts.append(amount);
      if(ars&&show)amounts.append(ui('span','',ars));
      else if(!show&&!idx&&!r.reason)amounts.append(ui('span','hc-muted',r.mode==='pay'?'UMA':'UMA  /  ARS'));
      part.append(amounts);meter.append(part);
    }
    if(valid&&r.request){
      const proposed=ui('div','hc-proposed');
      proposed.append(ui('div','hc-caption','Honorarios solicitados a la contraparte'),ui('strong','',r.request.text));
      block.append(proposed);
    }
    block.append(meter);
    if((valid||preview)&&r.base&&!r.reason&&!r.deal?.change)block.append(pair('Base de cálculo',exact(r.base.div(r.rate)),'hc-base'));
    if((valid||preview)&&r.deal&&!r.reason){
      block.append(ui('p','hc-note hc-explain',r.deal.info));
      if(r.deal.notice)block.append(ui('p','hc-hint',r.deal.notice));
    }
    if(uncertainty)block.append(ui('p','hc-hint',uncertainty));

    if(valid&&r.comparison)block.append(ui('p','hc-status',r.comparison));
    const usefulWarnings=r.warnings.filter(w=>w!==uncertainty&&!w.startsWith('Art. 21. El piso'));
    if(valid||preview)for(const w of usefulWarnings)block.append(ui('p','hc-note hc-warning',w));
    const proof=ui('div','hc-proof');
    if(valid||preview){
      for(const [k,v] of r.steps)proof.append(pair(k,v));
      if(!r.steps.length&&r.reason)proof.append(ui('p','hc-note',r.reason));
      if(r.criterion&&!r.manual&&r.grade>1)proof.append(ui('p','hc-note',r.warnings.find(w=>w.startsWith('Art. 21. El piso'))));
      if(r.mode!=='pay')proof.append(ui('p','hc-note','Estimación sujeta a la labor acreditada y al criterio del tribunal. Sin IVA, aportes, gastos ni intereses por mora.'));
    }else proof.append(ui('p','hc-note','Al completar los datos se mostrarán la base, las operaciones y las normas aplicadas.'));
    const sources=ui('div','hc-links');
    for(const [name,url] of r.links)sources.append(anchor(name,url));
    proof.append(sources);
    block.append(details('Detalle del cálculo','proof',proof));
    const actions=ui('div','hc-delivery');
    const download=button(r.reason?'Descargar constancia de revisión':'Descargar constancia',()=>issuePDF(false),'hc-primary','download');
    download.id='hc-download';download.disabled=!valid;actions.append(download);
    if(shareEnabled&&r.deal&&!r.reason){
      const share=button('Compartir PDF',()=>issuePDF(true),'hc-share');
      share.id='hc-share';share.disabled=!valid;actions.append(share);
    }
    block.append(actions);
    if(r.kind==='extra'&&r.rows.some(f=>f.key==='extraKind'&&f.value==='settlement')){
      block.append(button('Calcular un acuerdo con la escala',()=>set('mode','agreement','hc-mode-agreement'),'hc-minor hc-deal-link'));
    }
    if(valid&&!r.reason&&mode==='estimate'&&(r.low||r.high)){
      const actions=ui('div','hc-transfer');
      actions.append(ui('p','hc-note','Usar como honorario fijo en una cuota. El presupuesto queda como borrador.'));
      for(const [v,label] of [[r.low,'Mínimo'],[r.high,'Máximo']]){
        if(!v||v.mul(r.rate).cmp('0.01')<0)continue;
        actions.append(button(label+' · '+money(v.mul(r.rate)),()=>transfer(v.mul(r.rate).decimal(),[r.title,r.subtitle].filter(Boolean).join(' · ')),'hc-minor'));
      }
      if(actions.children.length>1)block.append(details('Llevar a Presupuestos','transfer',actions));
    }
    if(previous)previous.replaceWith(block);else result.prepend(block);
    for(const e of root.querySelectorAll('[aria-invalid]'))e.removeAttribute('aria-invalid');
    for(const e of r.errors){
      const input=document.getElementById('hc-'+e.key);
      if(e.key==='manualRate'?rateValue:current[e.key])input?.setAttribute('aria-invalid','true');
      if(input?.closest('details')&&!input.closest('details').open&&e===r.errors[0])input.closest('details').open=true;
    }
  }
  async function issuePDF(share){
    rememberRate();
    const r=values();
    if(r.errors.length){report=r;output();return}
    const id=today().replaceAll('-','').slice(2)+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6,'0');
    const item={id,title:r.title,date:r.date,mode:r.mode,rate:r.rate.decimal(2),input:{...current},issued:today()};
    let pdf;
    try{
      pdf=receipt.create(r,id,item.issued);
      if(share){
        const file=new File([pdf],'Constancia-CyA-'+id+'.pdf',{type:'application/pdf'});
        if(!navigator.canShare({files:[file]}))throw Error('Formato no disponible');
        await navigator.share({title:r.request?'Propuesta de honorarios':'Constancia de honorarios',files:[file]});
        if(!report)return;
      }else receipt.download(pdf,id);
    }catch(error){
      if(error.name==='AbortError')return;
      notify(share?'No se pudo compartir. Descargá la constancia para adjuntarla.':'No se pudo generar la constancia. Revisá los datos y reintentá.','error');
      return;
    }
    try{
      await services.issue(item,pdf);
      if(report)notify('Constancia '+id+' guardada en el historial.');
    }catch{
      if(report)notify('Se generó el PDF, pero no se guardó en el historial. Conservá el archivo.','error');
    }
  }
  function reset(){
    rememberRate();
    window.removeEventListener('pagehide',rememberRate);
    document.removeEventListener('visibilitychange',onVisibility);
    drafts.clear();expanded={};saved=[];mode='estimate';kind='general';
    root.replaceChildren();report=null;fields=result=null;
  }
  function syncHistory(list){
    saved=list;
    result.querySelector('.hc-archive')?.remove();
    if(!saved.length)return;
    const card=ui('div','hc-archive hc-card');
    card.append(details('Constancias del estudio ('+saved.length+')','archive',archive()));
    result.append(card);
  }
  function paint(){
    rememberRate();
    report=values();
    const by=group=>report.rows.filter(f=>f.group===group&&f.key!=='mode');
    const bar=ui('div','hc-top');
    const resetBtn=button('Nuevo',()=>{
      const clean=()=>{drafts.clear();loadRate();lastDealKind='';ordinaryKind='general';mode='estimate';kind='general';expanded={};loadDraft();paint()};
      confirmAction('Se borrarán los datos ingresados. Se conservarán el valor de la UMA y el historial de constancias.',clean,'¿Iniciar otro cálculo?','Iniciar');
    },'hc-reset','plus');
    resetBtn.setAttribute('aria-label','Nuevo cálculo');
    bar.append(segment(report.rows[0]),resetBtn);
    const layout=ui('div','hc-layout');
    fields=ui('div','hc-card hc-form');
    const main=by('main'),practice=by('practice');
    const common=new Set(['instance','role','stage','firstFee','firstARS','firstRate','firstUnit','decision','starting','stage0','stage1','stage2','stageNote']);
    const compactBasics=main.filter(f=>f.key==='components');
    if(current.components==='parts')compactBasics.length=0;
    for(const f of practice)if(f.key==='outcome'&&f.value!=='complete')common.add(f.key);
    const simple=practice.filter(f=>common.has(f.key)),advanced=[...compactBasics,...practice.filter(f=>!common.has(f.key))];
    const date=by('rate').find(f=>f.key==='date');
    const unit=by('rate').find(f=>f.key==='manualRate');
    const first=main.filter(f=>f.key!=='kind'&&!compactBasics.includes(f));
    if(mode==='pay')fields.append(ui('h2','','Honorarios regulados'));
    if(mode==='estimate'||mode==='agreement')advanced.push(date);
    else first.unshift(date);
    fields.append(panelOf('main',[...main.filter(f=>f.key==='kind'),unit,...first]));
    if(simple.length)fields.append(panelOf('practice',simple));
    if(by('check').length)fields.append(panelOf('check',by('check')));
    if(by('offer').length){
      const offer=panelOf('offer',by('offer'));
      offer.prepend(ui('h3','','Honorarios solicitados'));
      fields.append(offer);
    }
    const settings=ui('div','hc-card hc-settings');
    if(advanced.length||by('scope').length){
      const more=panelOf('extra',[...advanced,...by('scope')]);
      const other=details('Más opciones','more',more);
      if(report.errors.some(e=>[...advanced,...by('scope')].some(f=>f.key===e.key)))other.open=true;
      settings.append(other);
    }
    result=ui('aside','hc-side');
    syncHistory(saved);
    const left=ui('div','hc-left');
    left.append(fields);
    if(settings.childElementCount)left.append(settings);
    layout.append(left,result);
    root.replaceChildren(bar,layout);
    root.querySelectorAll('select').forEach(picker);
    output();
  }
  paint();
  return {reset,rememberRate,syncHistory,syncRate,refresh(){
    const previous=rateValue;
    rememberRate();loadRate();
    if(previous!==rateValue)for(const draft of drafts.values())delete draft.gradeOK;
    paint();
  }};
};
