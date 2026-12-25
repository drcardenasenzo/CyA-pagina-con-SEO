'use strict';
(function(){
  const office='dr_cardenas@cardenasyasociados.com.ar';
  const defaults={v:0,templates:[],deadline:10,before:8,after:11,alerts:false,bank:'',from:office};
  const base=[
    {id:'nota',name:'Mensaje institucional',title:'Comunicación del estudio',subject:'Cárdenas y Asociados · Comunicación del estudio',
      body:'Hola, {{nombre}}.\n\nLe dejamos el correo de contacto de Cárdenas y Asociados.\n\nPara enviarnos documentación o hacer una consulta, puede responder directamente a este mensaje.'},
    {id:'aviso',name:'Próximo vencimiento',title:'Próximo vencimiento',subject:'Honorarios de {{periodo}} · Recordatorio',stage:'aviso',
      body:'Hola, {{nombre}}.\n\nLe recordamos que los honorarios se abonan del 1 al {{dia}} de cada mes, inclusive.\n\nSi ya realizó el pago, puede desestimar este aviso.'},
    {id:'saldo',name:'Pago pendiente',title:'Saldo pendiente',subject:'Honorarios de {{periodo}} · Estado del pago',stage:'saldo',
      body:'Hola, {{nombre}}.\n\nSegún nuestros registros, aún queda un saldo pendiente por los honorarios del período indicado.\n\nSi ya realizó la transferencia, le agradeceremos que responda a este correo con el comprobante para verificar la acreditación.'},
    {id:'acuerdo',name:'Convenio de honorarios',title:'Convenio de honorarios',subject:'Convenio de honorarios para su revisión',pdf:true,
      body:'Hola, {{nombre}}.\n\nLe enviamos el convenio de honorarios para que pueda revisarlo antes de la firma.\n\nSi desea consultar alguna cláusula o proponer un cambio, puede responder a este correo.'},
    {id:'estado',name:'Estado de cuenta',title:'Estado de cuenta',subject:'Estado de cuenta · Cárdenas y Asociados',pdf:true,
      body:'Hola, {{nombre}}.\n\nEn el archivo adjunto encontrará el detalle de las cuotas de su plan, los pagos registrados y el saldo de su cuenta.\n\nSi observa alguna diferencia, indíquenos qué pago desea que revisemos.'},
    {id:'carta',name:'Carta de pago',title:'Carta de pago',subject:'Carta de pago · Cárdenas y Asociados',pdf:true,
      body:'Hola, {{nombre}}.\n\nLe enviamos la carta de pago correspondiente a la obligación que se detalla en el documento adjunto.\n\nLe agradecemos que confirme la recepción de este correo y conserve el archivo para sus registros.'},
    {id:'presupuesto',name:'Presupuesto',title:'Presupuesto de honorarios',subject:'Su presupuesto de honorarios · Cárdenas y Asociados',pdf:true,
      body:'Hola, {{nombre}}.\n\nGracias por su consulta. Le enviamos nuestra propuesta con el detalle de los honorarios y la modalidad de pago.\n\nSi desea aclarar algún punto antes de avanzar, puede responder a este correo.'}
  ].map(t=>({...t,design:t.id}));
  // Las copias antiguas no guardaban su diseño. Se conserva siempre cualquier HTML propio.
  function designOf(t){
    if(t.stage==='aviso'||t.stage==='saldo')return t.stage;
    const match=base.find(b=>!b.stage&&b.id===(t.design||t.id));
    if(match)return match.id;
    const legacy=t.pdf&&base.find(b=>b.pdf&&(t.title===b.title||t.name===b.name));
    return legacy?legacy.id:'nota';
  }
  const templates=config=>{
    const custom=config.templates||[];
    const list=[...base.map(b=>({...b,...custom.find(t=>t.id===b.id)})),...custom.filter(t=>!base.some(b=>b.id===t.id))];
    return list.map(t=>({...t,design:designOf(t)}));
  };
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize=v=>String(v||'').trim().toLowerCase();
  const valid=email=>email?.length<=254&&/^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(email);
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Argentina/Buenos_Aires',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date());
  const period=m=>new Date(m+'-01T12:00:00Z').toLocaleDateString('es-AR',{month:'long',year:'numeric',timeZone:'UTC'});
  const dueDate=(m,day)=>m+'-'+String(day).padStart(2,'0');
  const amountValid=v=>v&&[v.ars,v.usd,v.uma].some(n=>Number.isFinite(n)&&n>0)&&[v.ars,v.usd,v.uma].every(n=>n==null||Number.isFinite(n)&&n>=0);
  const active=c=>!c.archived&&c.group==='current';
  const reminderKey=(id,month,stage)=>['caja',month,stage,id].join('|');
  // Solo planes vigentes vinculados a la ficha. Los movimientos puntuales y los acuerdos
  // externos no indican si la cuota del cliente está paga.
  function balances(contacts,month,tools){
    const rows=[],addresses=new Map();
    for(const c of contacts.filter(active)){
      const email=normalize(c.email);
      if(email)addresses.set(email,(addresses.get(email)||0)+1);
      const plans=c.plans.filter(p=>!p.archived&&tools.dueIn(p,month));
      if(!plans.length)continue;
      const open=plans.filter(p=>!p.paid?.[month]);
      const values=open.map(p=>({value:tools.dueValue(p,month)}));
      const paid=open.length===0,invalid=values.some(r=>!amountValid(r.value));
      const amount=paid||invalid?'':tools.cashTotals(values);
      const detail=open.length>1?(open.every(p=>p.kind==='subscription')?open.length+' abonos mensuales':open.length+' cuotas pendientes'):
        open.length?tools.planPeriod(open[0],month):'';
      rows.push({id:c.id,name:c.name,email,paid,amount,detail,invalid});
    }
    for(const r of rows)r.reason=r.paid?'Cobrado':r.invalid?'Revisar importe':!valid(r.email)?(r.email?'Correo inválido':'Sin correo'):addresses.get(r.email)>1?'Correo compartido':'';
    return rows;
  }
  function cases(rows,month,stage,history){
    return rows.map(row=>{
      const key=reminderKey(row.id,month,stage);
      const old=history.find(h=>h.key===key&&h.status!=='failed');
      return {...row,key,reason:row.reason||(old?(old.status==='sent'?'Aviso enviado':'Revisar historial'):'')};
    });
  }
  // Fechas de preparación interna. Nunca se llama a Gmail desde el reloj o la campana.
  function notice(day,config,all,history){
    if(!config.alerts||Number(day.slice(-2))<config.before)return;
    const month=day.slice(0,7),stage=day>=dueDate(month,config.after)?'saldo':'aviso';
    if(stage==='aviso'&&day>dueDate(month,config.deadline))return;
    const pending=cases(all,month,stage,history).filter(r=>!r.paid&&!['Aviso enviado','Revisar historial'].includes(r.reason));
    if(!pending.length)return;
    return {source:'correo',stage,month,key:'correo|'+month+'|'+stage,group:1,day,order:day+' 09:00',glyph:'mail',when:'Caja · '+period(month),
      title:stage==='aviso'?'Preparar recordatorios':'Revisar honorarios pendientes',
      detail:pending.length+(pending.length===1?' cliente':' clientes')+' · '+pending.filter(x=>!x.reason).length+' con correo disponible'};
  }
  const vars=['nombre','periodo','importe','cuota','vencimiento','dia','datos_pago'];
  function fields(r,month,config){
    return {nombre:r.name,periodo:period(month),importe:r.amount||'',cuota:r.detail||'',dia:String(config.deadline),
      vencimiento:new Date(dueDate(month,config.deadline)+'T12:00:00Z').toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}),datos_pago:config.bank};
  }
  function replace(text,data,html=false){
    const result=String(text).replace(/\{\{\s*([^{}]*?)\s*\}\}/g,(_,key)=>{
      if(!Object.hasOwn(data,key)||!data[key])throw Error('Falta completar {{'+key+'}}.');
      return html?esc(data[key]).replace(/\n/g,'<br>'):data[key];
    });
    if(result.includes('{{')||result.includes('}}'))throw Error('Revisá las llaves de las variables.');
    return result;
  }
  const lines=text=>esc(text).replace(/\n/g,'<br>');
  // El HTML es el mismo en el editor, la vista previa y el envío. Las tablas son
  // fluidas y las piezas de identidad son tipográficas, sin recursos externos.
  const navy='#071b3d',blue='#102d55',gold='#cda65b',ivory='#fcfaf6',slate='#53647b';
  const serif="Georgia,'Times New Roman',serif",sans='Arial,Helvetica,sans-serif';
  const table=(rows,style='',width='100%')=>`<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="${width}" style="border-spacing:0;width:${width};${style}">\n${rows}\n</table>`;
  const row=(inside,style='',align='left')=>`<tr><td align="${align}" style="${style}">${inside}</td></tr>`;
  const text=(s,style)=>`<div style="${style}">${s}</div>`;
  const caption=(s,color=slate)=>text(s,`font:700 10px/16px ${sans};letter-spacing:1.65px;color:${color}`);
  const heading=(color=navy,size=32)=>`<h1 style="font:normal ${size}px/1.15 ${serif};letter-spacing:-0.6px;color:${color};margin:0;overflow-wrap:anywhere">{{titulo}}</h1>`;
  function imprint(dark=false){
    const ink=dark?'#ffffff':navy,detail=dark?'#ead09c':'#81602c';
    return table(`<tr>
<td valign="middle" width="61" style="width:61px;font:normal 26px/32px ${serif};color:${ink};white-space:nowrap">C<span style="color:${gold};font-size:22px">&thinsp;|&thinsp;</span>A</td>
<td valign="middle" align="left" style="padding-left:13px;border-left:1px solid ${dark?'#51617a':'#dcd9d0'}">
${text('Cárdenas y Asociados',`font:normal 19px/23px ${serif};color:${ink}`)}
${text('ESTUDIO JURÍDICO',`font:normal 9px/16px ${sans};color:${detail};letter-spacing:2.2px`)}
</td></tr>`);
  }
  function wordmark(dark=false){
    return text('Cárdenas y Asociados',`font:normal 23px/30px ${serif};color:${dark?'#ffffff':navy}`)+
      text('ESTUDIO JURÍDICO',`font:normal 10px/20px ${sans};letter-spacing:2.6px;color:${dark?'#ead09c':'#815f27'}`);
  }
  const copy=`font:normal 16px/1.58 ${sans};color:#2c3d54;overflow-wrap:anywhere;word-break:break-word`;
  const letter=(pad='25px 7% 27px')=>row('{{mensaje}}',`padding:${pad};${copy}`);
  const bar=(color=gold,size='44px')=>table(row('&nbsp;',`height:2px;line-height:2px;font-size:1px;background-color:${color}`),'',size);
  function sign(center=false){
    const content=text('Dr. Cárdenas Enzo Javier',`font:bold 14px/22px ${sans};color:${navy}`)+
      text('Abogado &nbsp;·&nbsp; T° 153 F° 712 CPACF',`font:normal 12px/19px ${sans};color:${slate}`);
    return row(table(row(content,'padding:18px 0 0;border-top:1px solid #dfe4ea',center?'center':'left')),'padding:0 7% 26px');
  }
  const website='<a href="https://www.cardenasyasociados.com.ar/" style="font:normal 12px/20px Arial,Helvetica,sans-serif;color:#53647b;text-decoration:none;letter-spacing:0.25px">cardenasyasociados.com.ar</a>';
  function page(rows,paper='#ffffff',edge='#e0e5eb',ground='#f2f5f8'){
    const sheet=table(rows,`max-width:592px;background-color:${paper};border:1px solid ${edge};border-radius:14px;table-layout:fixed`);
    return table(row(sheet+text(website,'padding:15px 0 0'),'padding:20px 2.5% 14px','center'),
      `background-color:${ground};font-family:${sans};color:${navy};table-layout:fixed`);
  }
  const top='border-radius:13px 13px 0 0;';
  const amount=(color=navy)=>text('{{importe}}',`font:600 27px/1.24 ${sans};color:${color};letter-spacing:-0.65px;overflow-wrap:anywhere;word-break:break-word`);
  const fileLegend=(name,dark=false)=>table(`<tr><td width="43" align="center" style="width:43px;border:1px solid ${dark?'#cda65b':'#bdc8d6'};border-radius:5px;padding:4px 0;color:${dark?'#f2d69e':blue};font:bold 11px/16px ${sans};letter-spacing:0.8px">PDF</td>
<td align="left" style="padding-left:12px;font:normal 13px/19px ${sans};color:${dark?'#e4eaf3':slate}">${name}</td></tr>`);
  const calendar=table(
    row('VENCE EL',`padding:7px 0 5px;border-radius:9px 9px 0 0;font:bold 10px/14px ${sans};letter-spacing:1.2px;background-color:#ead09c;color:${navy}`,'center')+
    row('{{dia}}',`padding:4px 0 7px;border-radius:0 0 9px 9px;background-color:#ffffff;color:${navy};font:normal 39px/43px ${serif}`,'center'),'','80px');
  const layouts={
    // Papelería institucional.
    nota:page(
      row(wordmark(true),top+`padding:23px 6% 20px;background-color:${navy};border-bottom:3px solid ${gold}`,'center')+
      row(heading(navy,30),'padding:30px 7% 15px')+
      row(bar(),'padding:0 7%')+letter('22px 7% 27px')+sign()),
    // Calendario y período visibles antes del texto.
    aviso:page(
      row(imprint(),'padding:22px 7%')+
      row(table(`<tr>
<td valign="middle" align="left" style="padding:0 10px 0 0">${caption('HONORARIOS','#ead09c')}
${text('{{periodo}}',`font:normal 15px/23px ${sans};color:#e2eaf6;padding:1px 0 9px`)}${amount('#ffffff')}</td>
<td width="80" align="right" valign="middle" style="width:80px">${calendar}</td></tr>`,'table-layout:fixed'),
        `background-color:${blue};padding:24px 7%`)+
      row(heading(navy,28),'padding:25px 7% 0')+letter('17px 7% 24px')+sign()),
    // Estado de pago. El detalle usa un acento cálido sin convertir el aviso en una intimación.
    saldo:page(
      row(imprint(),top+'padding:22px 7%;border-bottom:1px solid #e5e7eb')+
      row(heading(),'padding:25px 7% 16px')+
      row(table(
        row(caption('HONORARIOS','#825128')+text('{{periodo}}',`font:normal 14px/21px ${sans};color:#755331;padding-bottom:7px`)+amount(),'padding:17px 19px 15px')+
        row('<strong>Venció el {{vencimiento}}</strong>',`font:normal 14px/21px ${sans};color:#76441e;padding:11px 19px 12px;border-top:1px solid #eaddc7`),
        'background-color:#fbf5eb;border-left:3px solid #b1783e;border-radius:0 8px 8px 0;table-layout:fixed'),'padding:0 7%')+
      letter('21px 7% 24px')+sign(),'#ffffff','#e4e2dd','#f5f4f1'),
    // Convenio, con cabecera de documento y filetes de oro.
    acuerdo:page(
      row(wordmark(),top+'padding:25px 6% 18px','center')+
      row(table(row(heading(navy,31),`border-top:1px solid ${gold};border-bottom:1px solid ${gold};padding:21px 4% 23px`,'center')),'padding:0 7%')+
      letter('24px 7%')+
      row(fileLegend('Convenio adjunto para su revisión'),'padding:0 7% 23px')+sign(),ivory,'#e5ddcd','#f2efe9'),
    // Resumen de cuenta.
    estado:page(
      row(imprint(true),top+`padding:22px 7%;background-color:${navy}`)+
      row(heading(navy,31),'padding:24px 7% 19px;background-color:#edf3fa')+
      row(table(`<tr>${['Cuotas','Pagos','Saldo'].map((x,i)=>`<td width="33%" align="center" style="width:33%;padding:10px 0;font:bold 12px/18px ${sans};color:${blue};${i?'border-left:1px solid #cdd9e7':''}">${x}</td>`).join('')}</tr>`,'border-top:1px solid #cdd9e7;border-bottom:1px solid #cdd9e7;table-layout:fixed'),'padding:0 7% 24px;background-color:#edf3fa')+
      letter()+row(fileLegend('Detalle de movimientos adjunto'),'padding:0 7% 23px')+sign()),
    // Carta, con marca de cancelación y firma centrada.
    carta:page(
      row(wordmark(),top+'padding:24px 6% 19px;border-bottom:1px solid #e2e8e5','center')+
      row(table(row('&#10003;',`color:#1d6454;background-color:#e6f3ed;border:1px solid #bad9cc;border-radius:28px;font:normal 26px/48px ${sans};height:48px`,'center'),'','50px'),'padding:25px 0 13px','center')+
      row(heading('#13443c',34),'padding:0 6% 8px','center')+
      row(caption('OBLIGACIÓN CANCELADA','#326a5d'),'padding:0 5%','center')+
      letter('24px 7% 27px')+sign(true),'#ffffff','#dce6e0','#eff5f2'),
    // Cubierta de propuesta.
    presupuesto:page(
      row(imprint(true),top+`padding:23px 7%;background-color:${navy}`)+
      row(table(
        row(bar(gold,'40px'),'padding:0 0 16px')+
        row(heading('#ffffff',34),'padding:0 0 23px')+
        row(fileLegend('Propuesta adjunta',true))),
        `padding:14px 7% 29px;background-color:${navy};border-bottom:4px solid ${gold}`)+
      letter('28px 7%')+sign())
  };
  const standard=layouts.nota;
  const layoutFor=t=>layouts[designOf(t)]||standard;
  function cleanHTML(source){
    // No se insertan datos de clientes en atributos ni se admiten píxeles externos.
    const fragment=DOMPurify.sanitize(source,{RETURN_DOM_FRAGMENT:true,ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,
      ALLOWED_TAGS:['table','tr','td','th','tbody','thead','tfoot','h1','h2','h3','h4','p','div','br','span','strong','b','em','i','a','ul','ol','li','hr','small','u','blockquote','center'],
      ALLOWED_ATTR:['align','valign','bgcolor','width','height','cellpadding','cellspacing','border','colspan','rowspan','style','href','role']});
    const safe=/^(background(-color)?|color|border(-(?:(?:left|right|top|bottom)(?:-(?:width|color|style))?|(?:top|bottom)-(?:left|right)-radius|radius|width|color|style|collapse|spacing))?|table-layout|font(-(?:family|weight|style|size))?|text-(align|decoration|transform)|letter-spacing|line-height|overflow-wrap|word-break|white-space|vertical-align|padding(-(?:left|right|top|bottom))?|margin(-(?:left|right|top|bottom))?|(?:max-|min-)?(?:width|height))$/;
    for(const node of fragment.querySelectorAll('*')){
      for(const attr of [...node.attributes]){
        if(/[{}]/.test(attr.value))throw Error('Usá las variables en el texto, fuera de los atributos.');
        if(attr.name==='href'&&!/^https:\/\/[^\s]+$|^mailto:[a-z0-9.+_-]+@[a-z0-9.-]+$/i.test(attr.value))node.removeAttribute(attr.name);
      }
      if(node.hasAttribute('style')){
        const clean=[];
        for(const property of Array.from(node.style)){
          const v=node.style.getPropertyValue(property);
          if(safe.test(property)&&!/[\\@<>]|url|image|expression|var\(|attr\(/i.test(v)&&!/[()]/.test(v.replace(/rgba?\([\d.,% ]+\)/gi,'')))clean.push(property+':'+v);
        }
        node.setAttribute('style',clean.join(';'));
      }
    }
    const holder=document.createElement('div');holder.append(fragment);
    return holder.innerHTML;
  }
  function render(t,r,month,config){
    const data=fields(r,month,config);
    const subject=replace(t.subject.trim(),data),title=replace(t.title.trim(),data),message=replace(t.body.trim(),data);
    if(!subject||subject.length>190||/[\r\n\x00-\x1f]/.test(subject))throw Error('Revisá el asunto del correo.');
    if(!title||!message)throw Error('Completá el título y el mensaje.');
    const layout=t.html?.trim()?cleanHTML(t.html):layoutFor(t);
    const parts=layout.split('{{mensaje}}');
    if(parts.length!==2)throw Error('El diseño debe incluir {{mensaje}} una sola vez.');
    let body=lines(message),plain=message;
    if(t.stage){
      if(!r.amount)throw Error('Elegí los pendientes de Caja para completar el importe.');
      // Un diseño propio puede omitir alguna variable. Mantener los datos de Caja
      // en ambos formatos sin duplicarlos cuando la plantilla ya los sitúa.
      const embedded=[layout,t.body,t.title].join('\n');
      const hasAmount=/\{\{\s*importe\s*\}\}/.test(embedded);
      const hasDate=/\{\{\s*vencimiento\s*\}\}/.test(embedded)||
        (/\{\{\s*dia\s*\}\}/.test(layout)&&/\{\{\s*periodo\s*\}\}/.test(layout));
      const label='Honorarios de '+data.periodo,date='Vencimiento · '+data.vencimiento;
      if(!hasAmount||!hasDate){
        const amountLine=hasAmount?'':`<div style="font-size:13px">${esc(label)}</div><strong style="font-size:22px;line-height:1.6">${esc(r.amount)}</strong>`;
        const dateLine=hasDate?'':`<div style="font-size:14px">${esc(date)}</div>`;
        body+=`<div style="margin-top:20px;padding:15px 18px;background-color:#f3f5f9;border-left:3px solid #cda65b;color:#071b3d">${amountLine}${dateLine}</div>`;
      }
      plain+='\n\n'+label+' · '+r.amount+'\n'+date;
    }
    const markup=parts.map(part=>replace(part,{...data,titulo:title},true)).join(body);
    const html='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>'+esc(subject)+'</title></head><body style="margin:0;padding:0;-webkit-text-size-adjust:100%">'+markup+'</body></html>';
    if(new TextEncoder().encode(html).length>95000)throw Error('Reducí el tamaño del diseño o del mensaje.');
    return {subject,html,plain:title+'\n\n'+plain+'\n\nDr. Cárdenas Enzo Javier\nCárdenas y Asociados\nhttps://www.cardenasyasociados.com.ar/'};
  }
  const b64=bytes=>{
    let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);
  };
  const encode=text=>b64(new TextEncoder().encode(text));
  function encodedWords(text){
    let part='',list=[];
    for(const ch of text){
      if(new TextEncoder().encode(part+ch).length>42){list.push(part);part=''}
      part+=ch;
    }
    if(part)list.push(part);
    return list.map(s=>'=?UTF-8?B?'+encode(s)+'?=').join('\r\n ');
  }
  const wrap=s=>s.match(/.{1,76}/g)?.join('\r\n')||'';
  function mime(message,to,from,files){
    if(!valid(to)||!valid(from)||/[\r\n]/.test(message.subject))throw Error('Correo inválido.');
    const id=crypto.randomUUID(),mix='mix_'+id,alt='alt_'+id;
    const out=['From: '+encodedWords('Cárdenas y Asociados')+' <'+from+'>','To: '+to,'Reply-To: '+office,
      'Subject: '+encodedWords(message.subject),'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+mix+'"','','--'+mix,
      'Content-Type: multipart/alternative; boundary="'+alt+'"',''];
    for(const kind of ['plain','html'])out.push('--'+alt,'Content-Type: text/'+kind+'; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(message[kind])),'');
    out.push('--'+alt+'--','');
    for(const f of files){
      const file=encodeURIComponent(f.name.replace(/[\r\n\x00-\x1f]/g,'')).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
      out.push('--'+mix,'Content-Type: application/pdf','Content-Transfer-Encoding: base64',"Content-Disposition: attachment; filename*=UTF-8''"+file,'',wrap(f.encoded),'');
    }
    out.push('--'+mix+'--','');
    return encode(out.join('\r\n')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  async function pdf(file){
    if(!file||file.size>10*1024*1024||!file.name.toLowerCase().endsWith('.pdf'))throw Error('Elegí un PDF de hasta 10 MB.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('El archivo no es un PDF válido.');
    return {name:file.name.slice(0,140),size:bytes.length,encoded:b64(bytes)};
  }
  async function fingerprint(to,message,files){
    const src=[to,message.subject,message.html,...files.map(f=>f.encoded)].join('\n');
    return b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(src))));
  }
  const model={defaults,base,office,templates,esc,valid,normalize,today,period,dueDate,balances,cases,notice,vars,standard,fields,layoutFor,render,mime,pdf,fingerprint};
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else window.CyACorreoModelo=model;
})();
