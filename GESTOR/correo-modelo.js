'use strict';
(function(){
  const office='dr_cardenas@cardenasyasociados.com.ar';
  const defaults={v:0,templates:[],deadline:10,before:8,after:11,alerts:false,bank:'',from:office};
  const base=[
    {id:'nota',name:'Mensaje institucional',title:'Comunicación del estudio',subject:'Cárdenas y Asociados',body:'Hola, {{nombre}}.\n\nLe escribimos desde el estudio Cárdenas y Asociados.\n\nQuedamos a su disposición para cualquier consulta.'},
    {id:'aviso',name:'Próximo vencimiento',title:'Recordatorio de pago',subject:'Honorarios de {{periodo}} · Cárdenas y Asociados',stage:'aviso',body:'Hola, {{nombre}}.\n\nLe recordamos que el plazo para abonar los honorarios es del 1 al {{dia}} de {{periodo}}, inclusive.\n\nSi ya realizó la transferencia, puede desestimar este mensaje.'},
    {id:'saldo',name:'Pago pendiente',title:'Honorarios pendientes',subject:'Honorarios de {{periodo}} · Cárdenas y Asociados',stage:'saldo',body:'Hola, {{nombre}}.\n\nAl revisar los pagos de {{periodo}}, aún figura pendiente el importe indicado. El plazo de pago finalizó el {{vencimiento}}.\n\nSi ya realizó la transferencia, puede responder a este correo para que revisemos la acreditación. Muchas gracias.'},
    {id:'acuerdo',name:'Convenio de honorarios',title:'Convenio de honorarios',subject:'Convenio de honorarios · Cárdenas y Asociados',pdf:true,body:'Hola, {{nombre}}.\n\nAdjuntamos el convenio de honorarios para su lectura y revisión. Si desea realizar alguna consulta antes de firmarlo, puede responder a este correo.'},
    {id:'estado',name:'Estado de cuenta',title:'Estado de cuenta',subject:'Estado de cuenta · Cárdenas y Asociados',pdf:true,body:'Hola, {{nombre}}.\n\nAdjuntamos el estado de su cuenta con el detalle de las cuotas y los pagos registrados por el estudio.\n\nSi observa alguna diferencia, puede responder a este correo.'},
    {id:'carta',name:'Carta de pago',title:'Carta de pago',subject:'Carta de pago · Cárdenas y Asociados',pdf:true,body:'Hola, {{nombre}}.\n\nLe remitimos en archivo adjunto la carta de pago correspondiente a la obligación que se detalla en el documento.\n\nLe solicitamos que confirme su recepción.'},
    {id:'presupuesto',name:'Presupuesto',title:'Presupuesto de honorarios',subject:'Presupuesto de honorarios · Cárdenas y Asociados',pdf:true,body:'Hola, {{nombre}}.\n\nLe enviamos adjunto el presupuesto solicitado, con el detalle de los honorarios y las condiciones de pago.\n\nQuedamos a disposición para aclarar cualquier duda.'}
  ];
  const templates=config=>[...base.map(b=>({...b,...config.templates.find(t=>t.id===b.id)})),...config.templates.filter(t=>!base.some(b=>b.id===t.id))];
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
  const standard=`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f3f7;font-family:Arial,sans-serif;color:#263954">
<tr><td align="center" style="padding:14px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:586px;background-color:#ffffff;border-radius:10px">
<tr><td align="center" style="background-color:#071b3d;padding:25px 12px 23px;border-bottom:3px solid #cda65b;border-radius:10px 10px 0 0">
<div style="font-family:Georgia,serif;color:#ffffff;font-size:26px;line-height:34px">Cárdenas y Asociados</div>
<div style="color:#ead09c;font-size:10px;letter-spacing:3px;line-height:22px">ESTUDIO JURÍDICO</div></td></tr>
<tr><td style="padding:26px 7% 24px;font-size:15px;line-height:1.65;overflow-wrap:anywhere">
<div style="color:#071b3d;font-family:Georgia,serif;font-size:24px;line-height:1.25;margin-bottom:18px">{{titulo}}</div>
{{mensaje}}
<div style="border-top:1px solid #e1e5eb;margin-top:22px;padding-top:17px;color:#071b3d;font-size:14px"><strong>Dr. Cárdenas Enzo Javier</strong><br><span style="color:#566780;font-size:13px">Abogado · T° 153 F° 712 CPACF</span></div>
</td></tr>
<tr><td align="center" style="padding:15px 8px;border-top:1px solid #e1e5eb;font-size:12px"><a href="https://www.cardenasyasociados.com.ar/" style="color:#465875;text-decoration:none">cardenasyasociados.com.ar</a></td></tr>
</table></td></tr></table>`;
  function cleanHTML(source){
    // No se insertan datos de clientes en atributos ni se admiten píxeles externos.
    const fragment=DOMPurify.sanitize(source,{RETURN_DOM_FRAGMENT:true,ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,
      ALLOWED_TAGS:['table','tr','td','th','tbody','thead','tfoot','h1','h2','h3','h4','p','div','br','span','strong','b','em','i','a','ul','ol','li','hr','small','u','blockquote','center'],
      ALLOWED_ATTR:['align','valign','bgcolor','width','height','cellpadding','cellspacing','border','colspan','rowspan','style','href','role']});
    const safe=/^(background(-color)?|color|border(-(?:left|right|top|bottom|radius|width|color|style|collapse))?|font(-(?:family|weight|style|size))?|text-(align|decoration|transform)|letter-spacing|line-height|overflow-wrap|word-break|white-space|vertical-align|padding(-(?:left|right|top|bottom))?|margin(-(?:left|right|top|bottom))?|(?:max-|min-)?(?:width|height))$/;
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
    let body=lines(message),plain=message;
    if(t.stage){
      if(!r.amount)throw Error('Elegí los pendientes de Caja para completar el importe.');
      const label='Pendiente de '+data.periodo;
      body+=`<div style="margin-top:20px;padding:15px 18px;background-color:#f3f5f9;border-left:3px solid #cda65b;color:#071b3d"><div style="font-size:13px">${esc(label)}</div><strong style="font-size:22px;line-height:1.6">${esc(r.amount)}</strong><br><span style="font-size:13px">Vencimiento · ${esc(data.vencimiento)}</span></div>`;
      plain+='\n\n'+label+' · '+r.amount+'\nVencimiento · '+data.vencimiento;
    }
    const layout=t.html?.trim()?cleanHTML(t.html):standard;
    const parts=layout.split('{{mensaje}}');
    if(parts.length!==2)throw Error('El diseño debe incluir {{mensaje}} una sola vez.');
    const markup=parts.map(part=>replace(part,{...data,titulo:title},true)).join(body);
    const html='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0">'+markup+'</body></html>';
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
  const model={defaults,base,office,templates,esc,valid,normalize,today,period,dueDate,balances,cases,notice,vars,standard,render,mime,pdf,fingerprint};
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else window.CyACorreoModelo=model;
})();
