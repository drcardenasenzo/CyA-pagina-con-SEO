'use strict';
const Model = (() => {
  const locale = 'es-AR';
  const fmt = new Intl.NumberFormat(locale,{minimumFractionDigits:2, maximumFractionDigits:2});
  const units = new Intl.NumberFormat(locale,{maximumFractionDigits:3});
  const currency = (cents, code='ARS') => (cents<0?'-':'')+(code==='USD'?'US$ ':'$ ')+fmt.format(Math.abs(cents)/100);
  const qty = milli => units.format(milli/1000);
  const percent = bp => units.format(bp/100)+' %';
  const pad = n => String(n).padStart(4,'0');
  const serial = (number,year) => pad(number)+' / '+year;
  const date = ts => new Date(ts).toLocaleDateString(locale,{day:'2-digit',month:'2-digit',year:'numeric'});
  const emptyRow = () => ({name:'',q:'1',value:'',sub:false});
  const profile = () => ({name:'',phone:'',email:'',address:'',taxId:'',iva:'',days:'30',dayType:'corridos',
    clauses:'Una vez vencido el plazo de vigencia, los precios podrán modificarse.',payment:'Efectivo',fee:''});
  const draft = p => ({
    client:{name:'',docType:'DNI',doc:'',iva:'',email:'',phone:'',address:''},
    code:'ARS', rate:'',source:'',items:[emptyRow()],discount:'',reason:'',work:'',payment:p.payment,terms:'',
    days:p.days,dayType:p.dayType,clauses:p.clauses,fee:p.fee
  });
  // Enteros en centavos, milésimas y puntos básicos. Los puntos de a tres separan miles.
  function decimal(value, places=2, limit=99999999999999) {
    const cleaned=String(value??'').trim().replace(/\s/g,'');
    if(!cleaned || !/^\d*([.,]\d+)*$/.test(cleaned)) return null;
    let s=cleaned;
    if(/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) s=s.replaceAll('.','');
    if(!/^\d*([.,]\d+)?$/.test(s)) return null;
    const [i,f='']=s.split(/[.,]/);
    if(f.length>places) return null;
    const n=Number((i||'0')+f.padEnd(places,'0'));
    return Number.isSafeInteger(n) && n<=limit?n:null;
  }
  const mulDiv = (a,b,d) => Number((BigInt(a)*BigInt(b)+BigInt(d/2))/BigInt(d));
  const card = method => ['Tarjeta de crédito','Tarjeta de débito'].includes(method);
  const maxTotal=99999999999999;
  function calculate(d) {
    const issues=[];
    const rows=[];
    let subtotal=0,lastDeduction=-1;
    for (let [i,row] of d.items.entries()) {
      const name=row.name.trim(), q=decimal(row.q,3,999999999), unit=decimal(row.value);
      if(!name&&!row.value.trim()&&row.q==='1'&&!row.sub) continue;
      if(!name) issues.push(['item-'+i,'Escribí el concepto.']);
      if(!q) issues.push(['qty-'+i,'Ingresá una cantidad mayor que cero, con hasta 3 decimales.']);
      if(unit===null) issues.push(['price-'+i,'Ingresá un precio válido con hasta dos decimales.']);
      const sign=row.sub?-1:1;
      let amount=mulDiv(unit||0,q||0,1000);
      if(amount>maxTotal||Math.abs(subtotal+sign*amount)>maxTotal) {
        issues.push(['price-'+i,'El importe supera el máximo de 999.999.999.999,99.']);
        amount=0;
      }
      subtotal+=amount*sign;
      if(row.sub&&amount>0)lastDeduction=i;
      rows.push({name,q:q||0,price:sign*(unit||0),amount:sign*amount});
    }
    if(!rows.length) issues.push(['item-0','Agregá al menos un concepto y su precio.']);
    if(subtotal<0) issues.push(['price-'+lastDeduction,'Las restas no pueden superar el valor de los conceptos.']);
    const disc=decimal(d.discount||'0',2,10000);
    const fee=card(d.payment)?decimal(d.fee||'0',2,10000):0;
    if(disc===null) issues.push(['discount','Usá un descuento del 0 al 100 %.']);
    if(fee===null) issues.push(['fee','Usá un recargo del 0 al 100 %.']);
    const discounted=mulDiv(Math.max(0,subtotal),disc||0,10000);
    const surcharge=mulDiv(Math.max(0,subtotal-discounted),fee||0,10000);
    const total=subtotal-discounted+surcharge;
    if(total>maxTotal) issues.push(['fee','El total supera el máximo admitido.']);
    const rate=decimal(d.rate,2,999999999);
    if(d.code==='USD'&&!rate) issues.unshift(['rate','Indicá cuántos pesos se toman por cada dólar.']);
    return {rows,discounted,disc,surcharge,fee,total,subtotal,rate,issues};
  }
  const validity = d => +d.days===1?'1 día '+(d.dayType==='hábiles'?'hábil':'corrido'):(/^\d+$/.test(d.days)?units.format(+d.days):'—')+' días '+d.dayType;
  return {currency,qty,percent,serial,pad,date,profile,draft,emptyRow,decimal,card,calculate,validity};
})();
if (typeof module!=='undefined') module.exports=Model;
