'use strict';
// La vista agrupa los miles. El borrador conserva cifras y coma, sin puntos.
const Numbers=(()=>{
  const ungroup=s=>s.replaceAll('.','');
  const monetary=kind=>kind==='money'||kind==='rate';
  function plain(value,kind){
    let s=String(value??'').replace(/\s/g,'');
    if(monetary(kind))s=s.replace(/^(?:US\$|AR\$|\$|ARS|USD)/i,'').replace(/(?:ARS|USD)$/i,'');
    if(kind==='percent')s=s.replace(/%$/,'');
    // Valores pegados y borradores anteriores. El formato argentino tiene prioridad.
    if(/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(s))return ungroup(s);
    if(/^\d{1,3}(,\d{3})+\.\d+$/.test(s))s=s.replaceAll(',','');
    return /^\d*\.\d*$/.test(s)?s.replace('.',','):s;
  }
  function format(s,kind,done=false){
    if(!s||!/^\d*(,\d*)?$/.test(s))return s;
    let [whole,fraction]=s.split(',');
    whole=(whole||'0').replace(/^0+(?=\d)/,'');
    if(done&&monetary(kind))fraction=(fraction||'').padEnd(2,'0');
    if(done&&kind!=='integer'&&fraction==='')fraction=undefined;
    return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(fraction===undefined?'':','+fraction);
  }
  const display=(value,kind)=>format(plain(value,kind),kind,true);
  function read(field){
    const kind=field.dataset.number;
    if(!kind)return field.value;
    const s=plain(field.value,kind);
    return kind!=='integer'&&/^\d+,$/.test(s)?s.slice(0,-1):s;
  }

  // El cursor se ancla a las cifras de la derecha, incluso al pasar de 999 a 1.000.
  function edit(kind,previous,raw,caret,type=''){
    let text=raw,pos=caret,dot=previous?.dot;
    if(previous){
      const {value,start,end}=previous;
      const left=value.slice(0,start),right=value.slice(end);
      // No convertir la fracción en unidades al borrar o cortar el separador.
      const comma=value.indexOf(',');
      const decimal=kind!=='integer'&&comma>=0;
      if(decimal&&type.startsWith('delete')){
        const i=comma;
        if(raw===value.slice(0,i)+value.slice(i+1)){
          if(/^0*$/.test(value.slice(i+1)))return {value:value.slice(0,i),caret:i};
          return {value,caret:i+(type==='deleteContentForward'?1:0)};
        }
        if(start<=i&&end>i&&right&&raw===left+right){
          text=left+','+right;pos=start;
        }
      }
      if(start===end&&type==='deleteContentBackward'&&left.endsWith('.')&&raw===left.slice(0,-1)+right){
        // Borrar solo un punto haría que reapareciera en cada pulsación.
        text=left.slice(0,-2)+right;pos=start-2;
      }else if(start===end&&type==='deleteContentForward'&&right.startsWith('.')&&raw===left+right.slice(1)){
        text=left+right.slice(2);pos=start;
      }else if(type.startsWith('insert')&&raw.startsWith(left)&&raw.endsWith(right)&&raw.length>=left.length+right.length){
        const added=raw.slice(left.length,raw.length-right.length);
        const part=plain(added,kind);
        const a=ungroup(left),b=ungroup(right);
        if(part.includes(',')||(!a&&!b)){
          dot=added==='.'&&type==='insertText'&&!b&&/^[1-9]\d*$/.test(a)&&
            (kind!=='quantity'||a.length<=3);
        }
        const places=kind==='quantity'?3:2;
        if(part===','&&(a+b).includes(',')){
          text=a+b;pos=text.indexOf(',')+1;
        }else if(type==='insertText'&&start===end&&/^\d$/.test(part)&&b&&
                 a.includes(',')&&(a+b).split(',')[1].length===places){
          // Al corregir centavos ya completos se reemplaza la cifra bajo el cursor.
          text=a+part+b.slice(1);pos=a.length+1;
        }else if(decimal&&start<=comma&&end>comma&&b&&/^\d+$/.test(part)){
          text=a+part+','+b;pos=a.length+part.length;
        }else{
          text=a+part+b;pos=a.length+part.length;
        }
      }
      // Los puntos que había antes de una edición eran visuales, incluso si
      // al quitar una cifra han quedado solo dos dígitos detrás del punto.
      if(type.startsWith('delete')&&/^[\d.,]*$/.test(text)){
        pos=ungroup(text.slice(0,pos)).length;text=ungroup(text);
      }
    }
    const subtract=kind==='money'&&text.startsWith('-');
    if(subtract){text=text.slice(1);pos=Math.max(0,pos-1)}
    // Un punto escrito puede ser la tecla decimal o un separador de miles
    // ingresado a mano. Solo el segundo lleva un grupo de tres cifras.
    if(dot&&type==='insertText'&&pos===text.length&&/^[1-9]\d*,\d{3}$/.test(text)){
      text=text.replace(',','');pos--;
    }
    const rightLength=ungroup(text.slice(pos)).length;
    const s=plain(text,kind);
    if(!/^\d*(,\d*)?$/.test(s)||(kind==='integer'&&s.includes(','))){
      if(previous&&type==='insertText')return {value:previous.value,caret:previous.start};
      return {value:text,caret:pos,subtract};
    }
    const value=format(s,kind);
    let at=value.length;
    for(let n=rightLength;n>0&&at>0;)if(value[--at]!=='.')n--;
    if(value[at-1]==='.'&&text[pos-1]!=='.')at--;
    return {value,caret:at,subtract,dot:!!dot&&value.includes(',')};
  }

  const before=new WeakMap(),typedDot=new WeakSet();
  function init(root){
    function remember(e){
      const el=e.target;
      if(el.dataset.number&&!e.isComposing)
        before.set(el,{value:el.value,start:el.selectionStart,end:el.selectionEnd,dot:typedDot.has(el)});
    }
    root.addEventListener('beforeinput',remember);
    root.addEventListener('compositionstart',remember);
    root.addEventListener('compositionend',e=>{
      // Algunos teclados móviles no emiten otro input al confirmar la composición.
      if(e.target.dataset.number&&before.has(e.target))
        e.target.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertCompositionText',data:e.data}));
    });
    root.addEventListener('focusout',e=>{
      const el=e.target;
      if(!el.dataset.number)return;
      before.delete(el);typedDot.delete(el);
      el.value=display(el.value,el.dataset.number);
      if(el.dataset.key==='value')el.closest('.pricebox').classList.toggle('compact',el.value.length>10);
    });
  }
  function input(e){
    const el=e.target;
    if(!el.dataset.number||e.isComposing)return false;
    const result=edit(el.dataset.number,before.get(el),el.value,el.selectionStart,e.inputType||'');
    before.delete(el);
    if(result.dot)typedDot.add(el);else typedDot.delete(el);
    if(el.value!==result.value)el.value=result.value;
    if(el.selectionStart!==result.caret)el.setSelectionRange(result.caret,result.caret);
    return result.subtract;
  }
  return {display,read,edit,init,input};
})();
if(typeof module!=='undefined')module.exports=Numbers;
