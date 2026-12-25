/* Constancia A4 en el dispositivo. Texto seleccionable, sin enviar las cifras a un generador externo. */
(function (build) {
  if (typeof module !== 'undefined' && module.exports) module.exports=build(require('./honorarios.js'));
  else window.CyAReceipt=build(window.CyAFees);
})(function(api) {
  'use strict';
  if(!api)return;
  const {money,short,uma,exact,dateLabel,modes}=api;
  const cp='€?‚ƒ„…†‡ˆ‰Š‹Œ?Ž??‘’“”•–—˜™š›œ?žŸ';
  // Las fuentes base de PDF usan WinAnsi. Las cadenas se escriben siempre en hexadecimal.
  function hex(value){
    return Array.from(String(value).replaceAll('−','-').replaceAll(' ',' ').normalize('NFC'),ch=>{
      const n=ch.charCodeAt(0),i=cp.indexOf(ch);
      return (n>=32&&n<=255?n:i>=0?128+i:63).toString(16).padStart(2,'0');
    }).join('');
  }
  function file(pages){
    const objs=['','<< /Type /Catalog /Pages 2 0 R >>','',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
    const ref=obj=>{objs.push(obj);return (objs.length-1)+' 0 R'};
    const kids=pages.map(({ops})=>{
      const stream=ops.join('\n')+'\n';
      const body=ref('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
      return ref('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents '+body+' >>');
    });
    objs[2]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>';
    let out='%PDF-1.4\n',index='0000000000 65535 f \n';
    for(let i=1;i<objs.length;i++){
      index+=String(out.length).padStart(10,'0')+' 00000 n \n';
      out+=i+' 0 obj\n'+objs[i]+'\nendobj\n';
    }
    const start=out.length;
    return out+'xref\n0 '+objs.length+'\n'+index+'trailer\n<< /Size '+objs.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
  }
  function summary(r){
    if(r.reason)return [[r.base?'Base sujeta a revisión':'Revisión profesional',r.base?money(r.base):'Sin cuantificar',''],['Honorarios','Pendientes','']];
    if(r.mode==='pay'){
      if(!r.rate||!r.low)return [['Saldo en UMA','—',''],['Capital al pago','—','']];
      return [['Saldo en UMA',exact(r.low),''],['Capital al pago',money(r.low.mul(r.rate)),'']];
    }
    if(r.deal?.change){
      const value=r.rate&&r.base;
      return [['Base de referencia',value?money(r.base):'—',''],['Equivalente',value?exact(r.base.div(r.rate)):'—','']];
    }
    const units=v=>r.deal&&v.mul(100).d!==1n?exact(v):uma(v);
    const pair=(v,label,absent)=>[label,v?units(v):absent,v?money(v.mul(r.rate)):''];
    if(r.deal&&!r.deal.court)return [pair(r.low,'Mínimo estimado','Sin mínimo expreso'),
      pair(r.high,'Máximo de referencia','Sin tope expreso')];
    return [pair(r.low,r.manual?'Inferior simulado':'Mínimo estimado','Sin mínimo expreso'),
      pair(r.high,r.manual?'Superior simulado':'Máximo estimado',r.high?'':r.warnings.some(x=>x.includes('ambos extremos'))?'Revisar escala':'Sin máximo expreso')];
  }
  function create(r,id,issued){
    if(r.errors.length)throw Error('Revisá los datos antes de descargar.');
    const ctx=typeof document==='undefined'?null:document.createElement('canvas').getContext('2d');
    const width=(s,n,b=false)=>{
      if(!ctx)return s.length*n*.56;
      ctx.font=(b?'bold ':'')+n+'px Arial, sans-serif';
      return ctx.measureText(s).width*1.018;
    };
    const pages=[];
    let page,y;
    function wrap(s,w,n,b=false){
      const lines=[]; let last='';
      for(let token of String(s).split(/\s+/)){
        if(last&&width(last+' '+token,n,b)>w){lines.push(last);last=''}
        while(width(token,n,b)>w){
          let i=1;while(i<token.length&&width(token.slice(0,i+1),n,b)<w)i++;
          lines.push(token.slice(0,i));token=token.slice(i);
        }
        last+= (last?' ':'')+token;
      }
      if(last)lines.push(last);
      return lines;
    }
    const draw=s=>page.ops.push(s);
    function label(x,top,value,n=10,b=false,gray=.1,max=515,right=false){
      const size=Math.min(n,n*max/(width(value,n,b)||1));
      if(right)x-=width(value,size,b)/1.018;
      draw('BT '+gray+' g /'+(b?'B':'R')+' '+size.toFixed(2)+' Tf '+x.toFixed(2)+' '+(842-top).toFixed(2)+' Td <'+hex(value)+'> Tj ET');
    }
    const rule=(t,x=40,end=555,col=.83)=>draw(col+' G .55 w '+x+' '+(842-t)+' m '+end+' '+(842-t)+' l S');
    function box(x,t,w,h,r=10){
      const a=842-t,b=a-h,z=x+w,k=.45*r;
      draw([.085,'g',x+r,a,'m',z-r,a,'l',z-k,a,z,a-k,z,a-r,'c',z,b+r,'l',z,b+k,z-k,b,z-r,b,'c',x+r,b,'l',x+k,b,x,b+k,x,b+r,'c',x,a-r,'l',x,a-k,x+k,a,x+r,a,'c f'].join(' '));
    }
    function start(){
      page={ops:[]};pages.push(page);
      box(40,28,36,36,8);label(44,51,'CyA',14,true,1,28);
      label(87,43,'Cárdenas y Asociados',13,true);label(87,59,'Dr. Cárdenas Enzo Javier',9.8,false,.36);
      label(555,43,'LEY 27.423   /   '+modes[r.mode].toUpperCase(),9,true,.34,248,true);
      label(555,59,'CyA  ·  '+id+'   /   '+dateLabel(issued),9,false,.34,242,true);
      rule(78);
      if(pages.length===1){
        label(40,114,r.request?'Propuesta de honorarios':'Constancia de cálculo de honorarios',25,true);
        const jurisdiction=r.rows.find(x=>x.key==='scope');
        label(40,137,[jurisdiction?jurisdiction.list[jurisdiction.value]:'Pago de honorarios',r.title,r.subtitle,r.deal?.route,r.instance==='first'?'':r.instance==='appeal'?'Alzada':'Instancia ulterior'].filter(Boolean).join('    /    '),11.5,false,.28);
        const offer=r.request,top=offer?210:154;
        box(40,154,515,offer?144:102,12);
        if(offer){
          label(57,178,'Honorarios solicitados a la contraparte',11,true,.99,223);
          label(57,195,offer.ask==='low'?'Mínimo estimado':'Monto propuesto',9.6,false,.77,196);
          label(538,188,offer.text,16,true,1,263,true);
          rule(209,57,538,.34);
        }
        draw('.33 G .6 w 297 '+(842-top-14)+' m 297 '+(842-top-(offer?74:86))+' l S');
        summary(r).forEach(([caption,value,ars],i)=>{
          const x=58+257*i;
          label(x,top+23,caption,10.8,false,.87,218);
          label(x,top+(offer?(ars?49:58):(ars?56:68)),value,offer?20:23.5,true,1,219);
          if(ars)label(x,top+(offer?72:83),ars,offer?14.8:16.6,false,.97,219);
        });
        y=offer?317:279;
      }else{label(40,107,'Constancia de cálculo de honorarios  /  '+r.title,15,true);y=128;}
    }
    const compact=r.deal&&r.steps.length+r.data.length>=12;
    const space=n=>{if(y+n>798)start()};
    function heading(t){space(58);label(40,y+13,t,14,true);y+=25}
    function row(key,val,math=false){
      const left=wrap(key,math?187:129,10.25,!math),right=wrap(val,math?308:355,10.25,math);
      const h=Math.max(left.length,right.length)*13.5+(compact?5:r.deal?8:10);
      space(h);
      const first=y+(compact?12.5:14);
      left.forEach((s,i)=>label(44,first+i*13.5,s,10.25,!math,math?.34:.11,math?187:129));
      right.forEach((s,i)=>label(math?551:188,first+i*13.5,s,10.25,math,.1,math?308:355,math));
      y+=h;rule(y);
    }
    function paragraph(s,bold=false){
      const lines=wrap(s,514,10.1,bold);
      space(lines.length*13+6);
      lines.forEach(s=>{label(40,y+10,s,10.1,bold,bold?.09:.22);y+=13});
      y+=6;
    }
    start();
    heading('Datos utilizados');
    box(40,y,515,23,4);label(46,y+15,'Concepto',9,true,1);label(188,y+15,'Detalle',9,true,1);y+=23;
    row(r.mode==='pay'?'Fecha de pago':r.mode==='check'?'Fecha del auto':'Fecha de cálculo',dateLabel(r.date)+'   ·   1 UMA = '+short(r.rate));
    r.data.forEach(([k,v])=>row(k,v));
    const origin=r.rows.find(f=>f.key==='outcome');
    if(origin&&origin.value!=='complete')row('Finalización',origin.list[origin.value]);
    if(!r.deal&&r.mode!=='pay'&&r.instance==='first'&&!r.data.some(([k])=>k==='Etapas'))row('Instancia','Primera instancia');
    if(r.steps.length){
      y+=16;heading(r.mode==='pay'?'Composición del saldo':'Determinación de la base y cálculo');
      r.steps.forEach(([k,v])=>row(k,v,true));
    }
    y+=12;
    if(r.comparison&&r.mode==='pay')paragraph(r.comparison,true);
    if(r.reason)paragraph(r.reason,true);
    if(r.deal&&!r.reason){
      paragraph(r.deal.info);
      if(r.request)paragraph('Propuesta sujeta a aceptación. No acredita deuda de la contraparte ni impone costas.');
    }
    for(const note of r.warnings)if(note!==r.reason&&!note.startsWith('Art. 21. El piso'))paragraph(note);
    if(r.deal)paragraph('Estimación del estudio sujeta a la labor acreditada (arts. 15 y 16). No constituye una regulación judicial ni un recibo. Se excluyen la retribución del mediador, el trámite separado de homologación, IVA, aportes y gastos.');
    else if(r.mode!=='pay')paragraph('Estimación del estudio sujeta a la labor acreditada (arts. 15 y 16). No constituye una regulación judicial, un convenio ni un recibo. Importes sin IVA, aportes, gastos, costas ni intereses por mora.');
    else paragraph('Equivalencia conforme al art. 51. Los conceptos adicionales se informan por separado. Esta constancia no acredita el pago.');
    if(pages.length>1)pages.forEach((p,i)=>{
      page=p;
      label(555,816,(i+1)+' / '+pages.length,9,false,.4,50,true);
    });
    return file(pages);
  }
  const filename=id=>'Constancia-CyA-'+id+'.pdf';
  function attachment(r,id,issued){
    return new File([create(r,id,issued)],filename(id),{type:'application/pdf'});
  }
  function canShare(){
    try{
      return !!(navigator.share&&navigator.canShare&&navigator.canShare({
        files:[new File(['%PDF-1.4'],'Constancia.pdf',{type:'application/pdf'})]
      }));
    }catch{return false}
  }
  function save(r,id,issued){
    download(create(r,id,issued),id);
  }
  function download(raw,id){
    const url=URL.createObjectURL(new Blob([raw],{type:'application/pdf'}));
    const a=document.createElement('a');
    a.href=url;a.download=filename(id);
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  return {create,summary,save,download,attachment,canShare};
});
