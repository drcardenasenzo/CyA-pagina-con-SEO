'use strict';
/* Turnera privada. Las fechas son civiles en Buenos Aires y los montos se expresan en centavos. */
const CyATurneraModelo=(()=>{
 // Checkout del estudio, verificado con el simulador de la cuenta en diciembre de 2026.
 const amounts=[{label:'Al instante',bps:660},{label:'10 días',bps:460},{label:'18 días',bps:355},{label:'35 días',bps:156}];
 const oldRates=[629,439,339,149];
 const areas=[
   ['Derecho de Familia','Alimentos','Divorcio','Régimen de comunicación','Cuidado personal','Filiación','Adopción','Violencia familiar','Autorización para viajar','Unión convivencial','Compensación económica','Restricción de la capacidad y sistemas de apoyo'],
   ['Sucesiones y patrimonio','Sucesiones','Donaciones','Cuestiones patrimoniales','Daños y perjuicios','Concursos y quiebras'],
   ['Otras consultas','Derecho animal y mascotas','Derecho del Consumidor','Derecho de la Salud','Derecho laboral · empleadores','Derecho laboral · trabajadores','Accidentes laborales','Accidentes de tránsito','Derecho penal','Contravenciones en CABA','Derecho previsional','Ejecuciones fiscales de ARCA']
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
 // La agenda anterior sigue siendo la de llamada y video. Nunca inferir
 // disponibilidad de una sala a partir de las franjas de atención a distancia.
 const emptyOffice=()=>({rules:names.map(()=>[]),custom:{},openHolidays:[]});
 const hoursFor=(state,kind)=>kind==='office'?state.officeHours:state;
 const officeScheduled=(state,today=now().slice(0,10))=>{
   const h=state.officeHours;
   return !!h&&(h.rules.some(r=>r.length>0)||Object.entries(h.custom).some(([d,r])=>d>=today&&d<=state.until&&r.length>0));
 };
 const defaults=(today=now().slice(0,10))=>({
   live:true,from:today.slice(0,7)+'-01',until:plus(shift(today,13)+'-01',-1),buffer:120,notice:48,moveNotice:48,unifiedLead:true,graceMinutes:60,step:30,term:0,bps:amounts[0].bps,iva:2100,
   disabled:[],feesByArea:{},referralBps:0,clients:defaultClients(),formats:[
    {key:'call',title:'Llamada',via:'Por teléfono',icon:'phone',duration:30,net:3000000,active:true},
    {key:'video',title:'Videollamada',via:'Google Meet',icon:'video',duration:30,net:5000000,active:true},
    {key:'office',title:'Presencial',via:'En el estudio',icon:'building',duration:50,net:8000000,active:true}
   ],
   rules:names.map((_,i)=>i<5?[[600,780],[900,i===4?1020:1080]]:[]),
   closed:[{a:'2027-01-01',b:'2027-01-31'}],custom:{},openHolidays:[],officeHours:emptyOffice(),
   busy:[], overrides:{}, loaded:''
 });
 // Mantener separados los ajustes permanentes, los eventos de Google y las pruebas del cliente.
 const preferences=state=>{
   const {live,buffer,notice,step,term,bps,iva,disabled,formats,rules,closed,custom,openHolidays,officeHours,overrides,feesByArea,referralBps,clients}=state;
   return structuredClone({live,buffer,notice,moveNotice:notice,step,term,bps,iva,disabled,formats,rules,closed,custom,openHolidays,officeHours,overrides,feesByArea,referralBps,clients});
 };
 function restore(saved,today){
   const state=defaults(today);
   if(!saved)return state;
   for(const key of Object.keys(preferences(state))){
     if(Object.hasOwn(saved,key))state[key]=structuredClone(saved[key]);
   }
   // Actualizar solo los valores de referencia anteriores. Se conservan los personalizados.
   if(amounts[state.term]&&state.bps===oldRates[state.term])state.bps=amounts[state.term].bps;
   // Migrar la configuración anterior 24/48 a 48/48. Desde aquí hay un
   // único plazo. Una elección posterior de 24/24 sigue siendo válida.
   // Las condiciones guardadas en cada reserva no pasan por restore().
   if(!Number.isInteger(state.notice)||state.notice<0||state.notice>8760||
      (state.notice===24&&saved.moveNotice===48))state.notice=48;
   state.moveNotice=state.notice;
   const holidays=list=>Array.isArray(list)?[...new Set(list.filter(d=>holiday(d)))].sort():[];
   state.openHolidays=holidays(state.openHolidays);
   if(!validHours(state.officeHours))state.officeHours=emptyOffice();
   state.officeHours.openHolidays=holidays(state.officeHours.openHolidays);
   if(![10,15,20,30,45,60].includes(state.step))state.step=30;
   if(!validReferral(state.referralBps))state.referralBps=0;
   if(!validClients(state.clients))state.clients=defaultClients();
   return state;
 }
 // Cada tema conserva el nombre que se guarda en la consulta. Los grupos
 // solo agregan un nivel de precios, sin alterar la lista del consultante.
 const feeGroups=[
   [...areas[0]],
   ['Sucesiones y patrimonio','Sucesiones','Donaciones','Cuestiones patrimoniales','Daños y perjuicios'],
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
 // Feriados nacionales argentinos, Ley 27.399. Los traslados de fin de semana
 // requieren una decisión específica. Los días no laborables no cierran la agenda.
 const holidayYears=new Map();
 function nationalHolidays(year){
   const y=Number(year);
   if(holidayYears.has(y))return holidayYears.get(y);
   const dates={};
   for(const [key,name] of Object.entries({
     '01-01':'Año Nuevo','03-24':'Día de la Memoria por la Verdad y la Justicia',
     '04-02':'Día del Veterano y de los Caídos en la Guerra de Malvinas',
     '05-01':'Día del Trabajador','05-25':'Revolución de Mayo',
     '06-20':'Paso a la Inmortalidad del General Belgrano','07-09':'Día de la Independencia',
     '12-08':'Inmaculada Concepción de María','12-25':'Navidad'
   }))dates[y+'-'+key]=name;
   for(const [key,name] of Object.entries({
     '06-17':'Paso a la Inmortalidad del General Güemes','08-17':'Paso a la Inmortalidad del General San Martín',
     '10-12':'Día del Respeto a la Diversidad Cultural','11-20':'Día de la Soberanía Nacional'
   })){
     const original=y+'-'+key;
     const day=original==='2025-10-12'?'2025-10-10':plus(original,[0,-1,-2,4,3,0,0][week(original)]);
     dates[day]=name;
   }
   const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3);
   const h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
   const n=h+l-7*m+114,easter=y+'-'+pad(Math.floor(n/31))+'-'+pad(n%31+1);
   for(const [diff,name] of [[-48,'Lunes de Carnaval'],[-47,'Martes de Carnaval'],[-2,'Viernes Santo']]){
     const day=plus(easter,diff);
     dates[day]=dates[day]?dates[day]+' · '+name:name;
   }
   const calendar=Object.freeze(Object.fromEntries(Object.keys(dates).sort().map(d=>[d,dates[d]])));
   holidayYears.set(y,calendar);
   return calendar;
 }
 const holiday=day=>typeof day==='string'&&/^20\d\d-\d\d-\d\d$/.test(day)?nationalHolidays(day.slice(0,4))[day]||'':'';
 function validHours(h){
   const ranges=a=>Array.isArray(a)&&a.length<=48&&a.every((r,k)=>Array.isArray(r)&&r.length===2&&
     r.every(Number.isInteger)&&r[0]>=0&&r[0]<r[1]&&r[1]<=1440&&(!k||r[0]>=a[k-1][1]));
   return !!h&&Array.isArray(h.rules)&&h.rules.length===7&&h.rules.every(ranges)&&
     !!h.custom&&typeof h.custom==='object'&&!Array.isArray(h.custom)&&
     Object.entries(h.custom).every(([d,r])=>/^20\d\d-[01]\d-[0-3]\d$/.test(d)&&Number.isFinite(Date.parse(d))&&plus(d,0)===d&&ranges(r));
 }
 function intervals(state,day,kind='call'){
   if(day<state.from||day>state.until||state.closed.some(x=>x.a<=day&&day<=x.b))return [];
   const schedule=hoursFor(state,kind);
   if(!schedule||holiday(day)&&!schedule.openHolidays?.includes(day))return [];
   return schedule.custom[day]??schedule.rules[week(day)];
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
   const ranges=intervals(state,day,fmt.key);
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
 // La huella de persona se limita a los beneficios, no cambia el correo
 // de la ficha ni la dirección a la que se envían códigos de verificación.
 function couponMailbox(input){
   const mail=clientValue('email',input);
   if(!mail)return '';
   const [user,domain]=mail.split('@'),primary=user.split('+')[0]||user;
   return ['gmail.com','googlemail.com'].includes(domain)?primary.replaceAll('.','')+'@gmail.com':primary+'@'+domain;
 }
 function couponPhone(input){
   const digits=String(input??'').replace(/\D/g,'');
   const local=digits.replace(/^0054(?=9?\d{10}$)/,'54').replace(/^549(?=\d{10}$)|^54(?=\d{10}$)|^0(?=\d{10}$)/,'');
   if(/^0?[1-9]\d{1,3}15\d{6,8}$/.test(local)&&/^0?\d{12}$/.test(local)){
     const domestic=local.replace(/^0/,'');
     return domestic.replace(/^(\d{2,4}?)15(?=\d{6,8}$)/,'$1');
   }
   return local;
 }
 const couponDay=at=>new Date(at-10800000).toISOString().slice(0,10);
 // Vigencia inclusiva de dos meses calendario. Si no existe el día, vence
 // el último día de ese mes. La descarga de un PDF nunca altera la emisión.
 function couponTerm(at){
   if(!Number.isSafeInteger(at)||at<=0)throw Error('Revisá la fecha del cupón.');
   const issued=couponDay(at),month=shift(issued,2);
   const expires=month+'-'+pad(Math.min(Number(issued.slice(8)),Number(plus(shift(month,1)+'-01',-1).slice(8))));
   return {issued,expires};
 }
 function couponBalance(amount,use){
   const spent=use?.cents??0;
   if(!Number.isSafeInteger(amount)||amount<1||!Number.isSafeInteger(spent)||spent<0||spent>amount)
     throw Error('Revisá los importes en el historial.');
   return amount-spent;
 }
 // Total del titular, sin repetir la consulta propia aunque haya varios enlaces.
 // Un cliente previo puede generar cupones sin tener crédito por consulta.
 function couponSummary(rows,used,source,booking){
   const refId='ref/'+booking,items=new Map(rows.filter(r=>r.active!==false&&!r.expired).map(r=>[r.id,r]));
   const current=items.get(refId);
   if(!current||current.source!==source)throw Error('El pago cambió o el cupón venció. Actualizá el historial.');
   const original=current.cents;
   let own=0,cents=0,others=0,applied=0,ownCount=0,firstExpiry=current.expires;
   const nets=new Map();
   for(const [id,item] of items){
     if(!/^(own|ref)\/[a-f0-9]{32}$/.test(id)||!item.source||nets.has(item.source)&&nets.get(item.source)!==item.cents)
       throw Error('Revisá los importes en el historial.');
     nets.set(item.source,item.cents);
     const left=couponBalance(item.cents,used?.[id]);
     applied+=item.cents-left;
     if(left&&item.expires&&(!firstExpiry||item.expires<firstExpiry))firstExpiry=item.expires;
     if(id.startsWith('own/')){
       if(++ownCount>1||id!=='own/'+item.source)throw Error('Revisá el historial de consultas.');
       own=left;
     }else if(id===refId)cents=left;
     else others+=left;
   }
   if(!cents)throw Error('El beneficio ya fue utilizado. Actualizá el historial.');
   const total=own+cents+others;
   const amount=pesosEnLetras(total)+' ('+money(total)+')';
   return {cents,original,own,others,total,amount,applied,issued:current.issued,expires:current.expires,firstExpiry};
 }
 // Compatibilidad con el primer formato del libro que sólo guardaba la cuota inicial.
 function turnAllocations(plan){
   if(!plan)return {};
   return {...(plan.turnCredit?{[plan.start]:plan.turnCredit}:{}),...plan.turnCredits};
 }
 function turnCreditAt(plan,month){
   return plan?.turnCredits?.[month]??(plan?.start===month?plan?.turnCredit:undefined);
 }
 function turnUsage(contacts,stored){
   const uses={...stored},log=new Map();
   for(const c of contacts)for(const p of c.plans||[]){
     for(const [month,credit] of Object.entries(turnAllocations(p)))for(const item of credit.selected||[]){
       if(!/^(own|ref)\/[a-f0-9]{32}$/.test(item.id)||!Number.isSafeInteger(item.cents)||item.cents<1)continue;
       if(!log.has(item.id))log.set(item.id,[]);
       log.get(item.id).push({cents:item.cents,contact:c.id,plan:p.id,month,at:item.at});
     }
   }
   // No liberar un saldo porque se haya archivado o eliminado un plan.
   for(const [id,list] of log){
     const cents=list.reduce((s,u)=>s+u.cents,0),last=list.sort((a,b)=>a.at-b.at||a.month.localeCompare(b.month)).at(-1);
     const prior=uses[id];
     if(!prior||prior.cents<cents||prior.cents===cents&&!prior.log?.length)
       uses[id]={...last,cents,log:list};
   }
   return uses;
 }
 // Un solo beneficio por confirmación del operador. La selección contiene
 // únicamente cuotas pendientes en pesos, con el saldo real después de otros usos.
 function planCoupon(benefit,prior,slots,carry){
   if(!/^(own|ref)\/[a-f0-9]{32}$/.test(benefit?.id)||benefit.active===false||benefit.expired)
     throw Error('Este beneficio no está disponible.');
   const available=couponBalance(benefit.cents,prior);
   let left=available,previous='';
   const entries=[];
   for(const slot of slots){
     if(!left||!carry&&entries.length)break;
     if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(slot.month)||slot.month<=previous||!Number.isSafeInteger(slot.cents)||slot.cents<1)
       throw Error('Revisá las cuotas seleccionadas.');
     const cents=Math.min(left,slot.cents);
     entries.push({month:slot.month,before:slot.cents,cents,due:slot.cents-cents});
     left-=cents;previous=slot.month;
   }
   if(!entries.length)throw Error('No hay saldo para aplicar a esta cuota.');
   return {available,cents:available-left,remaining:left,entries};
 }
 function applyCoupon(plan,contact,uses,benefit,selection,at,date){
   const id=benefit.id,prior=uses?.[id];
   if(prior&&prior.contact!==contact||selection.available!==couponBalance(benefit.cents,prior)||
     selection.cents<=0||selection.cents>selection.available)throw Error('El saldo cambió. Revisá el historial.');
   const turnCredits=turnAllocations(plan),paid={...plan.paid};
   const log=prior?.log?.slice()||(prior?[{cents:prior.cents,at:prior.at,plan:prior.plan,contact:prior.contact,month:prior.month}]:[]);
   let sum=0;
   for(const {month,cents,due} of selection.entries){
     if(paid[month]||!Number.isSafeInteger(cents)||cents<=0||!Number.isSafeInteger(due)||due<0)throw Error('Revisá la cuota.');
     const prev=turnCredits[month]||{cents:0,own:0,referred:0,selected:[]};
     const type=id.startsWith('own/')?'own':'referred';
     turnCredits[month]={...prev,cents:prev.cents+cents,[type]:prev[type]+cents,selected:[...prev.selected,{id,cents,at}]};
     if(!due)paid[month]={ars:0,uma:0,coveredByTurn:true,recordedOn:date};
     log.push({cents,contact,plan:plan.id,month,at});sum+=cents;
   }
   if(sum!==selection.cents)throw Error('El importe aplicado cambió.');
   const updated={...plan,paid,turnCredits};
   delete updated.turnCredit;
   return {updated,turnUses:{...uses,[id]:{...log.at(-1),cents:(prior?.cents||0)+sum,log}}};
 }
 // Distribución resumida para las versiones anteriores del Gestor y reportes.
 function firstInstallment(rows,used,limit){
   if(!Number.isSafeInteger(limit)||limit<0||!Array.isArray(rows))throw Error('Revisá el importe de la primera cuota.');
   const selected=[],seen=new Set();
   let own=0,referred=0,remaining=limit,excess=0;
   for(const row of [...rows].sort((a,b)=>a.id.slice(0,3).localeCompare(b.id.slice(0,3))||a.paidAt-b.paidAt||a.id.localeCompare(b.id))){
     if(!/^(own|ref)\/[a-f0-9]{32}$/.test(row.id)||!Number.isSafeInteger(row.cents)||row.cents<1)throw Error('No se pudo verificar el pago.');
     if(row.active===false||row.expired||seen.has(row.id))continue;
     seen.add(row.id);
     const balance=couponBalance(row.cents,used?.[row.id]);
     const cents=Math.min(remaining,balance);
     excess+=balance-cents;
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
 return {confirmedChange,amounts,areas,names,months,pad,plus,week,shift,fullMonth,longDay,monthDays,time,minutes,money,price,fee,now,restore,preferences,agendaRows,defaults,makeBooking,nationalHolidays,holiday,hoursFor,validHours,officeScheduled,intervals,nearby,slots,first,invitation,
   feeGroups,branches,parentFor,feeScopes,validFees,feeSource,netFor,publicFormat,validReferral,discounted,linkFee,clientIdentity,clientPerson,clientValue,clientKey,clientFields,clientIndex,clientDirectory,defaultClients,validClients,clientFee,clientFormats,memberFormat,firstInstallment,pesosEnLetras,couponSummary,couponMailbox,couponPhone,couponDay,couponTerm,couponBalance,turnAllocations,turnCreditAt,turnUsage,planCoupon,applyCoupon};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CyATurneraModelo;
