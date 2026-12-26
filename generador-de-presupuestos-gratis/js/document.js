'use strict';
// Una única lista de instrucciones dibuja tanto la vista previa SVG como el PDF vectorial.
const QuotePDF=(()=>{
  const W=595.28,H=841.89,L=41,R=W-L,B=R-L;
  const ink=24,muted=93,rule=213;
  const {currency,qty,percent,validity,date,serial,calculate}=Model;
  const studio='https://www.cardenasyasociados.com.ar/';
  const generator=studio+'generador-de-presupuestos-gratis';
  const chat='https://wa.me/5491131166233?text='+encodeURIComponent('Hola, vi el aviso de Cárdenas & Asociados en un presupuesto. Quisiera hacer una consulta jurídica.');
  const email='info@cardenasyasociados.com.ar';
  let metrics,logo='',supported;
  function documentPDF(){
    const pdf=new jspdf.jsPDF({unit:'pt',format:'a4',compress:true,putOnlyUsedFonts:true,precision:3});
    for(const style of ['normal','bold']) {
      const file=style+'.ttf';
      pdf.addFileToVFS(file,docFonts[style]);
      pdf.addFont(file,'Inter',style);
    }
    return pdf;
  }
  async function prepare(){
    metrics=documentPDF();
    supported=metrics.getFont('Inter','normal').metadata.cmap.unicode.codeMap;
    const img=new Image();
    img.src='data:image/webp;base64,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';
    try {
      await img.decode();
      const c=document.createElement('canvas');
      c.width=img.width;c.height=img.height;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(img,0,0);
      // Tinta monocromática del logotipo oficial sobre el papel blanco del comprobante.
      const pixels=ctx.getImageData(0,0,c.width,c.height);
      for(let i=0;i<pixels.data.length;i+=4) {
        const a=pixels.data;
        const g=Math.min(255,Math.max(29,255-(248-(a[i]*.3+a[i+1]*.59+a[i+2]*.11))*2.3));
        a[i]=a[i+1]=a[i+2]=g;
      }
      ctx.putImageData(pixels,0,0);
      logo=c.toDataURL('image/png');
    } catch { logo=''; }
  }
  function font(doc,face,size){doc.setFont(face==='serif'?'times':'Inter',face==='normal'?'normal':'bold').setFontSize(size)}
  const measure=(str,size,face='normal')=>{font(metrics,face,size);return metrics.getTextWidth(str)};
  // Equivalencias para los signos técnicos que faltan en la fuente del PDF.
  const technical={'≤':'<=','≥':'>=','≠':'!=','Ω':'ohm','μ':'µ','⌀':'Ø','⨉':'×',
    '⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8','⅓':'1/3','⅔':'2/3'};
  function clean(text) {
    const normalized=String(text??'').normalize('NFC').replace(/\t/g,'    ').replace(/\r/g,'')
      .replace(/(\d)(?=[⅛⅜⅝⅞⅓⅔])/g,'$1 ');
    return Array.from(normalized,c=>c==='\n'||supported[c.codePointAt(0)]?c:(technical[c]??'?')).join('');
  }
  function wrap(text,width,size,face='normal',paragraph=false) {
    const lines=[];
    const push=(str,last=false)=>lines.push(paragraph?{str,last}:str);
    // Al pegar texto con renglones vacíos, conservar la separación entre
    // párrafos sin crear carillas cuyo único contenido sea el pie.
    for(const para of clean(text).trim().replace(/\n(?:[^\S\n]*\n){2,}/g,'\n\n').split('\n')) {
      let line='';
      const words=para.trim().split(/\s+/);
      for(let i=0;i<words.length;i++) {
        let word=words[i];
        // Evitar que el signo de moneda o de porcentaje quede en otro renglón.
        if(paragraph&&/\$$/.test(word)&&/^\d/.test(words[i+1]))word+=' '+words[++i];
        if(paragraph&&/\d$/.test(word)&&/^%/.test(words[i+1]))word+=' '+words[++i];
        if(line&&measure(line+' '+word,size,face)>width){push(line);line=''}
        while(word.length>180||measure(word,size,face)>width) {
          let lo=1,hi=Math.min(220,word.length);
          while(lo<hi){const m=Math.ceil((lo+hi)/2);if(measure(word.slice(0,m),size,face)<=width)lo=m;else hi=m-1}
          push(word.slice(0,lo));word=word.slice(lo);
        }
        line+=(line?' ':'')+word;
      }
      push(line,true);
    }
    return lines;
  }
  function layout(record,preview=false) {
    const {p,d,ts,number,year}=record;
    const calc=calculate(d),money=x=>currency(x,d.code);
    const pages=[],blocks=[];
    const num='N° '+serial(number,year);
    let draw;
    const line=(y,a=L,b=R,color=rule,h=.65)=>draw.push({kind:'rect',x:a,y,w:b-a,h,color});
    const rect=(x,y,w,h,color)=>draw.push({kind:'rect',x,y,w,h,color});
    function text(s,x,y,size=10,face='normal',color=ink,right=false,max=B,link=''){
      const str=clean(s);
      if(!str.trim())return;
      const w=measure(str,size,face);
      if(w>max)size*=max/w;
      const width=measure(str,size,face);
      const op={kind:'text',str,x:right?x-width:x,y,size,face,color,width,link};
      draw.push(op);
      return op;
    }
    const col=(s,x,y,limit=220)=>text(s,x,y,8.2,'bold',muted,false,limit);
    const add=(h,fn,kind='',keep=false)=>blocks.push({h,fn,kind,keep});
    function intro(first){
      if(!first){
        text('Presupuesto',L,45,15,'bold');text(num+'     ·     '+date(ts),R,45,10,'bold',ink,true);
        line(59,L,R,ink,1);return 77;
      }
      text('Presupuesto',L,65,28,'bold');
      text(num,R,49,13,'bold',ink,true);
      text('Fecha de emisión   '+date(ts),R,66,9,'normal',muted,true);
      line(84,L,R,ink,1.4);
      const c=d.client,hasClient=!!(c.name.trim()||c.phone||c.email||c.doc||c.address||c.iva);
      function party(person,x,isIssuer,width){
        const {name,phone,address,email,iva}=person;
        const title=name.trim()||(preview?(isIssuer?'Tu nombre o empresa':'Nombre del cliente'):'');
        const doc=isIssuer?(person.taxId?'CUIT '+person.taxId:''):(person.doc?person.docType+' '+person.doc:'');
        col(isIssuer?'EMISOR':'CLIENTE',x,109);
        let yy=128;
        if(title){
          for (const row of wrap(title,width,12.2,'bold')) {
            text(row,x,yy,12.2,'bold',name.trim()?ink:152);yy+=15;
          }
          yy+=1.5;
        }
        for(const field of [[doc,iva].filter(Boolean).join('  ·  '),phone?'Tel. '+phone:'',email,address]){
          if(!field?.trim())continue;
          for(const row of wrap(field,width,9.2)){
            text(row,x,yy,9.2,'normal',70);yy+=12.2;
          }
        }
        return yy;
      }
      let y=party(p,L,true,hasClient||preview?244:B);
      if(hasClient||preview)y=Math.max(y,party(c,310,false,244));
      return y+11;
    }
    function tableHead(y){
      rect(L,y,B,27,30);
      for(const [label,x,align] of [['Concepto',L+11,false],['Cant.',305,true],['Precio unitario',420,true],['Importe',R-11,true]])
        text(label,x,y+17.5,9,'bold',255,align);
    }
    const rows=calc.rows.length?calc.rows:[{name:'Concepto',price:0,q:1000,amount:0,placeholder:true}];
    for(const row of rows) {
      let lines=wrap(row.name||'Concepto',185,10);
      let first=true;
      while(lines.length){
        const chunk=lines.splice(0,13), show=first;
        const height=20+chunk.length*13;
        add(height,y=>{
          const shade=row.placeholder?158:ink;
          chunk.forEach((s,i)=>text(s,L+11,y+20.5+i*13,10,'normal',shade));
          if(show){
            text(qty(row.q),305,y+20.5,9.8,'normal',shade,true,58);
            text(money(row.price),420,y+20.5,9.8,'normal',shade,true,106);
            text(money(row.amount),R-11,y+20.5,9.8,'bold',shade,true,116);
          }
          line(y+height);
        },'item');
        first=false;
      }
    }
    const tot=[];
    if(calc.disc||calc.fee)tot.push(['Subtotal',calc.subtotal]);
    if(calc.disc)tot.push([(d.reason.trim()||'Descuento')+' ('+percent(calc.disc)+')',-calc.discounted]);
    if(calc.fee)tot.push(['Recargo por tarjeta ('+percent(calc.fee)+')',calc.surcharge]);
    add(56+tot.length*18+(d.code==='USD'?21:0),y=>{
      for (const [name,amount] of tot){
        text(name,R-157,y+16,9.2,'normal',75,true,337);
        text(money(amount),R-11,y+16,9.6,'normal',ink,true,141);y+=18;
      }
      if(tot.length){y+=6;line(y,L+266,R,ink)}
      text('Total en '+(d.code==='USD'?'dólares':'pesos'),L+11,y+28,11,'bold');
      text(money(calc.total),R-11,y+29,17.5,'bold',ink,true,306);
      if(d.code==='USD'){
        const rate=calc.rate?currency(calc.rate):'$ —';
        text('Cotización aplicada      US$ 1 = '+rate+' ARS'+(d.source.trim()?'    ·    '+d.source.trim():''),R-11,y+48,9.3,'normal',muted,true,B-22);
        y+=21;
      }
      line(y+42,L,R,135,.8);
    },'total',true);
    add(48,y=>{
      col('FORMA DE PAGO',L,y+12);col('VIGENCIA',310,y+12);
      text(d.payment,L,y+30,10.4,'bold',ink,false,240);text(validity(d),310,y+30,10.4,'bold');
    },'terms');
    function paragraphLine({str,last},y){
      const row=text(str,L,y,10,'normal',55);
      if(!row||last)return;
      const spaces=str.split(' ').length-1;
      if(!spaces)return;
      const extra=(B-row.width)/spaces;
      // Una URL larga puede dejar muy pocas palabras en el renglón anterior.
      if(extra<=0||extra>row.size*.6)return;
      row.wordSpacing=extra;
      row.width=B;
    }
    function section(label,s){
      if(!s.trim())return;
      // Marcar el final de cada párrafo antes de repartirlo entre carillas.
      const lines=wrap(s,B,10,'normal',true);
      // El título y las primeras dos líneas viajan juntos al cambiar de página.
      for(let i=0;i<lines.length;){
        const start=i===0,chunk=lines.slice(i,i+(start?2:1));
        add((start?24:0)+chunk.length*14.2,y=>{
          if(start){col(label,L,y+15);y+=24}
          chunk.forEach((row,j)=>paragraphLine(row,y+10.4+14.2*j));
        },'paragraph',lines.length-i-chunk.length===1);
        i+=chunk.length;
      }
    }
    section('DETALLE DEL PAGO',d.terms);
    section('TRABAJO A REALIZAR',d.work);
    section('CONDICIONES',d.clauses);
    // Todas las carillas reservan el mismo pie y un margen libre antes del aviso.
    const adTop=714,contentEnd=adTop-14;
    for(let i=0;i<blocks.length;){
      draw=[];pages.push(draw);
      let y=intro(pages.length===1);
      const start=i;
      if(blocks[i].kind==='item'){tableHead(y);y+=27}
      while(i<blocks.length){
        let need=blocks[i].h;
        for(let k=i;blocks[k].keep&&blocks[k+1];k++)need+=blocks[k+1].h;
        // Cuando sea posible, conservar el último concepto con el total y la forma de pago.
        if(blocks[i].kind==='item'&&blocks[i+1]?.kind==='total')need+=blocks[i+1].h+blocks[i+2].h;
        if(i>start&&y+need>contentEnd)break;
        blocks[i].fn(y);y+=blocks[i].h;i++;
      }
    }
    function ad(){
      const x=logo?L+61:L;
      line(adTop,L,R,111,.8);
      if(logo)draw.push({kind:'logo',x:L,y:adTop+6,w:50,h:50});
      const name='Cárdenas & Asociados',lawyer='Dr. Cárdenas Enzo Javier  ·  CPACF T° 153 F° 712';
      const nameEnd=x+measure(name,14,'serif'),labelStart=R-measure('PUBLICIDAD',7.1,'bold');
      text(name,x,734,14,'serif',ink,false,B,studio);
      text(lawyer,(nameEnd+labelStart-measure(lawyer,8.2))/2,733,8.2,'normal',78);
      text('PUBLICIDAD',R,733,7.1,'bold',105,true);

      const description='Estudio jurídico integral.';
      const messageX=x+measure(description,8.9,'bold')+4;
      text(description,x,749.5,8.9,'bold',ink);
      text('Atendemos todos los asuntos. Trabajamos en CABA y Provincia de Buenos Aires.',messageX,749.5,8.9,'normal',55,false,R-messageX);

      const phone='WhatsApp 11 3116-6233',web='www.cardenasyasociados.com.ar';
      const phoneEnd=x+measure(phone,8.3,'bold'),mailStart=R-measure(email,8.3);
      text(phone,x,764,8.3,'bold',ink,false,B,chat);
      text(web,(phoneEnd+mailStart-measure(web,8.3))/2,764,8.3,'normal',ink,false,B,studio);
      text(email,R,764,8.3,'normal',ink,true,B,'mailto:'+email);

      line(776);
      const offer='Creá tus presupuestos 100 % gratis en',url=generator.slice('https://'.length);
      // Centrar el renglón completo con espacios explícitos también en la vista SVG.
      const labelWidth=measure('PUBLICIDAD',6.8,'bold')+12,offerWidth=measure(offer,7.8)+5.5;
      const start=L+(B-labelWidth-offerWidth-measure(url,7.8,'bold'))/2;
      text('PUBLICIDAD',start,790,6.8,'bold',105);
      text(offer,start+labelWidth,790,7.8,'normal',70);
      text(url,start+labelWidth+offerWidth,790,7.8,'bold',ink,false,B,generator+'/');
    }
    // El aviso se compone una sola vez para que todas las páginas sean idénticas.
    const footer=[];
    draw=footer;
    ad();
    line(798);
    pages.forEach((page,i)=>{
      draw=page;
      draw.push(...footer);
      text('Documento sin valor fiscal',L,814,8,'normal',muted);
      text('Página '+(i+1)+' de '+pages.length,R,814,8,'normal',muted,true);
    });
    return pages;
  }
  function pdf(record) {
    const doc=documentPDF(), pages=layout(record);
    doc.setProperties({title:'Presupuesto '+serial(record.number,record.year),author:record.p.name,creator:'Generador de presupuestos'});
    pages.forEach((page,i)=>{
      if(i)doc.addPage();
      for (const a of page){
        if(a.kind==='rect')doc.setFillColor(a.color).rect(a.x,a.y,a.w,a.h,'F');
        if(a.kind==='logo')doc.addImage(logo,'PNG',a.x,a.y,a.w,a.h,'logo','FAST');
        if(a.kind==='text'){
          font(doc,a.face,a.size);
          doc.setTextColor(a.color);
          // jsPDF deja sin justificar la última línea de cada llamada.
          if(a.wordSpacing)doc.text([a.str,''],a.x,a.y,{align:'justify',maxWidth:a.width});
          else doc.text(a.str,a.x,a.y);
          if(a.link)doc.link(a.x,a.y-a.size,a.width,a.size+3,{url:a.link});
        }
      }
    });
    return doc.output('blob');
  }
  function svg(page) {
    const ns='http://www.w3.org/2000/svg';
    function element(tag,props){
      const node=document.createElementNS(ns,tag);
      for(const [key,val] of Object.entries(props))node.setAttribute(key,val);
      return node;
    }
    const root=element('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':'Vista previa del presupuesto'});
    for(const a of page){
      const pos={x:a.x,y:a.y,fill:'rgb('+[a.color,a.color,a.color].join(',')+')'};
      if(a.kind==='text'){
        const t=element('text',{...pos,'font-size':a.size,'font-weight':a.face==='normal'?420:680,'font-family':a.face==='serif'?'Times New Roman,serif':'Inter, sans-serif',textLength:a.width,lengthAdjust:'spacingAndGlyphs'});
        if(a.wordSpacing)t.setAttribute('word-spacing',a.wordSpacing);
        t.textContent=a.str;root.append(t);
      }else if(a.kind==='rect')root.append(element('rect',{...pos,width:a.w,height:a.h}));
      else root.append(element('image',{x:a.x,y:a.y,width:a.w,height:a.h,href:logo}));
    }
    return root;
  }
  return {prepare,layout,svg,pdf};
})();
