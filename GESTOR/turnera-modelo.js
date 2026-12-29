'use strict';
/* Turnera privada. Las fechas son civiles en Buenos Aires y los montos se expresan en centavos. */
const CyATurneraModelo=(()=>{
 // Checkout del estudio, verificado con el simulador de la cuenta en diciembre de 2026.
 const amounts=[{label:'Al instante',bps:660},{label:'10 días',bps:460},{label:'18 días',bps:355},{label:'35 días',bps:156}];
 const oldRates=[629,439,339,149];
 const areas=[
   ['Derecho de Familia','Alimentos','Divorcio','Régimen de comunicación','Cuidado personal','Filiación','Violencia familiar','Autorización para viajar','Unión convivencial','Compensación económica'],
   ['Sucesiones y patrimonio','Sucesiones','Donaciones','Cuestiones patrimoniales','Concursos y quiebras'],
   ['Otras consultas','Derecho del Consumidor','Derecho de la Salud','Derecho laboral · empleadores','Derecho laboral · trabajadores','Accidentes laborales','Accidentes de tránsito','Derecho penal','Derecho previsional','Ejecuciones fiscales de ARCA']
 ];
 const names=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
 const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
 const pad=n=>String(n).padStart(2,'0');
 const asDate=s=>new Date(s+'T12:00:00Z');
 const asKey=d=>d.toISOString().slice(0,10);
 const plus=(s,n)=>asKey(new Date(+asDate(s)+86400000*n));
 const week=s=>(asDate(s).getUTCDay()+6)%7;
 const shift=(s,n)=>{let d=asDate(s.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+n);return asKey(d).slice(0,7)};
 const fullMonth=s=>months[Number(s.slice(5,7))-1]+' '+s.slice(0,4);
 const longDay=s=>names[week(s)]+' '+Number(s.slice(8,10))+' de '+months[Number(s.slice(5,7))-1].toLowerCase();
 const monthDays=ym=>Array.from({length:asDate(plus(shift(ym,1)+'-01',-1)).getUTCDate()},(_,i)=>ym+'-'+pad(i+1));
 const time=n=>pad(Math.floor(n/60))+':'+pad(n%60);
 const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
 const money=c=>'$'+(c/100).toLocaleString('es-AR',{minimumFractionDigits:c%100?2:0, maximumFractionDigits:2});
 // La confirmación exige la nueva revisión completa. El respaldo puede
 // responder que el cambio está pendiente o que el cobro está en revisión.
 function confirmedChange(before,after,day,start){
   return !!before&&!!after&&after.id===before.id&&after.state==='confirmed'&&!after.blocked&&!after.moving&&!after.calendarReview&&
     after.kind===before.kind&&after.day===day&&after.start===start&&after.end===start+before.end-before.start&&after.revision===before.revision+1;
 }
 // Una identidad corresponde siempre a una única ficha. Nunca mezclar campos
 // de dos personas con el mismo apellido o con un correo familiar compartido.
 function clientName(name){
   const who=String(name??'').normalize('NFC').toLocaleLowerCase('es-AR').replace(/[áàäâ]/g,'a').replace(/[éèëê]/g,'e')
    .replace(/[íìïî]/g,'i').replace(/[óòöô]/g,'o').replace(/[úùüû]/g,'u').replace(/[.,'’\-‐–]/g,' ').trim().split(/\s+/).sort();
   if(who.length<2||who.join(' ').length>120||!who.every(t=>/^\p{L}[\p{L}\p{M}]*$/u.test(t)))return null;
   return who;
 }
 function clientPerson(name,email){
   const who=clientName(name),addr=clientValue('email',email);
   return who&&addr?[who,addr]:null;
 }
 function clientIdentity(name,dni,email){
   const doc=String(dni??'').replace(/[.\s-]/g,'');
   const person=clientPerson(name,email);
   if(!person||!/^\d{6,8}$/.test(doc)||!Number(doc))return null;
   return JSON.stringify(['cya-client-1',String(Number(doc)),...person]);
 }
 // La ficha del titular se compara por un solo dato a elección. No se
 // completan documentos a partir de otros números ni se incluyen familiares.
 const clientFields=['name','dni','tax','email'];
 function clientValue(field,value){
   const text=String(value??'').trim();
   if(field==='name')return clientName(text)?.join(' ')||'';
   if(field==='email'){
     const mail=text.toLowerCase();
     return mail.length<=128&&/^[^\s@,;<>\x00-\x1f\x7f]+@[^\s@,;<>\x00-\x1f\x7f]+\.[^\s@,;<>\x00-\x1f\x7f]+$/.test(mail)?mail:'';
   }
   const digits=text.replace(/[.\s-]/g,'');
   if(field==='dni'&&/^\d{6,8}$/.test(digits)&&Number(digits))return String(Number(digits));
   if(field==='tax'&&/^\d{11}$/.test(digits)&&Number(digits))return digits;
   return '';
 }
 function clientKey(field,value){
   const normal=clientValue(field,value);
   return normal?JSON.stringify(['cya-dato-2',field,normal]):'';
 }
 function clientIndex(contact){
   const fields=clientFields.map(field=>clientKey(field,contact[field]));
   if(!fields.some(Boolean))return null;
   return [JSON.stringify(['cya-ficha-2',String(contact.id),...fields]),...fields,
    clientIdentity(contact.name,contact.dni,contact.email)||''];
 }
 async function clientDirectory(contacts,hash){
   const records=[],byKey=new Map(),autoLinks=[],byTarget=new Map();
   for(let i=0;i<contacts.length;i+=32){
     const rows=await Promise.all(contacts.slice(i,i+32).map(async contact=>{
       if(contact.archived||contact.group!=='current')return;
       const index=clientIndex(contact);
       if(!index)return;
       const keys=await Promise.all(index.map(value=>value?hash(value):''));
       // La clave sin correo permite reconocer la misma ficha al confirmar el alta.
       // Un campo ocupado, incluso si su formato es inválido, nunca se completa.
       const blank=clientIndex({...contact,email:''});
       const target=!blank?'':!String(contact.email??'').trim()?keys[0]:keys[4]?await hash(blank[0]):'';
       return [contact,keys,target];
     }));
     for(const row of rows){
       if(!row)continue;
       const [contact,keys,target]=row;
       if(target){autoLinks.push([target,keys[0]]);byTarget.set(target,contact)}
       records.push(keys);byKey.set(keys[0],contact);
     }
   }
   records.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
   autoLinks.sort((a,b)=>a[0].localeCompare(b[0]));
   return {byKey,records,autoLinks,byTarget,directory:[...new Set(records.map(r=>r[5]).filter(Boolean))].sort()};
 }
 const validReferral=bps=>Number.isInteger(bps)&&bps>=0&&bps<=10000;
 // Sobre el total de la modalidad y el tema elegidos. Redondear una sola
 // vez el descuento y recalcular el neto a cobrar, todo en centavos.
 function discounted(payment,bps){
   if(!validReferral(bps))throw Error('Porcentaje inválido.');
   if(!bps)return payment;
   const original=payment.total,discount=Math.round(original*bps/10000);
   const total=original-discount;
   if(bps===10000)return {...payment,original,discount:original,referralBps:bps,total:0,net:0,cost:0,fee:0,vat:0};
   if(!discount||total<1)return null;
   const cost=Math.round(total*payment.effective/10000);
   if(cost>=total)return null;
   const fee=Math.round(cost*10000/(10000+payment.iva));
   return {...payment,original,discount,referralBps:bps,total,net:total-cost,cost,fee,vat:cost-fee};
 }
 const price=(net,bps,iva)=>{
   if(!Number.isSafeInteger(net)||net<=0||![bps,iva].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=5000))throw Error('Importe o porcentaje fuera de rango.');
   // El simulador de Checkout redondea primero la tasa con IVA a dos decimales.
   const effective=Math.round(bps*(10000+iva)/10000);
   const breakdown=total=>{
     const cost=Math.round(total*effective/10000);
     const fee=Math.round(cost*10000/(10000+iva));
     return {net:total-cost,fee,vat:cost-fee,total,cost,bps,iva,effective};
   };
   let total=Math.round(net*10000/(10000-effective));
   while(breakdown(total).net<net)total++;
   while(total>1 && breakdown(total-1).net>=net)total--;
   return breakdown(total);
 };
 // Los enlaces nuevos descuentan el honorario en centavos. Se calcula la
 // comisión al final. Los códigos ya emitidos conservan su cálculo original.
 function linkFee(payment,bps){
   if(!validReferral(bps))throw Error('Porcentaje inválido.');
   if(!bps)return payment;
   const baseNet=payment.net,netDiscount=Math.round(baseNet*bps/10000);
   if(!netDiscount||bps<10000&&netDiscount>=baseNet)return null;
   const reduced=bps===10000?discounted(payment,bps):price(baseNet-netDiscount,payment.bps,payment.iva);
   return {...reduced,baseNet,netDiscount,original:payment.total,discount:payment.total-reduced.total,referralBps:bps};
 }
 // Cada modalidad admite la tarifa habitual, un descuento sobre el total,
 // un neto, un precio final o gratuidad. La llamada corta es una opción aparte.
 const defaultClients=()=>({call:{mode:'standard',value:0},video:{mode:'standard',value:0},office:{mode:'standard',value:0},brief:0});
 const validClients=r=>!!r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).every(k=>['call','video','office','brief'].includes(k))&&
   Number.isInteger(r.brief)&&(r.brief===0||r.brief>=5&&r.brief<=60)&&['call','video','office'].every(key=>{
     const v=r[key];return v&&Number.isSafeInteger(v.value)&&Object.keys(v).every(k=>k==='mode'||k==='value'||k==='duration')&&
       (v.duration===undefined||Number.isInteger(v.duration)&&v.duration>=5&&v.duration<=300)&&
       (v.mode==='standard'||v.mode==='free'?v.value===0:v.mode==='discount'?v.value>0&&v.value<10000:(v.mode==='fixed'||v.mode==='net')&&v.value>=100&&v.value<=1e9);
   });
 function clientFee(s,f,topic){
   const p=fee(s,f,topic),r=s.clients[f.key];
   if(f.brief||r.mode==='free')return {...discounted(p,10000),baseNet:p.net,netDiscount:p.net,referralBps:0,clientBps:10000,client:true,brief:!!f.brief};
   if(r.mode==='standard')return p;
   if(r.mode==='discount'){
     const reduced=discounted(p,r.value);
     return reduced?{...reduced,client:true,baseNet:p.net,netDiscount:p.net-reduced.net,referralBps:0,clientBps:r.value}:p;
   }
   if(r.mode==='net'){
     if(r.value>=p.net)return p;
     const reduced=price(r.value,p.bps,p.iva);
     return {...reduced,client:true,baseNet:p.net,netDiscount:p.net-r.value,original:p.total,discount:p.total-reduced.total};
   }
   // Nunca sustituir una tarifa por tema más baja por una tarifa de cliente mayor.
   const total=Math.min(p.total,r.value);
   if(total>=p.total)return p;
   const cost=Math.round(total*p.effective/10000),commission=Math.round(cost*10000/(10000+p.iva));
   return {...p,client:true,baseNet:p.net,netDiscount:p.net-(total-cost),original:p.total,discount:p.total-total,total,net:total-cost,cost,fee:commission,vat:cost-commission};
 }
 function clientFormats(s){
   const regular=s.formats.filter(f=>f.active).map(f=>({...f,duration:s.clients[f.key].duration||f.duration}));
   const call=regular.find(f=>f.key==='call');
   if(call&&s.clients.brief)regular.unshift({...call,title:'Llamada breve',duration:s.clients.brief,brief:true});
   return regular;
 }
 function memberFormat(s,f){
   const payment=clientFee(s,f),totalsByArea={},normalByArea={},netsByArea={},normalNetsByArea={};
   for(const topic of topics){
     if(s.disabled.includes(topic)||!feeSource(s,f.key,topic))continue;
     const adjusted=clientFee(s,f,topic),base=fee(s,f,topic);
     totalsByArea[topic]=adjusted.total;netsByArea[topic]=adjusted.net;
     normalByArea[topic]=base.total;normalNetsByArea[topic]=base.net;
   }
   return {...f,key:f.brief?'brief':f.key,payment,totalsByArea,netsByArea,normalByArea,normalNetsByArea,normal:fee(s,f).total};
 }
 const zone='America/Argentina/Buenos_Aires';
 const argentina=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const now=()=>argentina.format(new Date());
 const defaults=(today=now().slice(0,10))=>({
   live:true,from:today.slice(0,7)+'-01',until:plus(shift(today,13)+'-01',-1),buffer:120,notice:24,step:30,term:0,bps:amounts[0].bps,iva:2100,
   disabled:[],feesByArea:{},referralBps:0,clients:defaultClients(),formats:[
    {key:'call',title:'Llamada',via:'Por teléfono',icon:'phone',duration:30,net:3000000,active:true},
    {key:'video',title:'Videollamada',via:'Google Meet',icon:'video',duration:30,net:5000000,active:true},
    {key:'office',title:'Presencial',via:'En el estudio',icon:'building',duration:50,net:8000000,active:true}
   ],
   rules:names.map((_,i)=>i<5?[[600,780],[900,i===4?1020:1080]]:[]),
   closed:[{a:'2027-01-01',b:'2027-01-31'}],custom:{},
   busy:[], overrides:{}, loaded:''
 });
 // Mantener separados los ajustes permanentes, los eventos de Google y las pruebas del cliente.
 const preferences=state=>{
   const {live,buffer,notice,step,term,bps,iva,disabled,formats,rules,closed,custom,overrides,feesByArea,referralBps,clients}=state;
   return structuredClone({live,buffer,notice,step,term,bps,iva,disabled,formats,rules,closed,custom,overrides,feesByArea,referralBps,clients});
 };
 function restore(saved,today){
   const state=defaults(today);
   if(!saved)return state;
   for(const key of Object.keys(preferences(state))){
     if(Object.hasOwn(saved,key))state[key]=structuredClone(saved[key]);
   }
   // Actualizar solo los valores de referencia anteriores. Se conservan los personalizados.
   if(amounts[state.term]&&state.bps===oldRates[state.term])state.bps=amounts[state.term].bps;
   if(!Number.isInteger(state.notice)||state.notice<0||state.notice>8760)state.notice=24;
   if(![10,15,20,30,45,60].includes(state.step))state.step=30;
   if(!validReferral(state.referralBps))state.referralBps=0;
   if(!validClients(state.clients))state.clients=defaultClients();
   return state;
 }
 // Cada tema conserva el nombre que se guarda en la consulta. Los grupos
 // solo agregan un nivel de precios, sin alterar la lista del consultante.
 const feeGroups=[
   [...areas[0]],
   ['Sucesiones y patrimonio','Sucesiones','Donaciones','Cuestiones patrimoniales'],
   ['Derecho laboral','Derecho laboral · empleadores','Derecho laboral · trabajadores','Accidentes laborales']
 ];
 const topics=areas.flatMap(group=>group.slice(1));
 const parentFor=Object.fromEntries(feeGroups.flatMap(([name,...list])=>list.map(t=>[t,name])));
 const branches=[...feeGroups.map(g=>g[0]),...topics.filter(t=>!parentFor[t])].sort((a,b)=>a.localeCompare(b,'es'));
 const feeScopes=[...branches,...Object.keys(parentFor)];
 function validFees(data){
   const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
   return record(data)&&Object.entries(data).every(([scope,values])=>
     feeScopes.includes(scope)&&record(values)&&Object.keys(values).length>0&&
     Object.entries(values).every(([kind,net])=>['call','video','office'].includes(kind)&&Number.isSafeInteger(net)&&net>0&&net<=1e9));
 }
 // Un campo sin valor sigue la tarifa de su rama y, en última instancia,
 // la general. Nunca se copian al guardar los importes heredados.
 const feeSource=(state,kind,scope)=>{
   const rules=state.feesByArea;
   if(!scope||!rules)return '';
   if(rules[scope]?.[kind]!=null)return scope;
   const parent=parentFor[scope];
   return parent&&rules[parent]?.[kind]!=null?parent:'';
 };
 const netFor=(state,fmt,scope)=>{
   const source=feeSource(state,fmt.key,scope);
   return source?state.feesByArea[source][fmt.key]:fmt.net;
 };
 const fee=(state,fmt,scope)=>price(netFor(state,fmt,scope),state.bps,state.iva);
 function publicFormat(state,fmt){
   const payment=fee(state,fmt),totalsByArea={},netsByArea={};
   for(const topic of topics){
     if(state.disabled.includes(topic)||!feeSource(state,fmt.key,topic))continue;
     const p=fee(state,fmt,topic);totalsByArea[topic]=p.total;netsByArea[topic]=p.net;
   }
   return {...fmt,payment,totalsByArea,netsByArea};
 }
 function makeBooking(state,person,fmt,day,start,id){
   const payment=fee(state,fmt,person.area);
   return {id,person:{...person},format:{...fmt,net:payment.net},day,start,end:start+fmt.duration,face:fmt.key==='office',payment};
 }
 // Dividir eventos de varios días por medianoches locales. El fin es exclusivo.
 function agendaRows(month,items,edges=false){
   const rows=new Map();
   const startMonth=plus(month+'-01',edges?-1:0),endMonth=plus(shift(month,1)+'-01',edges?1:0);
   for(const e of items){
     if(e.status==='cancelled'||e.transparency==='transparent'||e.attendees?.some(a=>a.self&&a.responseStatus==='declined'))continue;
     const all=!!e.start?.date, when=dt=>dt?.date||argentina.format(new Date(dt.dateTime));
     if(!e.start||!e.end)continue;
     const a=when(e.start),b=when(e.end),from=a.slice(0,10),until=b.slice(0,10);
     const start=all?0:minutes(a.slice(11,16)),end=all?0:minutes(b.slice(11,16));
     const title=e.summary||'Ocupado';
     const face=!all&&/\bpresencial(?:es)?\b/i.test(title)&&!/\b(?:no presencial|virtual|remot[ao]|videollamada)\b/i.test(title);
     const id=[e.iCalUID||e.id||title,a].join('|');
     for(let d=from<startMonth?startMonth:from;d<endMonth&&(d<until||d===until&&end>0);d=plus(d,1)){
       const key=id+'|'+d;
       if(!rows.has(key))rows.set(key,{id,day:d,title,all,face,origin:e.origin,start:d===from?start:0,end:d===until?end:1440});
     }
   }
   return [...rows.values()];
 }
 function intervals(state,day){
   if(day<state.from||day>state.until||state.closed.some(x=>x.a<=day&&day<=x.b))return [];
   return state.custom[day]??state.rules[week(day)];
 }
 // Se aplica el margen una sola vez entre dos compromisos, si alguno requiere traslado.
 function nearby(state,day){
   const prev=plus(day,-1),next=plus(day,1),events=[];
   for(const e of [...state.busy,...(state.edges||[])]){
     if(e.occupies===false)continue;
     if(e.day===day)events.push(e);
     else if(e.day===prev||e.day===next){
       const delta=e.day===prev?-1440:1440;
       events.push({...e,start:e.start+delta,end:e.end+delta});
     }
   }
   return events;
 }
 function slots(state,day,fmt){
   if(!fmt||!state.live||!fmt.active||day.slice(0,7)!==state.loaded)return [];
   const today=now(),cutoff=Date.now()+(state.notice||0)*3600000;
   const midnight=Date.parse(day+'T00:00:00-03:00');
   if(day<today.slice(0,10))return [];
   const ranges=intervals(state,day);
   if(!ranges.length)return [];
   const events=nearby(state,day);
   const result=[];
   for(const [a,b] of ranges){
     for(let t=a;t+fmt.duration<=b;t+=state.step){
       if(midnight+t*60000<cutoff)continue;
       if(events.every(e=>{
         const gap=(fmt.key==='office'||e.face)?state.buffer:0;
         return t>=e.end+gap||t+fmt.duration+gap<=e.start;
       }))result.push(t);
     }
   }
   return result;
 }
 function first(state,fmt,ym=state.loaded){
   if(!ym||ym!==state.loaded)return null;
   let d=ym?ym+'-01':state.from;
   const last=ym?plus(shift(ym,1)+'-01',-1):state.until;
   const choices=fmt?[fmt]:state.formats.filter(f=>f.active);
   for(;d<=last;d=plus(d,1)){
     const t=Math.min(...choices.map(f=>slots(state,d,f)[0]??Infinity));
     if(Number.isFinite(t))return {day:d,t};
   }
   return null;
 }
 // Importes enteros en centavos. El cupón se expresa en pesos argentinos.
 function pesosEnLetras(cents){
   if(!Number.isSafeInteger(cents)||cents<0)throw Error('Importe inválido.');
   const small=['cero','un','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince',
     'dieciséis','diecisiete','dieciocho','diecinueve','veinte','veintiún','veintidós','veintitrés','veinticuatro','veinticinco','veintiséis','veintisiete','veintiocho','veintinueve'];
   const tens=['','','','treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'];
   const hundreds=['','ciento','doscientos','trescientos','cuatrocientos','quinientos','seiscientos','setecientos','ochocientos','novecientos'];
   const spell=n=>{
     if(n<30)return small[n];
     if(n<100)return tens[Math.floor(n/10)]+(n%10?' y '+small[n%10]:'');
     if(n===100)return 'cien';
     if(n<1000)return hundreds[Math.floor(n/100)]+(n%100?' '+spell(n%100):'');
     const k=n>=1e12?1e12:n>=1e6?1e6:1000,head=Math.floor(n/k);
     const unit=k===1e12?'billón':k===1e6?'millón':'mil';
     const prefix=head===1?(k===1000?'mil':'un '+unit):spell(head)+' '+(k===1000?'mil':k===1e6?'millones':'billones');
     return prefix+(n%k?' '+spell(n%k):'');
   };
   const ars=Math.floor(cents/100),rest=cents%100;
   const whole=spell(ars).replace(/veintiún$/,'veintiuno').replace(/\bun$/,'uno');
   return ((ars===1?'un peso':'pesos '+whole)+(rest?' con '+spell(rest)+(rest===1?' centavo':' centavos'):'')).toLocaleUpperCase('es-AR');
 }
 // El mismo enlace puede generar varios cupones. Cada uno acredita el neto
 // original una vez, sin duplicar el valor de la consulta en el saldo total.
 function couponSummary(rows,used,source,booking){
   const ownId='own/'+source,refId='ref/'+booking;
   const linked=new Map(rows.filter(r=>r.source===source).map(r=>[r.id,r.cents]));
   const original=linked.get(ownId);
   if(!Number.isSafeInteger(original)||original<1||linked.get(refId)!==original)
     throw Error('El pago cambió. Actualizá el historial para revisar el beneficio.');
   let own=0,cents=0,others=0,applied=0;
   for(const [id,amount] of linked){
     const spent=used?.[id]?.cents??0;
     if(amount!==original||!Number.isSafeInteger(spent)||spent<0||spent>amount||
       id!==ownId&&!/^ref\/[a-f0-9]{32}$/.test(id))throw Error('Revisá los importes en el historial.');
     applied+=spent;
     if(id===ownId)own=amount-spent;
     else if(id===refId)cents=amount-spent;
     else others+=amount-spent;
   }
   if(!cents)throw Error('El beneficio ya fue aplicado. Actualizá el historial.');
   const total=own+cents+others;
   const words=pesosEnLetras(total),amount=words+' ('+money(total)+')';
   return {cents,original,own,others,total,amount,applied};
 }
 // Sólo distribuir el crédito disponible sobre la primera cuota. Un cobro
 // puede aparecer de nuevo en el historial, pero su aplicación es única.
 function firstInstallment(rows,used,limit){
   if(!Number.isSafeInteger(limit)||limit<0||!Array.isArray(rows))throw Error('Revisá el importe de la primera cuota.');
   const selected=[],seen=new Set();
   let own=0,referred=0,remaining=limit,excess=0;
   for(const row of [...rows].sort((a,b)=>a.id.slice(0,3).localeCompare(b.id.slice(0,3))||a.paidAt-b.paidAt||a.id.localeCompare(b.id))){
     if(!/^(own|ref)\/[a-f0-9]{32}$/.test(row.id)||!Number.isSafeInteger(row.cents)||row.cents<1)throw Error('No se pudo verificar el pago.');
     if(used?.[row.id]||seen.has(row.id))continue;
     seen.add(row.id);
     const cents=Math.min(remaining,row.cents);
     excess+=row.cents-cents;
     if(!cents)continue;
     remaining-=cents;
     if(row.id.startsWith('own/'))own+=cents;else referred+=cents;
     selected.push({id:row.id,cents});
   }
   return {own,referred,cents:limit-remaining,remaining,excess,selected};
 }
 function invitation(b){
   return {title:'Consulta · '+b.person.name,where:b.format.key==='video'?'Google Meet':b.format.key==='office'?'Estudio jurídico':'Llamada al '+b.person.phone,
     day:b.day,start:b.start,end:b.end,guest:b.person.email};
 }
 return {confirmedChange,amounts,areas,names,months,pad,plus,week,shift,fullMonth,longDay,monthDays,time,minutes,money,price,fee,now,restore,preferences,agendaRows,defaults,makeBooking,intervals,nearby,slots,first,invitation,
   feeGroups,branches,parentFor,feeScopes,validFees,feeSource,netFor,publicFormat,validReferral,discounted,linkFee,clientIdentity,clientPerson,clientValue,clientKey,clientFields,clientIndex,clientDirectory,defaultClients,validClients,clientFee,clientFormats,memberFormat,firstInstallment,pesosEnLetras,couponSummary};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CyATurneraModelo;
