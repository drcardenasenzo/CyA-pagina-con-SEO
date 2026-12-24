/* Cálculos privados por sesión. Sólo se recibe una vista de lectura de Caja y las causas. */
window.mountCyAFees = function(root,services) {
  'use strict';
  const {picker,notify,confirmAction,transfer,getRates,getCases,icon}=services;
  const api=window.CyAFees, receipt=window.CyAReceipt;
  if(!api||!receipt)throw Error('No se pudo abrir Calculadora. Actualizá el gestor.');
  const {calculate,money,short,uma,exact,fmt,today,dateLabel,modes,kinds}=api;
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
    const d=ui('details','hc-expand'),s=ui('summary','',label);
    d.open=expanded[name]??open;
    d.ontoggle=()=>{if(d.isConnected)expanded[name]=d.open};
    d.append(s,content);return d;
  }
  function pair(key,value,cl=''){
    const line=ui('div','hc-pair '+cl);
    line.append(ui('span','',key),ui('strong','',value));return line;
  }
  function anchor(label,url){
    const a=ui('a','',label+' ↗');a.href=url;a.target='_blank';a.rel='noreferrer noopener';return a;
  }
  let expanded={},saved=[],current={},report,fields,result,rateBox,caseText='',includeCase=false;
  const drafts=new Map();
  let mode='estimate',kind='general';
  const draftKey=()=>mode==='pay'?'pay':mode+'-'+kind;
  function loadDraft(){
    current=drafts.get(draftKey())||{mode,kind,date:today()};
    drafts.set(draftKey(),current);
  }
  loadDraft();
  const values=()=>calculate(current,getRates());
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
      includeCase=false;
      if(key==='kind')caseText='';
      if(key==='mode')mode=value;else kind=value;
      if(!drafts.has(draftKey())){
        const carry=key==='mode'&&mode!=='pay'&&previous.mode!=='pay'?{...previous}:
          {date:previous.date,rateMode:previous.rateMode,manualRate:previous.manualRate,rateSource:previous.rateSource};
        drafts.set(draftKey(),{...carry,mode,kind});
      }
      loadDraft();
    }else {
      current[key]=value;
      if(key==='date'&&current.rateMode!=='manual')delete current.rateMode;
      if(['origin','breakdown'].includes(key))delete current.outcome;
      if(['decision','firstUnit'].includes(key)){
        delete current.firstFee;delete current.firstARS;delete current.firstRate;
      }
      if(key==='stage'||key==='outcome')delete current.stageNote;
      if(key==='incidentRule'||key==='change'){
        delete current.incidentLow;delete current.incidentHigh;delete current.precedent;
      }
    }
    if(key!=='gradeOK')delete current.gradeOK;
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
      b.id=id;b.setAttribute('aria-pressed',String(value===row.value));
      box.append(b);
    }
    return box;
  }
  function choice(row,onChange){
    const box=ui('div','hc-field hc-pick hc-'+row.key);
    const label=ui('label','',row.label);
    const select=ui('select');
    label.htmlFor=select.id='hc-'+row.key;
    for(const [value,text] of Object.entries(row.list))select.add(new Option(text,value,false,value===row.value));
    box.append(label,select);
    select.addEventListener('change',()=>onChange?onChange(select.value):set(row.key,select.value,select.id+'-trigger'));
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
    const line=ui('div','hc-field hc-'+row.type);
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
      if(row.unit)wrap.append(ui('span','hc-unit',row.unit));
      entry.setAttribute('aria-label',row.label+(row.unit&&!row.label.endsWith('en pesos')?' en '+(row.unit==='$'?'pesos':row.unit):''));
    }else entry.placeholder=row.hint;
    wrap.append(entry);line.append(label,wrap);
    entry.oninput=()=>{
      current[row.key]=entry.value;
      delete current.gradeOK;
      if(row.type==='date')return;
      // Conservar el nodo de entrada y el teclado al cruzar un tramo de la escala.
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
    };
    if(row.type==='number'){
      if(row.value&&api.read(row.value))entry.value=fmt(api.read(row.value),6,true);
      entry.addEventListener('focus',()=>{
        const v=api.read(entry.value);
        if(v&&entry.value.includes('.'))entry.value=fmt(v,6,true).replaceAll('.','');
      });
      entry.addEventListener('blur',()=>{
        const v=api.read(entry.value);
        if(v&&entry.value.trim()&&!report.errors.some(e=>e.key===row.key)){
          entry.value=fmt(v,row.unit==='$'?2:6,true);
          current[row.key]=entry.value;
        }
      });
    }
    return line;
  }
  function casePicker(){
    const panel=ui('div','hc-case'),cases=getCases();
    const list={none:'Sin vincular'};
    const selected=cases.findIndex(c=>c===caseText);
    cases.forEach((c,i)=>list['case'+i]=c);
    const select=choice({key:'reference',label:'Causa',list,value:selected<0?'none':'case'+selected},value=>{
      caseText=value==='none'?'':cases[Number(value.slice(4))]||'';
      includeCase=false;paint();restoreFocus('hc-reference-trigger');
    });
    panel.append(select);
    if(caseText){
      const label=ui('label','hc-check'),check=ui('input');
      check.type='checkbox';check.checked=includeCase;
      check.onchange=()=>{includeCase=check.checked};
      label.append(check,document.createTextNode('Incluir esta referencia en el PDF'));
      panel.append(label);
    }
    panel.append(ui('p','hc-note','Solo durante esta sesión. Los datos de la causa se omiten del PDF salvo indicación expresa.'));
    return panel;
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
      row.append(ui('strong','',item.report.title+' · '+item.id),ui('span','',dateLabel(item.report.date)+'  /  '+modes[item.report.mode]));
      const buttons=ui('div','hc-actions');
      buttons.append(button('Descargar',()=>receipt.save(item.report,item.id,item.issued,item.reference),'hc-minor','download'),
        button('Usar como copia',()=>{
          current={...item.input};
          mode=current.mode;kind=current.kind;
          drafts.set(draftKey(),current);caseText=item.caseText;includeCase=false;expanded={};paint();
        },'hc-minor'));
      row.append(buttons);list.append(row);
    }
    list.append(ui('p','hc-note','Hasta 15 constancias en esta sesión. Al salir se borra la lista. Conservá el PDF descargado.'));
    return list;
  }
  function output(){
    const r=report,valid=!r.errors.length;
    const previous=result.querySelector('#hc-result');
    const block=ui('section','hc-result hc-card');
    block.id='hc-result';block.setAttribute('aria-label','Resultado');
    const title=ui('div','hc-result-head');
    title.append(ui('h2','',r.mode==='pay'?'Saldo al pago':r.mode==='check'?'Control de regulación':r.instance==='first'?
      (r.kind==='extra'?'Honorarios':r.reason?'Revisión del caso':'Primera instancia'):r.instance==='appeal'?'Alzada':'Instancia ulterior'));
    if(valid&&r.grade)title.append(ui('span','hc-grade','Art. 21 · Grado '+r.grade));
    block.append(title);
    const meter=ui('div','hc-meter');
    meter.setAttribute('role','status');meter.setAttribute('aria-live','polite');
    const uncertainty=r.errors[0]?.message||r.reason;
    const preview=r.errors.length===1&&r.errors[0].key==='gradeOK';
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
    block.append(meter);
    if((valid||preview)&&r.base&&!r.reason)block.append(pair('Base de cálculo',exact(r.base.div(r.rate)),'hc-base'));
    if(uncertainty)block.append(ui('p','hc-hint',uncertainty));

    if(valid&&r.comparison)block.append(ui('p','hc-status',r.comparison));
    const usefulWarnings=r.warnings.filter(w=>w!==uncertainty&&!w.startsWith('Última UMA')&&!w.startsWith('Caja registra')&&!w.startsWith('Art. 21. El piso'));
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
    block.append(details('Ver cálculo y fundamento','proof',proof));
    const download=button(r.reason?'Descargar constancia de revisión':'Descargar constancia',downloadPDF,'hc-primary','download');
    download.id='hc-download';download.disabled=!valid;block.append(download);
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
    const unverified=r.errors.some(e=>['date','manualRate','rateMode','rateSource'].includes(e.key));
    rateBox.replaceChildren(pair('1 UMA',unverified?'Pendiente':short(r.rate),'hc-uma'));
    if(!unverified)rateBox.append(ui('p','hc-note',dateLabel(r.date)+'  ·  '+r.reference));
    for(const w of r.warnings.filter(w=>/^(Última UMA|Caja registra|Valor manual)/.test(w)))rateBox.append(ui('p','hc-note',w));
    for(const e of root.querySelectorAll('[aria-invalid]'))e.removeAttribute('aria-invalid');
    for(const e of r.errors){
      const input=document.getElementById('hc-'+e.key);
      if(current[e.key])input?.setAttribute('aria-invalid','true');
      if(input?.closest('details')&&!input.closest('details').open&&e===r.errors[0])input.closest('details').open=true;
    }
  }
  function downloadPDF(){
    const r=values();
    if(r.errors.length){report=r;output();return}
    const id=today().replaceAll('-','').slice(2)+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6,'0');
    const item={id,report:r,input:{...current},issued:today(),reference:includeCase?caseText:'',caseText};
    try{
      receipt.save(r,id,item.issued,item.reference);
      saved.unshift(item);saved.length=Math.min(15,saved.length);
      expanded.archive=false;paint();
      notify('Constancia '+id+' generada.');
    }catch{notify('No se pudo generar la constancia. Revisá los datos y reintentá.','error')}
  }
  function reset(){
    drafts.clear();expanded={};saved=[];mode='estimate';kind='general';caseText='';includeCase=false;
    root.replaceChildren();report=null;fields=result=rateBox=null;loadDraft();
  }
  function paint(){
    report=values();
    const by=group=>report.rows.filter(f=>f.group===group&&f.key!=='mode');
    const bar=ui('div','hc-top');
    const resetBtn=button('Nuevo',()=>{
      const clean=()=>{drafts.clear();caseText='';includeCase=false;mode='estimate';kind='general';expanded={};loadDraft();paint()};
      confirmAction('Se restablecerán los borradores de la calculadora. Se conservarán las constancias de esta sesión.',clean,'¿Iniciar otro cálculo?','Iniciar');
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
    if(mode==='pay')fields.append(ui('h2','','Honorarios regulados'));
    fields.append(panelOf('main',main.filter(f=>!compactBasics.includes(f))));
    if(simple.length)fields.append(panelOf('practice',simple));
    if(by('check').length)fields.append(panelOf('check',by('check')));
    const rate=panelOf('rate',by('rate'));
    rateBox=ui('div','hc-rate-box');
    const settings=ui('div','hc-card hc-settings');
    const rateDetails=details(mode==='pay'?'Fecha de pago y UMA':mode==='check'?'Fecha del auto y UMA':'Fecha y valor de la UMA','rate',rate,
      mode!=='estimate'||report.errors.some(e=>e.key==='manualRate'));
    if(report.errors.some(e=>by('rate').some(f=>f.key===e.key)))rateDetails.open=true;
    rateBox.addEventListener('click',()=>{rateDetails.open=!rateDetails.open});
    fields.append(rateBox,rateDetails);
    if(advanced.length||by('scope').length){
      const more=panelOf('extra',[...advanced,...by('scope')]);
      const other=details('Encuadre y participación','more',more);
      if(report.errors.some(e=>[...advanced,...by('scope')].some(f=>f.key===e.key)))other.open=true;
      settings.append(other);
    }
    settings.append(details('Vincular una causa','case',casePicker()));
    result=ui('aside','hc-side');
    if(saved.length){
      const archiveCard=ui('div','hc-archive hc-card');
      archiveCard.append(details('Constancias de esta sesión ('+saved.length+')','archive',archive()));
      result.append(archiveCard);
    }
    const left=ui('div','hc-left');left.append(fields,settings);layout.append(left,result);
    root.replaceChildren(bar,layout);
    root.querySelectorAll('select').forEach(picker);
    output();
  }
  paint();
  return {reset,refresh:paint};
};
