// Un único perfil para las cuentas del estudio. No forma parte del libro de clientes.
import {Bytes, doc, onSnapshot, runTransaction, setDoc} from "firebase/firestore";

const choices={
  appearance:["light","dark"], scenery:["on","off"],
  landscape:["seda","sierra","bruma","orbita","ciudad","dunas"]
};
const photoPrefix="cya.portrait.";
function valid(name,value){
  if(name==="portrait")return typeof value==="string" && (value==="" ||
    (value.length<520000 && /^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+=*$/i.test(value)));
  return Object.hasOwn(choices,name) && choices[name].includes(value);
}

function previousPreferences(uid){
  const values={},photos=[];
  try{
    for(const name of Object.keys(choices)){
      const value=localStorage.getItem("cya."+name);
      if(valid(name,value))values[name]=value;
    }
    // Estas miniaturas se creaban solo al abrir el gestor con una cuenta autorizada.
    for(let i=0;i<localStorage.length;i++){
      const name=localStorage.key(i);
      if(!name?.startsWith(photoPrefix))continue;
      const image=localStorage.getItem(name);
      if(image && valid("portrait",image))photos.push([name,image]);
    }
    const preferred=photos.find(([name])=>name===photoPrefix+uid);
    if(preferred)values.portrait=preferred[1];
    else if(photos.length===1)values.portrait=photos[0][1];
  }catch{} // Firestore también funciona sin almacenamiento local.
  return {values,photos};
}

const encoder=new TextEncoder(), decoder=new TextDecoder("utf-8",{fatal:true});
function params(name,iv){
  return {name:"AES-GCM",iv,additionalData:encoder.encode("CyA/preferencias/v1/"+name)};
}
async function seal(key,patch){
  const fields={};
  for(const [name,value] of Object.entries(patch)){
    if(!valid(name,value))throw Error("Preferencia inválida");
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=await crypto.subtle.encrypt(params(name,iv),key,encoder.encode(value));
    const bytes=new Uint8Array(12+cipher.byteLength);
    bytes.set(iv);bytes.set(new Uint8Array(cipher),12);
    fields[name]=Bytes.fromUint8Array(bytes);
  }
  return fields;
}
async function unseal(key,name,field){
  const bytes=field.toUint8Array();
  const plain=await crypto.subtle.decrypt(params(name,bytes.slice(0,12)),key,bytes.slice(12));
  const value=decoder.decode(plain);
  if(!valid(name,value))throw Error("Preferencia inválida");
  return value;
}

export function connectPreferences(db,uid,key,current,apply,status){
  const ref=doc(db,"gestorV2","preferencias");
  const legacy=previousPreferences(uid);
  const pending=new Map(),seen=new Map();
  let closed=false,first=true,latest={},queue=Promise.resolve();
  const active=()=>!closed && current();
  const error=()=>{if(active())status("error")};

  function remember(name,value){
    try{
      if(name!=="portrait")localStorage.setItem("cya."+name,value);
      else for(const [item,data] of legacy.photos){
        if((!value||value===data) && localStorage.getItem(item)===data)localStorage.removeItem(item);
      }
    }catch{}
  }
  // Solo se completan campos ausentes, incluso si otro equipo arrancó a la vez.
  // Una foto quitada deja un valor vacío cifrado para descartar copias antiguas.
  async function migrate(snapshot){
    const missing=Object.fromEntries(Object.entries(legacy.values)
      .filter(([name])=>!Object.hasOwn(snapshot,name)&&!pending.has(name)));
    if(!Object.keys(missing).length)return;
    const encrypted=await seal(key,missing);
    if(!active())return;
    await runTransaction(db,async tx=>{
      const data=(await tx.get(ref)).data()||{};
      if(!active())return;
      const fields=Object.fromEntries(Object.entries(encrypted)
        .filter(([name])=>!Object.hasOwn(data,name)&&!pending.has(name)));
      if(Object.keys(fields).length)tx.set(ref,fields,{merge:true});
    });
  }

  async function receive(name,field){
    if(seen.get(name)?.isEqual(field))return;
    const value=await unseal(key,name,field);
    if(!active()||latest[name]!==field||pending.has(name))return;
    seen.set(name,field);
    remember(name,value);
    apply(name,value);
  }
  const unsubscribe=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
    if(!active()||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
    latest=snap.data()||{};
    for(const [name,field] of Object.entries(latest))receive(name,field).catch(error);
    if(first){
      first=false;
      migrate(latest).catch(error);
    }
  },error);

  function change(patch){
    if(!active())return;
    const entries=Object.entries(patch);
    if(!entries.length||!entries.every(([name,value])=>valid(name,value)))return error();
    for(const [name,value] of entries){
      pending.set(name,patch);
      apply(name,value);
    }
    status("saving");
    // Encolar en el orden de los clics. Una edición del tema nunca reemplaza la foto.
    queue=queue.then(async()=>{
      if(!active())return;
      const fields=await seal(key,patch);
      if(!active())return;
      await setDoc(ref,fields,{merge:true});
      if(!active())return;
      for(const [name,value] of entries){
        if(pending.get(name)!==patch)continue;
        pending.delete(name);
        remember(name,value);
      }
      if(!pending.size)status("saved");
    }).catch(()=>{
      if(!active())return;
      for(const [name] of entries){
        if(pending.get(name)!==patch)continue;
        pending.delete(name);
        seen.delete(name);
        if(latest[name])receive(name,latest[name]).catch(error);
      }
      error();
    });
  }

  return {
    change, get saving(){return pending.size>0}, flush:()=>queue,
    close(){closed=true;unsubscribe();pending.clear();seen.clear();legacy.photos.length=0;latest={};key=null}
  };
}
