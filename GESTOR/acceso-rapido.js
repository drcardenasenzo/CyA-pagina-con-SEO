// La marca sólo adelanta la interfaz vacía. El resumen se vincula al acceso de
// Google que lo habilitó. Ni la clave del registro ni sus documentos se guardan.
const marker="cya.inicio.rapido.1";
const encoder=new TextEncoder();
function ticket(){
  try{return localStorage.getItem(marker)||""}catch{return ""}
}
function disk(action){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("cya-inicio",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("resumen");
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const tx=db.transaction("resumen","readwrite");
        const operation=action(tx.objectStore("resumen"));
        tx.oncomplete=()=>resolve(operation?.result);
        tx.onabort=()=>reject(tx.error);
      }catch(error){reject(error)}
      finally{db.close()}
    };
  });
}
function params(id,user,iv){
  const binding=["CyA/inicio/v1",id,user.uid,user.email,user.authTime];
  return {name:"AES-GCM",iv,additionalData:encoder.encode(JSON.stringify(binding))};
}
async function seal(id,key,user,summary){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=encoder.encode(JSON.stringify(summary));
  const cipher=await crypto.subtle.encrypt(params(id,user,iv),key,data);
  return {iv,cipher};
}
export function quickAccess(){
  let current,epoch=0;
  function reset(){current=undefined;epoch++}
  async function forget(id=ticket()){
    reset();
    if(!id)return;
    try{if(ticket()===id)localStorage.removeItem(marker)}
    finally{await disk(store=>store.delete(id))}
  }
  async function restore(user,key){
    const id=ticket();
    reset();
    if(!id)return;
    const version=epoch;
    try{
      const value=await disk(store=>store.get(id));
      if(!value||!user||!key)throw Error("device");
      const raw=await crypto.subtle.decrypt(params(id,user,value.iv),key,value.cipher);
      const summary=JSON.parse(new TextDecoder().decode(raw));
      if(!summary||summary.version!==1)throw Error("format");
      if(version!==epoch||ticket()!==id)return;
      current={id,key,user};
      return summary;
    }catch{
      if(version===epoch&&ticket()===id)await forget(id).catch(()=>{});
    }
  }
  async function enable(user,key,summary){
    if(!user||!key||!summary)throw Error("session");
    const before=ticket(),version=++epoch;
    const id=crypto.randomUUID();
    const value=await seal(id,key,user,summary);
    await disk(store=>store.put(value,id));
    try{
      if(version!==epoch||ticket()!==before)throw Error("changed");
      localStorage.setItem(marker,id);
      current={id,key,user};
    }catch(error){
      await disk(store=>store.delete(id));
      throw error;
    }
    if(before)await disk(store=>store.delete(before)).catch(()=>{});
  }
  function enabled(){return !!current&&ticket()===current.id}
  async function update(summary){
    if(!enabled())return;
    const {id,key,user}=current,version=++epoch;
    const value=await seal(id,key,user,summary);
    if(version!==epoch||!enabled())return;
    // Un guardado iniciado en otra pestaña no puede recrear una copia eliminada.
    await disk(store=>{
      const read=store.getKey(id);
      read.onsuccess=()=>{if(read.result===id&&version===epoch&&enabled())store.put(value,id)};
    });
  }
  return {present:()=>!!ticket(),enabled,enable,forget,update,restore,reset,
    changed:event=>event.key===marker||event.key===null};
}
