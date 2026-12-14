'use strict';
const StorageDB=(()=>{
  const base='presupuestos-cya-v1:'+new URL('./',location.href).pathname;
  let db;
  const get=key=>JSON.parse(localStorage.getItem(base+':'+key)||'null');
  const set=(key,value)=>localStorage.setItem(base+':'+key,JSON.stringify(value));
  const req=r=>new Promise((resolve,reject)=>{
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  async function open(){
    const request=indexedDB.open(base,1);
    request.onupgradeneeded=()=>{
      const cx=request.result;
      cx.createObjectStore('issued',{keyPath:'key'});
      cx.createObjectStore('pdfs');
      cx.createObjectStore('queue',{keyPath:'id'});
      cx.createObjectStore('sequence');
    };
    db=await req(request);
    db.onversionchange=()=>db.close();
    return db;
  }
  function store(name,mode='readonly'){
    return db.transaction(name,mode).objectStore(name);
  }
  const all=async()=> (await req(store('issued').getAll())).sort((a,b)=>b.ts-a.ts);
  const blob=key=>req(store('pdfs').get(key));
  // La cola es local. Un registro fijo evita crear un evento identificable por PDF.
  // installed vale 0 antes de la instalación, 1 si falta contarla y 2 tras confirmarla.
  const emptyCounts=()=>({id:'totals',installed:0,issued:0});
  function changeCounts(queue,change){
    const r=queue.get('totals');
    r.onsuccess=()=>{
      const counts=r.result||emptyCounts();
      change(counts);
      queue.put(counts);
    };
  }
  function prepareMetrics(installed){
    const previous=!!get('device')?.installed;
    return new Promise((resolve,reject)=>{
      const queue=store('queue','readwrite'),tx=queue.transaction;
      tx.onabort=()=>reject(tx.error);
      tx.oncomplete=()=>{
        try{
          localStorage.removeItem(base+':device');
          localStorage.removeItem(base+':lastSync');
          resolve();
        }catch(e){reject(e)}
      };
      // De la cola antigua solo importa cuántas emisiones faltaban por enviar.
      const r=queue.getAllKeys();
      r.onsuccess=()=>{
        const old=r.result.filter(key=>key!=='totals');
        for(const key of old)queue.delete(key);
        changeCounts(queue,counts=>{
          counts.issued+=old.length;
          if((previous||installed)&&!counts.installed)counts.installed=1;
        });
      };
    });
  }
  async function nextMetric(){
    const counts=await req(store('queue').get('totals'));
    if(counts?.installed===1)return 'installed';
    return counts?.issued?'issued':null;
  }
  function delivered(kind){
    return new Promise((resolve,reject)=>{
      const queue=store('queue','readwrite');
      queue.transaction.oncomplete=resolve;
      queue.transaction.onabort=()=>reject(queue.transaction.error);
      changeCounts(queue,counts=>{
        if(kind==='installed')counts.installed=2;
        if(kind==='issued'&&counts.issued)counts.issued--;
      });
    });
  }
  const counter=async year=>(await req(store('sequence').get(year)))||{min:1,next:1};
  function transact(tables,year,fn){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(tables,'readwrite');
      let error;
      const seq=tx.objectStore('sequence'),r=seq.get(year);
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(error||tx.error||new Error('No se pudo guardar en este dispositivo.'));
      r.onsuccess=()=>{
        try{fn(r.result||{min:1,next:1},seq,tx)}
        catch(e){error=e;tx.abort()}
      };
    });
  }
  function start(year,n){
    return transact(['sequence'],year,(s,seq)=>{
      if(n<s.min)throw new Error('El próximo número debe ser al menos '+s.min+'.');
      seq.put({...s,next:n},year);
    });
  }
  function issue(record,file,track){
    const {number,year,key}=record;
    return transact(['sequence','issued','pdfs','queue'],year,(s,seq,tx)=>{
      if(number!==s.next)throw new Error('La numeración cambió en otra pestaña. Revisá el número actualizado y volvé a emitir.');
      tx.objectStore('issued').add(record);
      tx.objectStore('pdfs').add(file,key);
      seq.put({min:number+1,next:number+1},year);
      if(track)changeCounts(tx.objectStore('queue'),counts=>counts.issued++);
    });
  }
  function remove(key){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['issued','pdfs'],'readwrite');
      tx.objectStore('issued').delete(key);tx.objectStore('pdfs').delete(key);
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    });
  }
  return {get,set,open,all,blob,counter,issue,start,remove,prepareMetrics,nextMetric,delivered,base};
})();
