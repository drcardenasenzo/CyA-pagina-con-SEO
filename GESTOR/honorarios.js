/* CyA — Ley 27.423. Este módulo no conoce la sesión ni persiste datos.
   Los montos se calculan como fracciones exactas; sólo se redondea al presentar. */
(function (api) {
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.CyAFees = api;
})(function () {
  'use strict';
  const gcd = (a,b) => b ? gcd(b,a%b) : a;
  class Fraction {
    constructor(n,d=1n) {
      if (!d) throw RangeError('Divisor nulo');
      if (d<0n) { n=-n; d=-d; }
      const k=gcd(n<0n?-n:n,d);
      this.n=n/k; this.d=d/k;
    }
    add(v){ const b=q(v); return new Fraction(this.n*b.d+b.n*this.d,this.d*b.d); }
    sub(v){ return this.add(q(v).mul(-1)); }
    mul(v){ const b=q(v); return new Fraction(this.n*b.n,this.d*b.d); }
    div(v){ const b=q(v); return new Fraction(this.n*b.d,this.d*b.n); }
    pct(v){ return this.mul(v).div(100); }
    cmp(v){ const b=q(v),x=this.n*b.d-this.d*b.n; return x<0n?-1:x>0n?1:0; }
    abs(){ return this.n<0n?this.mul(-1):this; }
    decimal(places=2) {
      const units=(this.abs().n*10n**BigInt(places)*2n+this.d)/(2n*this.d);
      const raw=String(units).padStart(places+1,'0');
      return (this.n<0n&&units?'-':'')+(places?raw.slice(0,-places)+'.'+raw.slice(-places):raw);
    }
  }
  function q(v) {
    if (v instanceof Fraction) return v;
    const [whole,part='']=String(v).split('.');
    return new Fraction(BigInt(whole+part),10n**BigInt(part.length));
  }
  function read(value) {
    let s=String(value??'').trim().replace(/^\$\s*/,'');
    if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(s)) s=s.replace(/\./g,'');
    if (!/^\d{1,15}(?:[.,]\d{1,6})?$/.test(s)) return null;
    return q(s.replace(',','.'));
  }
  function fmt(v,d=2,trim=false) {
    let [whole,part='']=q(v).decimal(d).split('.');
    if(trim) part=part.replace(/0+$/,'');
    return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(part?','+part:'');
  }
  const money=v=>'$ '+fmt(v), short=v=>'$ '+fmt(v,2,true);
  const uma=v=>fmt(v)+' UMA', exact=v=>fmt(v,6,true)+' UMA';
  const dateLabel=s=>s.split('-').reverse().join('/');
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Argentina/Buenos_Aires'}).format(new Date());
  const sources={
  "N1": "https://www.argentina.gob.ar/normativa/nacional/ley-27423-305057/actualizacion",
  "N2": "https://www.argentina.gob.ar/normativa/nacional/decreto-1077-2017-304970/texto",
  "N3": "https://www.argentina.gob.ar/normativa/nacional/ley-26994-235975/actualizacion",
  "N4": "https://www.argentina.gob.ar/normativa/nacional/ley-24432-1994-803/texto",
  "N5": "https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion",
  "N6": "https://www.argentina.gob.ar/normativa/nacional/ley-20744-25552/actualizacion",
  "N7": "https://www.argentina.gob.ar/normativa/nacional/decreto-157-2018-307203/texto",
  "N8": "https://www.argentina.gob.ar/normativa/nacional/ley-24522-25379/actualizacion",
  "N9": "https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion",
  "J1": "https://www.cij.gov.ar/blog/d/sentencia-SGU-771a8e1d-564d-43b0-b71f-f2717974b1a0.pdf#page=1",
  "J2": "https://www.cij.gov.ar/m/d/sentencia-SGU-fff44e38-ea5a-41a6-9b0d-ebe38e8017d1.pdf#page=3",
  "J3": "https://www.csjn.gov.ar/tribunales-federales-nacionales/d/sentencia-SGU-ca0f9f45-721e-44ea-8748-579c72bab001.pdf#page=2",
  "J4": "https://www.cij.gov.ar/li/d/sentencia-SGU-c0f4d990-bb49-4b75-bbff-ee261898f753.pdf#page=2",
  "J5": "https://www.cij.gov.ar/blog/d/sentencia-SGU-123d8a27-e218-44e8-a660-3f9702ddf9b6.pdf#page=1",
  "J6": "https://www.csjn.gov.ar/tribunales-federales-nacionales/d/sentencia-SGU-452e347f-0626-4b62-9286-a651e9a2a243.pdf#page=5",
  "J7": "https://www.cij.gov.ar/sentencias/d/sentencia-SGU-40be6096-703c-4821-89c6-04d81b624883.pdf#page=5",
  "J8": "https://w3.csjn.gov.ar/boletin/ver?data=14662#page=1",
  "J9": "https://www.csjn.gov.ar/tribunales-federales-nacionales/d/sentencia-SGU-886cd935-c6a2-4acc-8090-e8b785159fc1.pdf#page=5",
  "J10": "https://www.csjn.gov.ar/tribunales-federales-nacionales/d/sentencia-SGU-0145fdb9-7109-4d4b-b067-2246d8116525.pdf#page=1",
  "J11": "https://www.csjn.gov.ar/tribunales-federales-nacionales/d/sentencia-SGU-58b2b0e6-f0c2-4234-b376-21c5d428c98c.pdf#page=2",
  "J12": "https://new.cpacf.org.ar/public/noticia/6946/nuevas-herramientas-para-la-defensa-de-los-honorarios-profesionales"
};
  // La UMA la define el profesional. No se deduce de la fecha ni se consulta Caja.
  function parseRate(raw) {
    const n=read(raw);
    return n&&n.n>0n&&n.mul(100).d===1n?n:null;
  }
  const scaleTable=[[15,22,33],[45,20,26],[90,18,24],[150,17,22],[450,15,20],[750,13,17],[null,12,15]];
  // Piso del párrafo segundo. Aplicación de ambos extremos al excedente según Bobeda.
  function scale(base) {
    const b=q(base);
    const i=scaleTable.findIndex(([cap])=>!cap||b.cmp(cap)<=0);
    const [limit,lower,upper]=scaleTable[i];
    const [prev,,last]=scaleTable[i-1]||[0,0,0];
    const anchor=q(prev).pct(last), excess=b.sub(prev);
    const low=anchor.add(excess.pct(lower)), high=anchor.add(excess.pct(upper));
    const gap=i>0&&excess.cmp(1)<0;
    const drop=i>0&&high.cmp(scale(prev).high)<0;
    return {low,high,limit,lower,upper,anchor,excess,prev,last,grade:i+1,gap,drop};
  }
  const modes={estimate:'Estimar',agreement:'Acuerdo',check:'Controlar regulación',pay:'Valor al pago'};
  const kinds={
    general:'General',food:'Alimentos',estate:'Sucesiones',family:'Familia',writ:'Amparo y acciones constitucionales',
    incident:'Incidentes y tercerías',execution:'Ejecutivos y ejecución',injunction:'Cautelares',eviction:'Desalojo',
    property:'Inmuebles y división de bienes',collective:'Incidencia colectiva',labor:'Laboral',admin:'Administrativo',
    criminal:'Penal',court:'Recursos ante la Corte',letters:'Oficios y exhortos',extra:'Extrajudicial y mediación',
    other:'Otros supuestos'
  };
  const roles={lawyer:'Patrocinante',both:'Apoderado sin otro patrocinante',agent:'Solo representación'};
  const family={divorce:['Divorcio',10],effects:['Efectos del divorcio',25],parent:['Responsabilidad parental',25],
    contact:['Comunicación o cuidado personal',25],parentage:['Filiación',25],status:['Estado y familia',25],
    adoption:['Adopción',20],guardian:['Tutela',20],capacity:['Capacidad o inhabilitación',25],
    division:['Liquidación de la comunidad',null],review:['Otra pretensión de familia',null]};
  const criminal={complaint:['Denuncia con firma letrada',8],liberty:['Excarcelación, exención o coerción',10],
    probation:['Suspensión de juicio a prueba',10],plea:['Acta de juicio abreviado',15],
    investigation:['Hasta clausura o control de acusación',15],trial:['Desde clausura hasta sentencia',20],
    damages:['Acción civil indemnizatoria',null],valued:['Otro asunto con monto',null]};
  const extra={consult:['Consulta verbal',0.5],report:['Consulta con informe',1],letter:['Carta documento',1],
    study:['Estudio de actuaciones',1.5],advice:['Asistencia en actos jurídicos',1.5],charge:['Denuncia penal sin firma',3],
    meeting:['Asistencia a mediación o conciliación',2],expenses:['Gastos de inicio de juicio',0.5],
    settlement:['Arreglo extrajudicial',null],fix:['Regulación judicial extrajudicial',null],contract:['Redacción contractual',null]};
  const options=rows=>Object.fromEntries(Object.entries(rows).map(([id,[name]])=>[id,name]));
  const yesNo={no:'No',yes:'Sí'};
  const noRule={
    pension:'Previsional · art. 36 y DNU 157/2018. Verificar la aplicación de “Morales” al caso, la prestación debida y las costas.',
    insolvency:'Concurso o quiebra · revisar la etapa y las reglas de la Ley 24.522, arts. 265 y siguientes. Art. 63 observado.',
    expert:'Pericia · arts. 60 a 61 bis. Evaluar la tarea y la reforma de la Ley 27.802. No calcular a porcentaje del litigio.',
    referee:'Arbitraje · art. 29 inc. d. Valorar el patrocinio por art. 16. Separar los honorarios del árbitro.',
    special:'Confirmar la norma aplicable y la labor antes de cuantificar.'
  };

  // El mismo modelo describe los campos visibles, la cuenta y el contenido del PDF.
  function calculate(input={},asOf=today()) {
    const rows=[], steps=[], warnings=[], errors=[], links=new Map(), data=[];
    let group='main', base=null, low=null, high=null, reason='', comparison='', title='', subtitle='', criterion=false;
    let applyRole=true, allowStage=false, floor=0, scaleFactor=q(1), manual=false, grade=null;
    let rate,scope,origin,kind,instance='first', date;
    const add=(label,value)=>steps.push([label,value]);
    const warn=s=>{if(!warnings.includes(s))warnings.push(s)};
    const fail=(key,message)=>errors.push({key,message});
    const link=(label,code)=>links.set(label,sources[code]||code);
    const review=s=>{if(!reason)reason=s;warn(s)};
    function field(key,label,type,settings={}) {
      const value=String(input[key]??settings.initial??'');
      rows.push({key,label,type,value,group,...settings});
      return value;
    }
    function pick(key,label,list,initial=Object.keys(list)[0],type='pick') {
      let value=field(key,label,type,{list,initial});
      if(!Object.hasOwn(list,value)) {
        rows.at(-1).value=initial; value=initial;
      }
      return value;
    }
    const seg=(key,label,list)=>pick(key,label,list,undefined,'segment');
    const text=(key,label,hint='',required=false)=>{
      const value=field(key,label,'text',{hint}).trim();
      if(required&&!value) fail(key,'Completá '+label.toLowerCase()+'.');
      return value;
    };
    function number(key,label,{unit='$',initial='',optional=false,zero=false,cap=null,hint=''}={}) {
      const raw=field(key,label,'number',{unit,initial,hint,optional});
      if(!raw.trim()&&optional)return q(0);
      const n=read(raw);
      if(!n||(!zero&&!n.n)||(cap&&n.cmp(cap)>0)||(unit==='$'&&n.mul(100).d!==1n)) {
        fail(key,!raw?'Ingresá '+label.toLowerCase()+'.':label+' requiere un valor '+(zero?'desde cero':'mayor que cero')+(cap?' y hasta '+cap:'')+(unit==='$'?', con hasta dos decimales.':'.'));
        return q(0);
      }
      return n;
    }
    const pct=(id,label,initial='100')=>number(id,label,{unit:'%',cap:100,initial});
    const uq=(id,label,opts)=>number(id,label,{unit:'UMA',...opts});
    const day=(id,label,initial)=>{
      const s=field(id,label,'date',{initial});
      if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)fail(id,'Revisá '+label.toLowerCase()+'.');
      return s;
    };
    const mode=seg('mode','Operación',modes);
    const isDeal=mode==='agreement';
    let deal=null, request=null;
    if(mode!=='pay') kind=pick('kind','Asunto',isDeal?{food:'Alimentos',general:'General'}:kinds);
    const isPay=mode==='pay', isCheck=mode==='check', isExtra=kind==='extra';
    title=isPay?'Valor al pago':kinds[kind];
    link('Ley 27.423','N1');
    group='rate';
    date=day('date',isPay?'Fecha de pago':isCheck?'Fecha del auto':'Fecha de cálculo',asOf);
    const rawRate=field('manualRate','Valor de la UMA','number',{unit:'$',hint:'Ingresá el valor'});
    const unitValue=parseRate(rawRate);
    if(!unitValue)fail('manualRate',rawRate.trim()?'Ingresá un valor de UMA mayor que cero, con hasta dos decimales.':'Ingresá el valor de la UMA.');
    // Construir los campos del formulario sin dividir por cero. Ningún importe sale de este módulo sin una UMA válida.
    rate=unitValue||q(1);
    if(date<'2017-12-30'){
      if(isPay)fail('date','Verificá la fecha de pago y el régimen temporal.');
      else review('Revisar el régimen arancelario anterior según la fecha de las tareas.');
    }
    group='main';
    function result(){
      if(reason){low=null;high=null;comparison='';}
      if(!unitValue)return {rows,errors,links:[...links],data:[],steps:[],warnings:[],base:null,low:null,high:null,
        mode,deal,request:null,rate:null,date,kind,reason:'',title,subtitle,comparison:'',instance,grade:null,criterion:false,manual:false};
      return {rows,steps,warnings,errors,links:[...links],data,base,low,high,mode,deal,request,rate,date,kind,reason,title,subtitle,comparison,instance,grade,criterion,manual};
    }
    if(isPay){
      const total=uq('regulated','Regulación firme');
      const already=uq('paid','Ya pagado',{optional:true,zero:true,hint:'0'});
      const remaining=total.sub(already);
      if(remaining.cmp(0)<0)fail('paid','Lo pagado supera la regulación. Revisá la imputación.');
      low=remaining;
      add('UMA pendientes · art. 51',exact(total)+' − '+exact(already)+' = '+exact(remaining));
      add('Capital al pago',exact(remaining)+' × '+short(rate)+' = '+money(remaining.mul(rate)));
      const extras=pick('plus','Otros conceptos',{none:'Solo capital',detail:'Agregar por separado'});
      if(extras==='detail'){
        const interest=number('late','Intereses aprobados',{optional:true,zero:true});
        const costs=number('costs','Gastos',{optional:true,zero:true});
        add('Intereses y gastos',money(interest)+' + '+money(costs));
        comparison='Total con intereses y gastos · '+money(remaining.mul(rate).add(interest).add(costs));
      }
      warn('Art. 51. Imputá pagos previos en UMA a su fecha. La tasa de mora depende del criterio judicial (art. 54).');
      return result();
    }
    group='scope';
    scope=pick('scope','Competencia',{national:'Justicia nacional',federal:'Justicia federal',local:'Provincial o local de CABA'});
    if(scope==='local')review('La Ley 27.423 rige para la justicia nacional y federal. Revisá el régimen de esta jurisdicción (art. 1).');
    const valid=pick('regime','Régimen de la labor',{normal:'Ley 27.423',mixed:'Etapas de otro régimen',salary:'Asignación fija o dependencia'});
    if(valid==='mixed'){review('Separá las etapas iniciadas bajo otra ley. Revisá el criterio de “Las Marías” y el veto del art. 64.');link('Las Marías','J10')}
    if(valid==='salary')review('Art. 2. Verificá si la tarea es ajena a la relación o si las costas recaen en la contraparte o en terceros.');
    const tribunal=text('courtName','Fuero y tribunal','Opcional');
    const task=text('task','Tarea o etapa','Opcional');
    if(tribunal)data.push(['Tribunal',tribunal]);
    if(task)data.push(['Actuación',task]);
    group='practice';
    if(isDeal){
      group='main';
      const channels={mediation:'Mediación',outside:'Extrajudicial'};
      if(kind==='general')channels.court='Judicial';
      const channel=seg('channel','Vía del acuerdo',channels);
      const court=channel==='court';
      const route=court?'Transacción judicial':channel==='mediation'?'Acuerdo en mediación':'Acuerdo extrajudicial';
      const states={unspecified:'Sin indicar',pending:'Por solicitar',filed:'En trámite',approved:'Homologado',none:'Sin homologación'};
      const approval=pick('approval','Homologación',states);
      let percent=50;
      if(court){
        const phases={unset:'Elegí el momento',before:'Antes de la apertura',after:'Desde la apertura'};
        const timing=pick('timing','Apertura a prueba',phases);
        if(timing==='unset')fail('timing','Indicá si la transacción fue anterior o posterior al decreto de apertura a prueba.');
        if(timing==='after')percent=100;
        if(timing!=='unset')data.push(['Transacción',phases[timing]+' a prueba']);
      }
      if(approval!=='unspecified')data.push(['Homologación',states[approval]]);
      if(channel==='mediation')link('Mediación · art. 26','N9');
      deal={channel,route,approval,court,percent,change:false,info:'',notice:''};
    }
    group='practice';
    if(!isDeal&&!isExtra&&kind!=='court'&&kind!=='other')instance=seg('instance','Instancia',{first:'Primera',appeal:'Alzada',later:'Ulterior'});
    let appeal=false,reversal=false,known=false;
    if(instance!=='first'){
      appeal=true;
      const decision=pick('decision','Resultado',{confirmed:'Confirmación',partial:'Modificación o revocación parcial',full:'Revocación total favorable al apelante',other:'Otro resultado'});
      reversal=decision==='full';
      known=seg('starting','Honorario de primera',{known:'Ya regulado',project:'Estimar'})==='known';
      data.push(['Recurso',decision==='full'?'Revocación total favorable al apelante':rows.at(-2).list[decision]]);
      if(known) {
        const u=seg('firstUnit','Unidad de primera',{uma:'UMA',ars:'Pesos'});
        if(u==='uma')low=uq('firstFee','Primera instancia');
        else{
          const amount=number('firstARS','Honorario de primera');
          const originalRate=number('firstRate','UMA del auto de primera');
          low=amount.div(originalRate.n?originalRate:1);
          add('Regulación de origen',money(amount)+' ÷ '+short(originalRate)+' = '+exact(low));
        }
        high=low; applyRole=false;
        add('Primera instancia · art. 30',exact(low)+' · incluye la representación regulada');
      } else warn('Proyección de alzada sobre la estimación de primera instancia para la misma labor.');
      if(!['confirmed','other'].includes(decision))warn('Utilizá la primera instancia adecuada al nuevo resultado de la sentencia.');
      if(decision==='other')review('Identificá el alcance y el resultado del recurso antes de aplicar el art. 30.');
    }
    group='main';

    const selectTask=(key,label,list,initial)=>{
      const choice=pick(key,label,list,initial);subtitle=list[choice];return choice;
    };
    function minimum(v,article='19'){
      low=q(v); high=null; allowStage=false;
      add('Mínimo · art. '+article,exact(low)+' · sin máximo expreso');
    }
    function amount(key,label){
      const v=number(key,label);
      return v;
    }
    // Patrimonio expresado en pesos antes de ingresar a la escala.
    function asset(id,estate=false){
      const options={value:'Importe acreditado',house:'Inmueble sin tasación',appraisal:'Inmueble tasado',company:'Establecimiento',shares:'Acciones o títulos',credit:'Crédito',use:'Uso o habitación',movable:'Mueble o derecho'};
      if(id==='main'&&input.assetType==='property')for(const key of ['company','shares','credit','use','movable'])delete options[key];
      const type=pick(id+'type','Valuación',options);
      const label={house:'Valuación fiscal',appraisal:'Tasación',company:'Activo',shares:'Cotización o tasación',credit:'Crédito documentado',use:'Valor del bien',movable:'Valor en autos'}[type]||'Valor en pesos';
      let v=amount(id+'value',label);
      const original=v;
      if(type==='house'){
        v=v.mul('1.5');
        add('Inmueble · art. 23',short(original)+' × 1,50 = '+money(v));
        if(estate){
          const more=number(id+'more','Mayor valor en autos',{optional:true,zero:true,hint:'Venta o estimación'});
          if(more.cmp(v)>0){v=more;add('Mayor valor · art. 35',short(more))}
          warn('Verificá si hay tasación, estimación o venta superior y documentá la valuación elegida.');
        } else warn('Contrastar la valuación con la estimación y la tasación judicial cuando se discuta el valor real.');
      }
      if(type==='company'||type==='credit'){
        const debt=number(id+'debt',type==='credit'?'Amortizaciones':'Pasivo acreditado',{optional:true,zero:true});
        v=v.sub(debt);
        if(v.cmp(0)<=0)fail(id+'debt','El saldo del bien debe ser positivo.');
        if(type==='company')v=v.mul('1.10');
        add('Valuación · art. 23','('+short(original)+' − '+short(debt)+')'+(type==='company'?' × 1,10':'')+' = '+money(v));
      }
      if(type==='use'){
        const years=number(id+'years','Duración',{unit:'años'});
        v=v.pct(years.cmp(10)>0?100:years.mul(10));
        add('Uso · art. 23',short(original)+' × 10 % × '+fmt(years,3,true)+' años, tope 100 % = '+money(v));
      }
      if(type==='shares')warn('Art. 23. Priorizar cotización en la Bolsa de Comercio de Buenos Aires y, en su defecto, banco oficial o tasación.');
      return v;
    }
    function ordinary(){
      const basis=seg('breakdown','Integración',{total:'Monto total',detail:'Por rubros'});
      const origins={judgment:'Liquidación de sentencia',claim:'Demanda o reconvención',dismiss:'Rechazo íntegro',settled:'Transacción',periodic:'Tracto sucesivo',undefined:'Rechazo de monto indeterminado'};
      origin=pick('origin','Origen',origins);
      data.push(['Cuantía',origins[origin]]);
      let sum;
      if(basis==='total'){
        sum=amount('amount','Base en pesos');
        if(origin!=='settled'){
          const inc=pick('included','Intereses',{included:'Ya incluidos',none:'No corresponden',plus:'Sumarlos aparte'});
          if(inc==='plus'){
            const interest=amount('additional','Intereses computables');
            add('Integración · art. 24',short(sum)+' + '+short(interest));
            sum=sum.add(interest);
          }
        }
      }else{
        const capital=amount('capital','Capital');
        const interest=number('interest','Intereses',{zero:true,optional:true});
        const other=number('otherAmount','Frutos y accesorios',{zero:true,optional:true});
        sum=capital.add(interest).add(other);
        add('Rubros · arts. 24 y 52',[capital,interest,other].map(v=>short(v)).join(' + ')+' = '+money(sum));
        const note=text('breakInfo','Período y criterio','Tasa, corte, conceptos');
        if(note)data.push(['Rubros',note]);
      }
      if(origin==='dismiss'){
        add('Rechazo total · art. 22',short(sum)+' × 70 % = '+money(sum.pct(70)));
        sum=sum.pct(70);
      }else if(origin==='undefined')warn('Rechazo de monto indeterminado. Tomar la pericia contable si existe y verificar el art. 22.');
      if(origin==='claim')warn('Base provisional. Al dictarse sentencia, revisar la liquidación con sus accesorios.');
      if(origin==='periodic')warn('Incluir lo reclamado y sus accesorios hasta el pago efectivo (art. 23 inc. c).');
      if(origin==='settled')warn('Tomá el valor de la transacción. Para entregas en especie, justificá el valor de mercado (art. 27).');
      return sum;
    }
    function incident(){
      link('Decreto 1077/17','N2');link('Sala J','J5');link('Lavia','J6');
      const work=pick('incidentStep','Trabajo incidental',{all:'Planteo y desarrollo',filing:'Solo planteo',later:'Solo desarrollo'});
      data.push(['Incidente',rows.at(-1).list[work]]);
      const rule=pick('incidentRule','Criterio',{none:'Solo la base',manual:'Simular con antecedente'});
      const note='El art. 47 fue observado por el Decreto 1077/2017, art. 5. La ley no fija una escala vigente para este incidente.';
      if(rule==='none'){ review(note);return; }
      warn(note);criterion=true;manual=true;
      const why=text('precedent','Fundamento','Sala, fallo y criterio',true);
      data.push(['Criterio indicado',why]);
      low=uq('incidentLow','Extremo inferior');
      high=uq('incidentHigh','Extremo superior');
      if(low.cmp(high)>0)fail('incidentHigh','El extremo superior debe alcanzar al inferior.');
      add('Simulación profesional',exact(low)+' a '+exact(high));
      applyRole=false;
      warn('Rango aportado por el profesional para la labor y el carácter indicados. No es un arancel legal.');
    }
    if(!known)switch(kind){
      case 'general': case 'labor': {
        if(isDeal){
          base=amount('amount','Monto del acuerdo');
          data.push(['Monto del acuerdo',money(base)]);
          if(deal.court)floor=10;
          break;
        }
        if(kind==='labor'){
          const type=selectTask('laborKind','Proceso',{regular:'Contradictorio',administrative:'Ejecución administrativa',housing:'Vivienda laboral',risk:'Trámite ante comisión médica'});
          if(type==='risk'){review('Verificar exclusión del art. 2 del DNU 157/2018 y régimen de la Ley 27.348.');link('DNU 157','N7');break}
          if(type==='housing'){
            const monthly=amount('salary','Remuneración mensual');
            base=monthly.pct(50).mul(24);add('Vivienda · art. 43',short(monthly)+' × 50 % × 24 = '+money(base));allowStage=true;break;
          }
          if(type==='administrative'){
            base=amount('execBase','Monto de la ejecución');
            const via=pick('laborVia','Vía verificada',{none:'Pendiente',title:'Ejecutivo · art. 34',sentence:'Sentencia · art. 41'});
            if(via==='none')review('Verificá el título y la vía de ejecución administrativa antes de aplicar el art. 43.');
            else enforcement(via==='sentence');
            break;
          }
        }
        base=ordinary();allowStage=true;floor=10;break;
      }
      case 'food': {
        const action=isDeal?pick('action','Objeto',{initial:'Fijación inicial',change:'Modificación'}):
          seg('action','Alimentos',{initial:'Fijación',change:'Modificación',collect:'Ejecución'});
        if(action==='initial'){
          subtitle='Fijación inicial';
          const type=pick('quotaType','Cuota',{fixed:'Monto fijo',percent:'Porcentaje de ingresos'});
          let monthly;
          if(type==='fixed')monthly=amount('quota','Cuota mensual');
          else {
            const pay=amount('income','Ingreso computable');
            const deductions=number('deduct','Deducciones admitidas',{zero:true,optional:true});
            if(deductions.cmp(pay)>=0&&pay.n)fail('deduct','Las deducciones deben ser menores que el ingreso.');
            const percentage=pct('percent','Porcentaje','');
            const min=number('quotaMin','Piso mensual',{zero:true,optional:true});
            monthly=pay.sub(deductions).pct(percentage);
            add('Cuota porcentual','('+short(pay)+' − '+short(deductions)+') × '+fmt(percentage,4,true)+' % = '+money(monthly));
            if(monthly.cmp(min)<0){monthly=min;add('Piso mensual',short(min))}
            data.push(['Respaldo',text('evidence','Período y respaldo','Recibo, resolución o hipótesis',true)]);
            warn('Usar ingresos acreditados y excluir incrementos inciertos. Verificar el sustento de la cuota.');link('Sala I · cuota','J4');
          }
          if(pick('components','Alcance',{global:'Cuota global',parts:'Por beneficiario o con extras'})==='parts'){
            const count=number('people','Cantidad de cuotas iguales',{initial:'1',unit:'',cap:100});
            if(count.d!==1n)fail('people','Usá una cantidad entera de cuotas.');
            const plus=number('inKind','Extras mensuales totales',{optional:true,zero:true});
            add('Beneficiarios y extras',short(monthly)+' × '+fmt(count,0)+' + '+short(plus));
            monthly=monthly.mul(count).add(plus);
            data.push(['Conceptos',text('extraInfo','Detalle y respaldo','Beneficiarios y prestaciones',true)]);
          }
          data.push(['Cuota mensual',money(monthly)+(type==='percent'?' · calculada sobre ingresos':' · monto fijo')]);
          base=monthly.mul(24);
          add(isDeal?'Base de referencia · art. 39':'Base de 24 meses · art. 39',money(monthly)+' × 24 = '+money(base));
          allowStage=!isDeal;
        }else if(action==='change'){
          const change=selectTask('change','Modificación',{up:'Aumento',down:'Disminución',stop:'Cese',share:'Coparticipación'});
          const old=number('oldQuota','Cuota anterior',{zero:change==='share'});
          const next=change==='stop'?q(0):number('newQuota','Nueva cuota',{zero:change==='share'});
          const delta=next.sub(old);
          if(!delta.n||(change==='up'&&delta.cmp(0)<0)||(change==='down'&&delta.cmp(0)>0))fail('newQuota','Las cuotas deben reflejar la modificación elegida.');
          if(change==='share')data.push(['Parte afectada',text('affected','Porción afectada','Indicar a quién corresponde',true)]);
          add('Variación mensual',short(next)+' − '+short(old)+' = '+money(delta));
          base=delta.abs().mul(24);add('Diferencia · art. 39',short(delta.abs())+' × 24 = '+money(base));
          if(isDeal){
            // No se usa la escala inicial para un incidente ni se reactiva el art. 47 observado.
            deal.change=true;
            deal.info='La variación se proyecta a 24 meses (art. 39). El art. 47 fue observado por el Decreto 1077/2017. No se determina un rango automático.';
            link('Decreto 1077/17','N2');
            applyRole=false;
            const role=pick('role','Carácter',roles);
            data.unshift(['Intervención',roles[role]]);
          }else incident();
        }else{
          subtitle='Ejecución de alimentos';
          const due=amount('arrears','Cuotas vencidas'),paid=number('paidARS','Pagos imputados',{zero:true,optional:true});
          const interest=number('arrearsInterest','Intereses',{zero:true,optional:true});
          base=due.sub(paid).add(interest);
          add('Saldo ejecutado',short(due)+' − '+short(paid)+' + '+short(interest)+' = '+money(base));
          link('CPCCN','N5');
          if(pick('titleConfirmed','Vía verificada',{no:'Pendiente',yes:'Ejecución del art. 41'})==='no')review('Verificá título y vía procesal (arts. 648 y 650 CPCCN). La deuda vencida no se multiplica por 24.');
          else enforcement(true);
        }
        break;
      }
      case 'estate': {
        const service=selectTask('estateService','Intervención',{single:'Un abogado para todos',multiple:'Varios abogados o parte de los interesados',partition:'Partición letrada',expert:'Perito partidor'});
        link('Sucesión · Sala H','J7');
        const partition=['partition','expert'].includes(service);
        const name=text('estateLabel','Causante','Referencia opcional');
        if(name)data.push(['Sucesión',name]);
        warn('Realizá un cálculo por causante. Incluí los gananciales y bienes de otras jurisdicciones del país sin duplicarlos.');
        const method=seg('assets','Patrimonio',{total:'Valor total',list:'Inventario'});
        if(method==='total')base=amount('estateValue',partition?'Haber a dividir':'Acervo computable');
        else {
          base=q(0);
          const count=Math.max(1,Math.min(50,Math.trunc(Number(input.assetsCount)||1)));
          for(let i=0;i<count;i++){
            const id='asset'+i;
            field(id,'Bien '+(i+1),'item',{index:i,count});
            const category=pick(id+'cat','Carácter',{own:'Propio',joint:'Ganancial'});
            const v=asset(id,true);
            const portion=pct(id+'part','Porción computable');
            const value=v.pct(portion);
            const jurisdiction=text(id+'where','Jurisdicción y fuente','Lugar, fecha y respaldo');
            add('Bien '+(i+1)+(category==='joint'?' ganancial':' propio'),short(v)+' × '+fmt(portion,4,true)+' % = '+money(value)+(jurisdiction?' · '+jurisdiction:''));
            base=base.add(value);
          }
          field('addAsset','Agregar bien','add',{count});
        }
        add('Patrimonio · art. 35',money(base));
        if(partition){
          applyRole=false;low=base.pct(2).div(rate);high=base.pct(3).div(rate);
          add('Partición · art. 35','2 % a 3 % de '+short(base));
          warn('Rubro independiente. La escala de los abogados partidores corresponde al conjunto.');
        } else if(service==='multiple'){
          const taskType=pick('taskType','Trabajo',{common:'Común a cargo de la masa',private:'Particular del interesado'});
          data.push(['Clasificación',rows.at(-1).list[taskType]]);
          data.push(['Beneficiario y etapa',text('estateTask','Tarea y beneficiario','Indicar etapa e interesado',true)]);
          review('Art. 35. Clasificar la labor común y particular y definir la base atribuible. La mitad de la escala no se aplica automáticamente.');
        }else{allowStage=true;scaleFactor=q('0.5');}
        break;
      }
      case 'incident':
        base=number('incidentBase','Base de referencia',{optional:true,zero:true});
        if(!base.n)base=null;
        incident();break;
      case 'family': case 'criminal': {
        const list=kind==='family'?family:criminal;
        const code=selectTask(kind+'Type','Actuación',options(list));
        if(list[code][1])minimum(list[code][1]);
        else if(code==='division'){base=amount('awarded','Patrimonio adjudicado al cliente');allowStage=true;add('Art. 45 · parte adjudicada',short(base))}
        else if(code==='review')review('Identificá el objeto y la vía. No toda presentación familiar tiene un mínimo de 25 UMA.');
        else{base=ordinary();floor=10;allowStage=code==='damages';}
        if(kind==='criminal')warn('Arts. 29 y 33. Distinguir instrucción y etapa hasta sentencia. Evitar superponer actos ya incluidos.');
        break;
      }
      case 'writ': case 'collective': {
        const w=kind==='writ'?selectTask('writType','Acción',{amparo:'Amparo',invalid:'Inconstitucionalidad',data:'Hábeas data',corpus:'Hábeas corpus'}):'collective';
        if(seg('valued','Contenido',{no:'Sin cuantía',yes:'Con monto'})==='yes'){
          base=ordinary();allowStage=true;
          if(w==='collective')scaleFactor=q('0.75');
        }else if(w==='collective')minimum(25);
        else if(w==='data'||w==='corpus'){
          const conflict='Concurren 25 UMA del art. 19 y 20 UMA del art. 48. Justificá el encuadre sin sumarlos.';
          const choice=pick('writRule','Criterio',{review:'Pendiente',a19:'Art. 19 · 25 UMA',a48:'Art. 48 · 20 UMA'});
          if(choice!=='review'){
            warn(conflict);
            minimum(choice==='a19'?25:20,choice.slice(1));data.push(['Encuadre',text('writNote','Fundamento','Criterio aplicable',true)]);criterion=true;
          }else review(conflict);
        }else{minimum(20,'48');link('Martinuzzi','J8')}
        break;
      }

      case 'execution':{
        const type=selectTask('execType','Procedimiento',{executive:'Ejecutivo o ejecución especial',sentence:'Ejecución de sentencia'});
        base=amount('execBase','Monto ejecutado');
        enforcement(type==='sentence');break;
      }
      case 'injunction':
        base=amount('secured','Monto a asegurar');
        scaleFactor=pick('opposed','Controversia u oposición',yesNo)==='yes'?q('0.5'):q('0.25');break;
      case 'eviction':{
        const type=selectTask('lease','Destino',{home:'Vivienda',business:'Otro destino',informal:'Intrusión o tenencia precaria'});
        base=amount('rent',type==='informal'?'Valor locativo actualizado':'Alquileres de todo el contrato');
        if(type==='home'){add('Vivienda · art. 40',short(base)+' × 80 %');base=base.pct(80)}
        if(pick('vacate','Homologación y ejecución',yesNo)==='yes')scaleFactor=q('0.5');
        else allowStage=true;
        break;
      }
      case 'property': {
        const type=selectTask('assetType','Acción',{property:'Escrituración o compraventa',divide:'División de bienes comunes',possess:'Posesoria o interdicto',value:'Otro bien o derecho'});
        base=asset('main');
        if(type==='property'){
          const price=number('agreement','Importe del boleto',{optional:true,zero:true});
          if(price.cmp(base)>0){base=price;add('Mayor valor · art. 46',money(base))}
        }else if(type!=='value'){
          if(pick('exclusive','Beneficio exclusivo',yesNo)==='yes'){
            const portion=pct('assetShare','Cuota defendida');
            base=base.pct(portion);scaleFactor=q('0.8');
            add('Cuota defendida · art. 38',fmt(portion,3,true)+' % = '+money(base));
          }
        }
        allowStage=true;break;
      }
      case 'admin': {
        const type=selectTask('adminKind','Actuación',{court:'Contencioso administrativo',agency:'Regulación por actividad administrativa especial',simple:'Trámite ante autoridad',igj:'Trámite ante IGJ'});
        if(type==='simple'||type==='igj')minimum(type==='simple'?2:3);
        else if(seg('adminValued','Cuantía',{none:'Sin monto',yes:'Con monto'})==='none')minimum(type==='court'?7:5,'44');
        else {base=ordinary();if(type==='agency')scaleFactor=q('0.5');else allowStage=true}
        break;
      }
      case 'court':{
        const act=selectTask('courtAction','Actuación',{filing:'Interposición del recurso',denial:'Queja por denegación',granted:'Concedido y tramitado'});
        if(act==='granted'){base=amount('grantedBase','Base computable');warn('Art. 31. Confirmá el contenido económico. No acumular el mínimo de interposición.')}
        else minimum(act==='filing'?20:15,'31');
        break;
      }
      case 'letters':{
        const type=selectTask('letterKind','Ley 22.172',{notify:'Notificación o acto similar',record:'Acto registral',proof:'Producción o control de prueba'});
        if(type==='notify')minimum(3,'50');
        else {
          low=q(type==='proof'?7:10); high=q(type==='proof'?30:20);
          add('Escala · art. 50',exact(low)+' a '+exact(high));
        }
        break;
      }
      case 'extra':{
        const code=selectTask('extraKind','Tarea',options(extra));
        applyRole=false;
        if(extra[code][1]){
          minimum(extra[code][1],'19 inc. b');
          if(code==='expenses')warn('Gasto administrativo, separado de los honorarios.');
        }else if(code==='contract'){
          review('Los cuatro renglones de redacción contractual del art. 19 fueron observados. Revisá convenio y tarea.');
          link('Decreto 1077/17','N2');
        }else{
          const judge=code==='fix';
          const judicial=uq('judicialMin','Mínimo judicial de referencia');
          low=judicial.pct(50);
          add('Piso · art. '+(judge?'55':'19 inc. b'),exact(judicial)+' × 50 % = '+exact(low));
          if(!judge&&low.cmp(1)<0){low=q(1);add('Piso específico','1 UMA')}
          warn('Verificá el encuadre y la prueba de la labor. Separar el asesoramiento extrajudicial convenido (art. 6 inc. i).');
        }
        break;
      }
      case 'other':{
        const type=selectTask('other','Actividad',{summary:'Información sumaria',monitor:'Veeduría sin monto',management:'Administración o intervención judicial',
          liquidate:'Liquidación judicial',arbitrator:'Árbitro o amigable componedor',help:'Auxiliar de Justicia',expert:'Pericia',pension:'Previsional',insolvency:'Concurso o quiebra',referee:'Patrocinio en arbitraje',special:'Otra actividad'});
        if(type==='summary'||type==='monitor')minimum(type==='summary'?2:10);
        else if(['management','liquidate','arbitrator','help'].includes(type)){
          applyRole=false;
          const [label,min,max,art]={management:['Utilidades realizadas',10,20,32],liquidate:['Bienes liquidados',null,10,32],arbitrator:['Monto del litigio',null,15,32],help:['Monto del proceso',5,10,21]}[type];
          base=amount('auxAmount',label);
          low=min?base.pct(min).div(rate):null;high=base.pct(max).div(rate);
          add('Art. '+art,(min?min+' % a ':'Hasta ')+max+' % de '+money(base));
          if(type==='help'){floor=4;warn('Excluir peritos y reglas especiales. En tarea compleja o extensa puede existir apartamiento por auto fundado.')}
        }else if(type==='expert'){
          applyRole=false;
          const act=pick('expertWork','Labor',{completed:'Pericia presentada',agreement:'Aceptación sin dictamen y acuerdo',pending:'Otra situación'});
          if(act==='completed')minimum(2,'61 bis');
          else if(act==='agreement'){
            low=q('0.25');high=low;add('Art. 61 bis','0,25 UMA · por transacción, avenimiento o conciliación');
          }else review(noRule.expert);
          warn('Revisá la fecha de la tarea, el tipo de proceso y los arts. 60, 61 y 61 bis reformados por Ley 27.802.');
        }else {
          review(noRule[type]);if(type==='pension'){link('DNU 157','N7');link('Morales','J11')}
          if(type==='insolvency')link('Ley 24.522','N8');
        }
        break;
      }
    }
    function enforcement(sentence){
      const phase=pick('phase','Tramo procesal',sentence?{initial:'Ejecución propiamente dicha',after:'Actos posteriores'}:{initial:'Hasta la sentencia',after:'Después de la sentencia'});
      if(phase==='after'){
        if(sentence)scaleFactor=q('0.4');
        else review('Art. 34. Para tareas posteriores a sentencia, precisá la etapa y la vía aplicable.');
        return;
      }
      const opposed=pick('exceptions','Excepciones',yesNo)==='yes';
      if(!sentence)floor=6;
      scaleFactor=sentence?q('0.5'):q(1);
      if(!opposed)scaleFactor=scaleFactor.pct(90);
      data.push(['Excepciones',opposed?'Con excepciones':'Sin excepciones']);
      if(!sentence&&opposed){
        if(pick('execWork','Trabajo hasta sentencia',{all:'Ambas etapas',one:'Una de las dos'})==='one'){
          review('Identificá las tareas realizadas y el prorrateo aplicable según arts. 29 inc. f y 34.');
        }
      }
    }

    if(base&&base.cmp(0)<=0&&!errors.length)fail('base','La base regulatoria debe ser positiva.');
    group='practice';
    if(base&&!low&&!high&&!reason&&!deal?.change){
      if(['general','labor'].includes(kind)){
        const party=pick('interestType','Interés defendido',{all:'Total de la parte',share:'Litisconsorte o cuota parte'});
        if(party==='share'){
          const interest=pct('partyPct','Interés de la parte');
          base=base.pct(interest);
          add('Litisconsorcio · art. 21',fmt(interest,4,true)+' % de la base = '+money(base));
        }
      }
      const units=base.cmp(0)>0?base.div(rate):q(0);
      add(isDeal?'Conversión a UMA':'Conversión · arts. 19 y 51',money(base)+' ÷ '+short(rate)+' = '+exact(units));
      const g=scale(units);grade=g.grade;
      low=g.low;high=g.high;
      if(g.prev){
        add('Máximo anterior · art. 21',g.prev+' × '+g.last+' % = '+exact(g.anchor));
        add('Excedente · grado '+grade,fmt(units,6,true)+' − '+g.prev+' = '+exact(g.excess));
        link('Bobeda','J2');link('Chammah','J1');
        criterion=true;
      }
      const expression=(pct,v)=>(g.prev?fmt(g.anchor)+' + ':'')+fmt(g.excess,6,true)+' × '+pct+' % = '+exact(v);
      add('Extremo inferior · art. 21',expression(g.lower,low));
      add('Extremo superior · art. 21',expression(g.upper,high));
      if(unitValue&&(g.gap||g.drop)){
        group='main';
        warn((g.gap?'Base fraccionaria entre grados. ':'')+(g.drop?'El extremo alto queda por debajo del cierre del tramo previo. ':'')+'Confirmá el cálculo sobre el excedente real antes de emitir.');
        if(pick('gradeOK','Revisión de escala',{no:'Pendiente',yes:'Confirmo el criterio indicado'})!=='yes') fail('gradeOK','Confirmá el criterio del art. 21.');
        group='practice';
      }
      if(isDeal){
        // La homologación, por sí sola, no vuelve a reducir la escala.
        if(deal.court){
          multiply('Transacción · art. 25',q(deal.percent).div(100));
          deal.info='Se aplica el '+deal.percent+' % de la escala del art. 21 según el momento de la transacción (art. 25).';
        }else{
          multiply('Acuerdo · art. 19 inc. b',q('0.5'));
          const attendance=deal.channel==='mediation';
          const min=q(attendance?2:1);
          if(low.cmp(min)<0){
            low=min;
            if(high.cmp(min)<0)high=null;
            add(attendance?'Asistencia · art. 19 inc. b':'Piso · art. 19 inc. b',exact(min)+' · sin acumulación');
          }
          deal.info='Se toma el 50 % de la escala como referencia de negociación (art. 19 inc. b). '+(high?'El extremo superior no es un tope legal.':'No hay un tope legal expreso.');
        }
      }
      if(scaleFactor.cmp(1)){
        const article={labor:input.laborVia==='sentence'?41:34,food:41,estate:35,execution:input.execType==='sentence'?41:34,injunction:37,property:38,eviction:40,admin:44,collective:49}[kind];
        multiply('Escala · art. '+article,scaleFactor);
      }
    }
    function multiply(label,mult,detail){
      if(low)low=low.mul(mult);
      if(high)high=high.mul(mult);
      add(label,(detail||'× '+fmt(mult.mul(100),4,true)+' %')+' = '+[low,high].filter(Boolean).map(exact).join(' a '));
    }
    if(!known&&!reason&&allowStage&&low){
      const estate=kind==='estate';
      const outcome=estate?'complete':pick('outcome','Finalización',
        origin==='settled'?{settled:'Transacción posterior a la apertura',early:'Transacción antes de prueba'}:
        {complete:'Trámite ordinario',early:'Allanamiento, desistimiento o transacción antes de prueba',late:'Estos actos después de apertura',law:'Puro derecho'});
      if(outcome==='early')multiply('Terminación · art. 25',q('0.5'));
      else {
        const stage=pick('stage','Etapas cumplidas',{all:'3 de 3',two:'2 de 3',one:'1 de 3',custom:'Seleccionar tareas'});
        let count={all:3,two:2,one:1}[stage];
        if(stage==='custom'){
          const labels=estate?['Escrito inicial','Hasta la declaratoria','Diligencias finales']:['Demanda o contestación','Prueba','Trámites finales'];
          const done=labels.filter((label,i)=>pick('stage'+i,label,yesNo)==='yes');
          count=done.length;if(!count)fail('stage','Elegí al menos una etapa.');
          data.push(['Etapas',done.join(', ')]);
        }
        if(outcome==='law'){
          link('Puro derecho','J3');warn('Puro derecho. El número de etapas depende de las actuaciones acreditadas.');
          data.push(['Justificación',text('stageNote','Etapas acreditadas','Detalle de tareas',true)]);
        }
        if(count!==3&&count)multiply('Etapas · art. 29',q(count).div(3),count+' de 3');
        else data.push(['Etapas','Primera instancia completa · 3 de 3']);
      }
    }
    if(floor&&low&&!known){
      const minimumRule=pick('floorRule','Mínimo residual',{apply:'Art. 58 · '+floor+' UMA',except:'Otra previsión específica'});
      if(minimumRule==='except'){
        data.push(['Excepción al art. 58',text('floorNote','Norma especial','Indicar encuadre',true)]);
        const other=uq('otherFloor','Piso aplicable',{zero:true}); floor=other;
      }
      if(low.cmp(floor)<0){
        const range=high&&high.cmp(floor)<0;
        low=q(floor);if(range)high=null;
        add('Control del mínimo',exact(low)+(range?' · supera la escala bruta':''));
        if(range)warn('El mínimo supera ambos extremos. Revisá categoría y labor antes de invocar un tope.');
      }
    }
    if(!known&&applyRole&&!reason&&(low||high)){
      const role=pick('role','Carácter',roles);
      data.unshift(['Intervención',roles[role]]);
      if(role!=='lawyer')multiply('Carácter · art. 20',role==='both'?q('1.4'):q('0.4'));
      const split=pick('team','Participación',{all:'Labor completa',split:'Trabajo compartido',own:'Causa propia'});
      if(split==='split'){
        const own=pct('share','Participación efectiva','');
        data.push(['Trabajo',text('workNote','Distribución','Tareas y proporción',true)]);
        multiply('Reparto · art. 14',own.div(100));
      }
      if(split==='own'&&pick('ownCosts','Costas al contrario',yesNo)==='no')review('Causa propia. Verificá condena en costas del contrario conforme al art. 13.');
      if(allowStage&&pick('post','Labor complementaria',{none:'Sin adicional',after:'Solo tarea posterior'})==='after'){
        low=null; if(high)multiply('Tope · art. 29 inc. c',q(1).div(3),'1/3 del máximo');
        else review('La labor posterior requiere la regulación principal para calcular su tope.');
      }
    }
    if(!isDeal&&!known&&!reason&&base&&low&&!isExtra&&kind!=='estate'&&kind!=='incident'&&!manual&&kind!=='other'){
      group='scope';
      if(pick('management','Gestión útil (art. 42)',yesNo)==='yes'){
        const extra=amount('available','Fondos disponibles a terceros').pct(4).div(rate);
        low=low.add(extra);if(high)high=high.add(extra);add('Gestión útil · art. 42','Adicional del 4 % = '+exact(extra));
      }
    }
    if(appeal&&!reason){
      if(base&&!known)data.push(['Alzada','Proyección sobre el honorario estimado en primera instancia']);
      if(low)low=low.pct(30);
      if(high)high=high.pct(reversal?40:35);
      add('Alzada · art. 30','30 % a '+(reversal?40:35)+' % sobre primera instancia');
      if(!high)warn('La primera instancia carece de un máximo estimado. Ingresá la regulación para calcular los dos extremos.');
    }
    if(isCheck&&!reason){
      group='check';
      const auto=uq('auto','UMA reguladas',{zero:true});
      const inArs=number('autoARS','Pesos consignados',{zero:true,optional:true});
      data.push(['Auto regulatorio',exact(auto)+(inArs.n?' · '+money(inArs):'')]);
      const delta=auto.mul(rate).sub(inArs);
      if(inArs.n&&delta.abs().cmp('0.01')>0)warn('Diferencia entre pesos y UMA del auto · '+money(delta.abs())+'. Verificá la fecha y el redondeo.');
      if(!inArs.n)warn('Art. 51. Verificá que la resolución exprese pesos y UMA a su fecha.');
      if(low&&auto.cmp(low)<0)comparison=exact(low.sub(auto))+' por debajo del mínimo estimado';
      else if(high&&auto.cmp(high)>0)comparison=exact(auto.sub(high))+' por encima del máximo estimado';
      else comparison=high&&low?'Dentro del intervalo estimado':low?'Alcanza el mínimo estimado':'Respeta el tope estimado';
      add('Comparación',comparison);
      const why=text('reasons','Fundamentos del auto','Opcional');
      if(why)data.push(['Fundamentos',why]);
      warn('Arts. 15, 16, 51 y 56. Revisá fundamentos, tareas, notificación y plazo recursivo. Una diferencia no determina por sí sola la invalidez.');
      if(!appeal&&kind!=='court'&&!isExtra&&pick('costLimit','Responsabilidad por costas',{none:'Sin prorrateo',prorate:'Simular art. 730 CCyC'})==='prorate'){
        const limit=amount('order','Condena o acuerdo').pct(25);
        const total=amount('feesTotal','Total computable con este honorario');
        const individual=auto.mul(rate);
        if(total.cmp(individual)<0)fail('feesTotal','El total debe incluir el honorario bajo control.');
        const owed=total.cmp(limit)>0?individual.mul(limit).div(total):individual;
        add('Costas · art. 730 CCyC','25 % = '+money(limit)+' · parte proporcional '+money(owed));
        warn('Solo primera o única instancia. Excluí profesionales del condenado en costas. El prorrateo limita la responsabilidad sin reducir la regulación.');
        link('CCyC','N3');
      }
    }
    if(isDeal&&!reason){
      group='offer';
      const options=deal.change?{none:'Solo cálculo',custom:'Otro monto'}:{none:'Solo cálculo',low:'Mínimo',custom:'Otro monto'};
      const ask=seg('ask','Honorarios solicitados',options);
      if(ask!=='none'){
        let units=low,unit='uma';
        if(ask==='custom'){
          unit=seg('askUnit','Moneda de la propuesta',{ars:'Pesos',uma:'UMA'});
          units=unit==='ars'?amount('askARS','Monto solicitado').div(rate):uq('askUMA','Monto solicitado');
        }
        if(units?.n&&unitValue){
          const pesos=units.mul(rate);
          if(q(pesos.decimal()).cmp(0)<=0)fail('askUMA','La propuesta debe alcanzar un centavo.');
          const equivalent=units.mul(100).d===1n?uma(units):exact(units);
          const text=unit==='ars'?money(pesos)+'  ·  '+equivalent:equivalent+'  ·  '+money(pesos);
          request={ask,unit,units,pesos,text};
          if(ask==='custom'&&low&&q(pesos.decimal()).cmp(q(low.mul(rate).decimal()))<0)
            deal.notice='La propuesta es inferior al mínimo estimado. Revisá el importe y el encuadre antes de compartirla.';
          if(ask==='custom'&&high&&q(pesos.decimal()).cmp(q(high.mul(rate).decimal()))>0)
            deal.notice='La propuesta supera el extremo superior del cálculo. Se identifica por separado en la constancia.';
        }
      }
    }
    if(!reason&&criterion&&!manual&&grade>1)warn('Art. 21. El piso surge de la ley. Para ambos extremos se usa el excedente según “Bobeda”. Verificá el criterio del tribunal.');
    if(applyRole&&!known&&!isExtra&&!reason&&mode==='estimate'&&kind!=='incident'){
      group='scope';
      const agreement=pick('agreementCheck','Convenio de honorarios',{none:'Sin control de convenio',quota:'Revisar cuotalitis',fixed:'Convenio escrito'});
      if(agreement==='fixed')warn('Convenio escrito. Verificá alcance, prueba, anticipos y excepciones de los arts. 4 a 7. El pacto entre partes es independiente de las costas.');
      if(agreement==='quota'){
        if(kind==='food'||kind==='other'&&input.other==='pension'||pick('minors','Menores con representación legal',yesNo)==='yes'){
          warn('No procede el pacto de cuotalitis en este caso (art. 6 inc. c). La estimación judicial se conserva por separado.');
        }else{
          const labor=kind==='labor';
          const expenses=!labor&&pick('defenseCosts','Asume gastos y costas',yesNo)==='yes';
          const max=labor?20:expenses?40:30;
          const benefit=amount('benefit',labor?'Monto del proceso':expenses?'Resultado líquido':'Resultado del pleito');
          add('Cuotalitis · control separado',short(benefit)+' × '+max+' % = '+money(benefit.pct(max))+' de tope');
          warn(labor?'Art. 277 LCT. Verificar ratificación personal y homologación judicial.':'Art. 6. El tope del pacto se controla para todos los profesionales en conjunto. Verificá instrumento y condiciones.');
          if(labor)link('LCT','N6');
        }
      }
    }
    if(reason&&base)add('Base sujeta a revisión',money(base));
    return result();
  }
  return {q,read,fmt,money,short,uma,exact,scale,calculate,today,dateLabel,parseRate,modes,kinds};
}());
