'use strict';
(function(){
  const office='no_reply@cardenasyasociados.com.ar';
  const defaults={v:0,templates:[],deadline:10,before:8,after:11,alerts:false,bank:'',from:office};
  const name='Cárdenas y Asociados',contact='info@cardenasyasociados.com.ar';
  const base=[
    {id:'nota',name:'Mensaje institucional',title:'Contacto con el estudio',subject:'Cómo comunicarse con el estudio',
      body:'Hola, {{nombre}}.\n\nPara hacer una consulta, enviarnos documentación o coordinar una reunión, puede escribirnos a la siguiente dirección.'},
    {id:'aviso',name:'Próximo vencimiento',title:'Próximo vencimiento',subject:'Honorarios de {{periodo}} · Vencimiento el {{dia}}',
      stage:'aviso',body:'Hola, {{nombre}}.\n\nLe recordamos que el plazo para abonar los honorarios es del 1 al {{dia}} de cada mes, inclusive.\n\nSi ya realizó el pago, puede desestimar este aviso.'},
    {id:'saldo',name:'Pago pendiente',title:'Saldo pendiente',subject:'Honorarios de {{periodo}} · Saldo pendiente',
      stage:'saldo',body:'Hola, {{nombre}}.\n\nSegún nuestros registros, aún queda un saldo pendiente de los honorarios de {{periodo}}.\n\nSi ya hizo la transferencia, puede enviarnos el comprobante para que revisemos la acreditación.'},
    {id:'acuerdo',name:'Convenio de honorarios',title:'Convenio de honorarios',subject:'Su convenio de honorarios para revisión',
      pdf:true,body:'Hola, {{nombre}}.\n\nLe enviamos el convenio de honorarios para su revisión.\n\nLe pedimos que revise sus datos y las condiciones de pago. Si desea proponer un cambio, puede escribirnos antes de firmar.'},
    {id:'estado',name:'Estado de cuenta',title:'Estado de cuenta',subject:'Su estado de cuenta · Cárdenas y Asociados',
      pdf:true,body:'Hola, {{nombre}}.\n\nEn el documento adjunto encontrará el detalle de sus cuotas, los pagos registrados y el saldo de su cuenta.\n\nSi advierte una diferencia, indíquenos la fecha y el importe del pago que desea revisar.'},
    {id:'carta',name:'Carta de pago',title:'Carta de pago',subject:'Su carta de pago · Cárdenas y Asociados',
      pdf:true,body:'Hola, {{nombre}}.\n\nAdjuntamos la carta de pago que acredita la cancelación de la obligación indicada en el documento.\n\nLe recomendamos conservar el archivo junto con sus comprobantes.'},
    {id:'presupuesto',name:'Presupuesto',title:'Presupuesto de honorarios',subject:'Propuesta de honorarios · Cárdenas y Asociados',
      pdf:true,body:'Hola, {{nombre}}.\n\nGracias por su consulta. Le enviamos el presupuesto con el detalle de los honorarios y la modalidad de pago.\n\nQuedamos a su disposición para aclarar cualquier punto de la propuesta.'}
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
      vencimiento:new Date(dueDate(month,config.deadline)+'T12:00:00Z').toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}),datos_pago:(config.bank||"").trim()};
  }
  function replace(text,data,html=false){
    const result=String(text).replace(/\{\{\s*([^{}]*?)\s*\}\}/g,(_,key)=>{
      if(!Object.hasOwn(data,key)||!data[key])throw Error('Falta completar {{'+key+'}}.');
      return html?esc(data[key]).replace(/\n/g,'<br>'):data[key];
    });
    if(result.includes('{{')||result.includes('}}'))throw Error('Revisá las llaves de las variables.');
    return result;
  }
  const lines=value=>esc(value).split(/\n\s*\n/).map((p,i)=>'<div style="padding-top:'+(i?15:0)+'px">'+p.replace(/\n/g,'<br>')+'</div>').join('');
  // Las tres cabeceras son originales del estudio. Al enviar se empaquetan como
  // partes MIME relacionadas, sin recursos remotos ni identificadores de lectura.
  const artByType={nota:'avenida',aviso:'puente',saldo:'avenida',acuerdo:'portico',estado:'puente',carta:'portico',presupuesto:'puente'};
  const artCID=art=>'cya-'+art+'@cardenasyasociados.com.ar';
  const artPath=art=>'./correo/'+art+'-01.png';
  const navy='#071b3d',blue='#102d55',gold='#cda65b',soft='#ead09c',cream='#f6f0e6',ivory='#fcfaf6',ink='#36404b',muted='#69727c';
  const sans='Arial,Helvetica,sans-serif',serif="Georgia,'Times New Roman',serif";
  const domain='www.cardenasyasociados.com.ar';
  const table=(rows,style='',width='100%')=>`<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="${width}" style="border-spacing:0;width:${width};${style}">${rows}</table>`;
  const row=(content,style='',align='left')=>`<tr><td align="${align}" style="${style}">${content}</td></tr>`;
  const text=(s,style)=>`<div style="${style}">${s}</div>`;
  const font=(size,line,color=ink,bold=false,face=sans)=>`font-family:${face};font-weight:${bold?'bold':'normal'};font-size:${size}px;line-height:${line};color:${color}`;
  const column='padding-left:6.4%;padding-right:6.4%;';
  const border='1px solid '+cream;
  const safeWrap=';word-break:break-word;overflow-wrap:anywhere';
  const headline=(size=30,color=navy,face=sans)=>`<h1 style="margin:0;${font(size,'1.14',color,face===sans,face)};letter-spacing:-0.85px${safeWrap}">{{titulo}}</h1>`;
  const link=(label,href,style)=>`<a href="${href}" style="${style}">${label}</a>`;
  const price=(color=navy,size=39)=>text('{{importe}}',font(size,'1.14',color,true)+';letter-spacing:-1.4px'+safeWrap);
  const rule=()=>table(row('&nbsp;',`background-color:${gold};line-height:3px;height:3px;font-size:1px`),'','52px');
  const message=(pad=25)=>row('{{mensaje}}',column+`padding-top:${pad}px;${font(16,1.55)}${safeWrap}`);
  const action=(label,primary=false)=>{
    const style=font(14,'20px',primary?'#ffffff':blue,true)+';text-decoration:none;display:inline-block';
    const button=primary?table(row(link(label,'mailto:'+contact,style+';padding:13px 24px'),`background-color:${navy};border-radius:5px`,'center'),'','auto'):
      link(label,'mailto:'+contact,style+`;border-bottom:2px solid ${gold};padding-bottom:3px`);
    return row(button,column+'padding-top:22px');
  };
  const heading=(size=30,face=sans)=>row(headline(size,navy,face),column+'padding-top:31px');
  // La indicación de PDF identifica el adjunto real. No simula un botón de descarga.
  function file(label){
    const badge=table(row('PDF',font(11,'24px',blue,true)+`;letter-spacing:.6px;border:1px solid ${gold};border-radius:3px`,'center'),'','41px');
    return row(table(`<tr><td valign="middle" width="54" style="width:54px">${badge}</td><td valign="middle" style="${font(14,'21px',blue)}">${label}</td></tr>`,
      `border-top:${border};padding-top:18px`),column+'padding-top:23px');
  }
  const logo=art=>`<img src="cid:${artCID(art)}" width="600" alt="Cárdenas y Asociados · Estudio Jurídico" style="display:block;width:100%;height:auto;max-width:600px;border:0;${font(19,'54px',soft,true,serif)}">`;
  const footer=row(table(
    row(text(name,font(16,'23px',navy,true,serif))+link(domain,'https://'+domain+'/',font(13,'22px',blue)+';text-decoration:none'),
      `padding:23px 0 24px;border-top:1px solid ${soft}`)
  ),column+'padding-top:32px');
  const letter=rows=>table(row(table(
    row('{{membrete}}',`background-color:${navy};font-size:0;line-height:0;border-bottom:2px solid ${gold}`,'center')+
    rows+footer,'max-width:600px;background-color:#ffffff;table-layout:fixed'),
    'padding:0','center'),`background-color:${ivory};font-family:${sans};table-layout:fixed`);
  const label=(s,c=muted)=>text(s,font(13,'20px',c));
  const layouts={
    nota:letter(heading(31,serif)+row(rule(),column+'padding-top:15px')+message(21)+
      row(link(contact,'mailto:'+contact,font(15,'24px',blue,true)+';text-decoration:underline'+safeWrap),column+'padding-top:17px')),
    aviso:letter(heading(28)+
      row(table(
        row(label('Honorarios de {{periodo}}',blue)+text(price(),'padding:6px 0 15px'),`padding:18px 5% 0;background-color:${ivory}`)+
        row(table(row('Hasta el <strong>{{vencimiento}}</strong>',font(15,'22px',blue)+`;border-top:1px solid ${soft};padding:13px 0 15px`)),`padding:0 5%;background-color:${ivory}`),
        'table-layout:fixed'),column+'padding-top:20px')+
      message(23)+action('Consultar por el pago')),
    saldo:letter(row(headline(25,'#ffffff')+text(price('#ffffff',40),'padding:10px 0 16px')+
      text('Venció el <strong>{{vencimiento}}</strong>',font(15,'22px',soft)),column+`background-color:${blue};padding-top:22px;padding-bottom:24px`)+
      message(26)+action('Enviar comprobante',true)),
    acuerdo:letter(heading(34,serif)+row(rule(),column+'padding-top:16px')+message(23)+
      file('Convenio adjunto para su revisión')+action('Consultar sobre el convenio')),
    estado:letter(heading(29)+file('Detalle de movimientos adjunto')+message()+action('Solicitar una revisión')),
    carta:letter(row(headline(36,navy,serif),column+'padding-top:32px','center')+
      row(rule(),column+'padding-top:15px','center')+message(26)+file('Carta de pago adjunta')),
    presupuesto:letter(row(headline(32,navy,serif),column+`padding-top:24px;padding-bottom:24px;background-color:${cream}`)+
      message(25)+action('Consultar por la propuesta',true)+file('Presupuesto adjunto'))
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
  function transferDetails(value){
    // El contenido proviene de Configuración. Conservar saltos sin interpretar HTML.
    const details=value.split(/\r?\n/).map(line=>esc(line)).join('<br>');
    return text(table(
      row(text('Datos para transferir',font(15,'22px',navy,true))+
        text(details,font(15,'23px',ink)+';padding-top:6px'+safeWrap),
        `padding:16px 5%;border-left:3px solid ${gold};background-color:${ivory}`),
      'table-layout:fixed'),'padding-top:20px');
  }
  function render(t,r,month,config){
    const data=fields(r,month,config);
    const subject=replace(t.subject.trim(),data),title=replace(t.title.trim(),data),message=replace(t.body.trim(),data);
    if(!subject||subject.length>190||/[\r\n\x00-\x1f]/.test(subject))throw Error('Revisá el asunto del correo.');
    if(!title||!message)throw Error('Completá el título y el mensaje.');
    const layout=t.html?.trim()?cleanHTML(t.html):layoutFor(t);
    const parts=layout.split('{{mensaje}}');
    if(parts.length!==2)throw Error('El diseño debe incluir {{mensaje}} una sola vez.');
    let body=t.html?.trim()?esc(message).replace(/\n/g,'<br>'):lines(message),plain=message;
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
        body+=`<div style="margin-top:20px;padding:15px 18px;background-color:#fcfaf6;border-left:3px solid #cda65b;color:#071b3d">${amountLine}${dateLine}</div>`;
      }
      plain+='\n\n'+label+' · '+r.amount+'\n'+date;
      // Respetar la ubicación elegida en las plantillas editadas y las copias.
      const paymentVar=/\{\{\s*datos_pago\s*\}\}/;
      if(data.datos_pago){
        if(!paymentVar.test(embedded))body+=transferDetails(data.datos_pago);
        if(!paymentVar.test(t.body)&&!paymentVar.test(t.title))plain+='\n\nDatos para transferir\n'+data.datos_pago;
      }
    }
    if(layout.split('{{membrete}}').length>2)throw Error('El diseño admite un único membrete.');
    const art=layout.includes('{{membrete}}')?artByType[designOf(t)]:null;
    // El editor admite el membrete de la casa, nunca una URL de imagen arbitraria.
    const markup=parts.map(part=>part.split('{{membrete}}').map(section=>replace(section,{...data,titulo:title},true)).join(art?logo(art):'')).join(body);
    const html='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>'+esc(subject)+'</title></head><body style="margin:0;padding:0;-webkit-text-size-adjust:100%">'+markup+'</body></html>';
    if(new TextEncoder().encode(html).length>95000)throw Error('Reducí el tamaño del diseño o del mensaje.');
    return {subject,html,art,plain:title+'\n\n'+plain+'\n\n'+name+'\n'+contact+'\nhttps://'+domain+'/'};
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
  async function inlineArt(message){
    if(!message.art)return null;
    if(!Object.values(artByType).includes(message.art))throw Error('Membrete no reconocido.');
    const file=await fetch(artPath(message.art),{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(14000)});
    if(!file.ok)throw Error('No se pudo cargar el membrete. Volvé a intentarlo.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(bytes.length>250000||bytes.length<24||![137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b))throw Error('No se pudo verificar el membrete.');
    return {art:message.art,encoded:b64(bytes)};
  }
  function mime(message,to,from,files,image=null){
    if(!valid(to)||from!==office||/[\r\n\x00-\x1f]/.test(message.subject))throw Error('Correo inválido.');
    if(message.art&&(!Object.values(artByType).includes(message.art)||image?.art!==message.art||!image.encoded))throw Error('Falta el membrete del estudio.');
    const id=crypto.randomUUID(),mix='mix_'+id,alt='alt_'+id,related='rel_'+id;
    const out=['From: '+encodedWords(name)+' <'+office+'>','To: '+to,'Reply-To: '+encodedWords(name)+' <'+contact+'>',
      'Subject: '+encodedWords(message.subject),'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+mix+'"','','--'+mix,
      'Content-Type: multipart/alternative; boundary="'+alt+'"','',
      '--'+alt,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(message.plain)),'','--'+alt];
    if(message.art)out.push('Content-Type: multipart/related; type="text/html"; boundary="'+related+'"','','--'+related);
    out.push('Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(message.html)),'');
    if(message.art)out.push('--'+related,'Content-Type: image/png','Content-ID: <'+artCID(message.art)+'>',
      'Content-Disposition: inline','Content-Transfer-Encoding: base64','',wrap(image.encoded),'','--'+related+'--','');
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
  const model={defaults,base,office,name,contact,inlineArt,artCID,artPath,templates,esc,valid,normalize,today,period,dueDate,balances,cases,notice,vars,standard,fields,layoutFor,render,mime,pdf,fingerprint};
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else window.CyACorreoModelo=model;
})();
