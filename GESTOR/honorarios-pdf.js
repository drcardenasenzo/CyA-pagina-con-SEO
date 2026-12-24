/* Constancia A4 en el dispositivo. Texto seleccionable, sin enviar las cifras a un generador externo. */
(function (build) {
  if (typeof module !== 'undefined' && module.exports) module.exports=build(require('./honorarios.js'));
  else window.CyAReceipt=build(window.CyAFees);
})(function(api) {
  'use strict';
  if(!api)return;
  const {money,short,uma,exact,fmt,dateLabel,modes,kinds}=api;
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
    const kids=pages.map(({ops,links})=>{
      const stream=ops.join('\n')+'\n';
      const body=ref('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
      const ann=links.map(([x,y,w,url])=>ref('<< /Type /Annot /Subtype /Link /Rect ['+[x,842-y-3,x+w,842-y+11].join(' ')+'] /Border [0 0 0] /A << /S /URI /URI <'+hex(url)+'> >> >>'));
      return ref('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents '+body+' /Annots ['+ann.join(' ')+'] >>');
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
    if(r.mode==='pay')return [['Saldo en UMA',exact(r.low),''],['Capital al pago',money(r.low.mul(r.rate)),'']];
    const pair=(v,label,absent)=>[label,v?uma(v):absent,v?money(v.mul(r.rate)):''];
    return [pair(r.low,r.manual?'Inferior simulado':'Mínimo estimado','Sin mínimo expreso'),
      pair(r.high,r.manual?'Superior simulado':'Máximo estimado',r.high?'':r.warnings.some(x=>x.includes('ambos extremos'))?'Revisar escala':'Sin máximo expreso')];
  }
  function create(r,id,issued,caseLabel=''){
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
      page={ops:[],links:[]};pages.push(page);
      box(40,28,36,36,8);label(44,51,'CyA',14,true,1,28);
      label(87,43,'Cárdenas y Asociados',13,true);label(87,59,'Dr. Cárdenas Enzo Javier',9.8,false,.36);
      label(555,43,'LEY 27.423   /   '+modes[r.mode].toUpperCase(),9,true,.34,248,true);
      label(555,59,'CyA  ·  '+id+'   /   '+dateLabel(issued),9,false,.34,242,true);
      rule(78);
      if(pages.length===1){
        label(40,114,'Constancia de cálculo de honorarios',25,true);
        const jurisdiction=r.rows.find(x=>x.key==='scope');
        label(40,137,[jurisdiction?jurisdiction.list[jurisdiction.value]:'Pago de honorarios',r.title,r.subtitle,r.instance==='first'?'':r.instance==='appeal'?'Alzada':'Instancia ulterior'].filter(Boolean).join('    /    '),11.5,false,.28);
        box(40,154,515,102,12);
        draw('.33 G .6 w 297 672 m 297 603 l S');
        summary(r).forEach(([caption,value,ars],i)=>{
          const x=58+257*i;
          label(x,178,caption,10.8,false,.87,218);
          label(x,210,value,23.5,true,1,219);
          label(x,237,ars,16.6,false,.97,219);
        });
        y=279;
      }else{label(40,107,'Constancia de cálculo de honorarios  /  '+r.title,15,true);y=128;}
    }
    const space=n=>{if(y+n>756)start()};
    function heading(t){space(58);label(40,y+13,t,14,true);y+=25}
    function row(key,val,math=false){
      const left=wrap(key,math?187:129,10.25,!math),right=wrap(val,math?308:355,10.25,math);
      const h=Math.max(left.length,right.length)*13.5+10;
      space(h);
      left.forEach((s,i)=>label(44,y+14+i*13.5,s,10.25,!math,math?.34:.11,math?187:129));
      right.forEach((s,i)=>label(math?551:188,y+14+i*13.5,s,10.25,math,.1,math?308:355,math));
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
    if(caseLabel)row('Referencia',caseLabel);
    row(r.mode==='pay'?'Fecha de pago':'Fecha de cálculo',dateLabel(r.date)+'   ·   1 UMA = '+short(r.rate)+'   ·   '+r.reference);
    r.data.forEach(([k,v])=>row(k,v));
    const origin=r.rows.find(f=>f.key==='outcome');
    if(origin&&origin.value!=='complete')row('Finalización',origin.list[origin.value]);
    if(r.mode!=='pay'&&r.instance==='first'&&!r.data.some(([k])=>k==='Etapas'))row('Instancia','Primera instancia');
    if(r.steps.length){
      y+=16;heading(r.mode==='pay'?'Composición del saldo':'Determinación de la base y cálculo');
      r.steps.forEach(([k,v])=>row(k,v,true));
    }
    y+=12;
    if(r.comparison&&r.mode==='pay')paragraph(r.comparison,true);
    if(r.reason)paragraph(r.reason,true);
    for(const note of r.warnings)if(note!==r.reason)paragraph(note);
    if(r.mode!=='pay')paragraph('Estimación del estudio sujeta a la labor acreditada (arts. 15 y 16). No constituye una regulación judicial, un convenio ni un recibo. Importes sin IVA, aportes, gastos, costas ni intereses por mora.');
    else paragraph('Equivalencia conforme al art. 51. Los conceptos adicionales se informan por separado. Esta constancia no acredita el pago.');
    pages.forEach((p,i)=>{
      page=p;rule(767);
      label(40,786,'FUENTES',8.5,true,.32);
      let x=102;
      for(const [name,url] of r.links){
        if(!url.startsWith('https://'))continue;
        const w=width(name,8.3,true);
        if(x+w>555)break;
        label(x,786,name,8.3,true);rule(789,x,x+w,.35);
        page.links.push([x,786,w,url]);x+=w+16;
      }
      label(40,810,'CyA   /   Justicia nacional y federal   /   Cálculo orientativo',9,false,.36);
      label(555,810,(i+1)+'   /   '+pages.length,9,true,.36,50,true);
    });
    return file(pages);
  }
  function save(r,id,issued,caseLabel){
    const bytes=create(r,id,issued,caseLabel);
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const a=document.createElement('a');
    a.href=url;a.download='Constancia-CyA-'+id+'.pdf';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  return {create,summary,save};
});
