/* El gestor sólo guarda la reserva y la respuesta fiscal. La firma y
   confirmación de cada solicitud ocurren en la ventana privada de Chrome. */
(() => {
  'use strict';
  const missing='Recargue Facturación 2.0 en chrome://extensions y vuelva a abrir el gestor en ese mismo Chrome.';
  const label=i=>'C '+String(i.pos).padStart(5,'0')+'-'+String(i.number).padStart(8,'0');
  const sameNumber=(a,b)=>a && a.pos===b.pos && a.number===b.number && a.issuer.cuit===b.issuer.cuit;
  const iso=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
  const safe=(s,n)=>typeof s==='string' && s.length<=n && !/[\x00-\x1F]/.test(s);
  function project(x){
    const {issuer:{name,cuit,address,iibb,startDate},recipient:r,pos,number,date,from,to,due,cents}=x;
    const recipient={name:r.name,docType:r.docType,doc:r.doc,address:r.address||''};
    const draft={issuer:{name,cuit,address,iibb,startDate},recipient,pos,number,date,from,to,due,cents};
    if(!Number.isInteger(pos)||pos<1||pos>99998||!Number.isInteger(number)||number<1||number>99999999||
       ![date,from,to,due,startDate].every(iso)||typeof cuit!=='string'||!/^\d{11}$/.test(cuit)||
       ![name,address,iibb,r.name,recipient.address].every(s=>safe(s,200))||
       ![80,86,96].includes(r.docType)||typeof r.doc!=='string'||!/^\d{1,11}$/.test(r.doc)||!Number.isSafeInteger(cents)||cents<=0)throw Error();
    window.CyAArcaPDF.validate(draft);
    return draft;
  }
  function transition(book,row,m){
    if(!book||!row||row.currency!=='ARS'||row.status!=='selected'||row.own)throw Error();
    const active=row.arca;
    let next;
    if(m.kind==='reserve'){
      if(active||!iso(row.date))throw Error();
      const invoice=project(m.invoice);
      if(invoice.cents!==row.cents || book.entries.some(r=>{
        const old=r.arca?.invoice;
        return old && (sameNumber(old,invoice)||(r.arca.state==='reserved'&&old.pos===invoice.pos&&old.issuer.cuit===invoice.issuer.cuit));
      }))throw Error();
      next={...row,arca:{state:'reserved',at:Date.now(),invoice}};
    }else{
      if(active?.state!=='reserved'||JSON.stringify(project(active.invoice))!==JSON.stringify(project(m.invoice)))throw Error();
      if(m.kind==='approved'){
        if(typeof m.cae!=='string'||!/^[1-9][0-9]{13}$/.test(m.cae)||!iso(m.caeDue)||m.caeDue<active.invoice.date)throw Error();
        next={...row,status:'invoiced',arca:{...active,state:'approved',invoice:{...active.invoice,cae:m.cae,caeDue:m.caeDue}}};
      }else if(m.kind==='rejected'||(m.kind==='absent' && Date.now()-active.at>=600000)){
        next={...row};delete next.arca;
      }else throw Error();
    }
    return {...book,entries:book.entries.map(r=>r.id===row.id?next:r)};
  }
  function create({api,extension,find,blocked,save,notify}){
    let session=null;
    function reset(){session?.end(true)}
    function open(event,id){
      if(!event?.isTrusted||!api.ready()||api.masked()||blocked()||api.busy())return;
      if(session)return api.toast('Complete o cierre la pestaña de ARCA antes de abrir otra.','error');
      const row=id&&find(id);
      if(id&&(!row||row.status!=='selected'))return;
      if(row&&(row.currency!=='ARS'||(row.time>='21:00'&&!row.dateAR)))return api.toast(
        row.currency!=='ARS'?'La factura C de honorarios requiere un ingreso en pesos.':'Primero corrija las fechas de las transferencias.','error');
      const mode=!id?'settings':row.arca?'check':'prepare';
      if(mode==='prepare'&&api.read().entries.some(r=>r.arca?.state==='reserved'))
        return api.toast('Antes de emitir, consulte la factura pendiente de verificación en Para facturar.','error');
      let port;
      try{port=window.chrome.runtime.connect(extension,{name:'cya.arca.v1'})}
      catch{return api.toast(missing,'error')}
      let connected=false,writing=false,finished=false,stage=mode,expected=row?.arca;
      const handle=session={end};
      const deadline=setTimeout(()=>end(),20000);
      const beat=setInterval(()=>{try{port.postMessage({kind:'pulse'})}catch{end()}},15000);
      function end(quiet=false){
        if(session!==handle)return;
        session=null;clearTimeout(deadline);clearInterval(beat);
        try{port.disconnect()}catch{}
        if(!quiet&&api.ready()&&!finished){
          if(!connected)api.toast(missing,'error');
          else if(id&&find(id)?.arca?.state==='reserved')api.toast('Use Consultar para verificar el resultado en ARCA. No repita la emisión.','error');
        }
      }
      port.onDisconnect.addListener(()=>{void window.chrome.runtime.lastError;end()});
      port.onMessage.addListener(async m=>{
        if(session!==handle||!m)return;
        if(m.kind==='hello'){connected=true;clearTimeout(deadline);return}
        if(!id||!connected||finished||writing)return;
        let ok=false;
        try{
          writing=true;
          if(!api.ready()||api.busy()||blocked()||api.masked())throw Error();
          if(stage==='prepare'?m.kind!=='reserve':stage==='check'?!['absent','approved'].includes(m.kind):
             !['rejected','approved'].includes(m.kind))throw Error();
          const current=find(id);
          if(!current||current.date!==row.date||current.time!==row.time||current.name!==row.name||
             current.cents!==row.cents||JSON.stringify(current.arca)!==JSON.stringify(expected))throw Error();
          const changed=transition(api.read(),current,m);
          if(!(await save(changed)) || session!==handle || !api.ready())throw Error();
          expected=changed.entries.find(r=>r.id===id).arca;
          if(JSON.stringify(api.read()?.entries?.find(r=>r.id===id)?.arca)!==JSON.stringify(expected))throw Error();
          if(m.kind==='reserve'){stage='reserved'}
          else{finished=true;notify(m.kind)}
          ok=true;
        }catch{
          if(session===handle && api.ready())api.toast('No se pudo confirmar el guardado. Recargue el gestor y verifique la operación.','error');
        }finally{
          writing=false;
          if(session===handle)try{port.postMessage({kind:'ack',id:m.id,ok})}catch{end()}
        }
      });
      const data=row?{name:row.name,date:row.date,time:row.time,cents:row.cents,docType:row.source?.docType,doc:row.source?.doc,ref:row.id.slice(-8)}:null;
      try{port.postMessage({kind:'start',mode,row:data,reservation:row?.arca})}catch{end()}
    }
    return {open,reset};
  }
  window.CyAArca={create,label,download(invoice){
    try{window.CyAArcaPDF.download(invoice);return true}catch{return false}
  }};
})();
