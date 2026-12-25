// Datos privados del estudio. Cada herramienta cambia sin reescribir el libro ni el perfil.
import {Bytes,doc,getDocFromServer,onSnapshot,runTransaction} from "firebase/firestore";

const encoder=new TextEncoder(), decoder=new TextDecoder("utf-8",{fatal:true});
const limits={umaManual:64,avisos:125000,constancias:900000,borradores:900000};
const validId=id=>/^[0-9]{6}-[A-Z0-9]{6,7}$/.test(id);
function params(tag,iv){
  return {name:"AES-GCM",iv,additionalData:encoder.encode("CyA/estudio/v1/"+tag)};
}
async function seal(key,tag,text,max){
  const plain=encoder.encode(text);
  if(plain.length+28>max)throw Error("size");
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt(params(tag,iv),key,plain);
  const bytes=new Uint8Array(12+cipher.byteLength);
  bytes.set(iv);bytes.set(new Uint8Array(cipher),12);
  return Bytes.fromUint8Array(bytes);
}
async function open(key,tag,cipher){
  const bytes=cipher.toUint8Array();
  const plain=await crypto.subtle.decrypt(params(tag,bytes.slice(0,12)),key,bytes.slice(12));
  return decoder.decode(plain);
}

export function connectWorkspace(db,key,current,apply,fail,bookVersion){
  const versions=new Map(),pending=new Map(),stops=[];
  let closed=false;
  const active=()=>!closed&&current();
  function check(){if(!active())throw Error("session changed")}
  const ref=name=>doc(db,"gestorV2",name);
  const pdfRef=id=>doc(ref("constancias"),"pdf",id);
  async function decode(name,record){
    if(!record)return name==="umaManual"?"":[];
    const value=JSON.parse(await open(key,name+"/"+record.revision,record.cipher));
    if(name==="umaManual"?typeof value!=="string":!Array.isArray(value))throw Error("invalid data");
    return value;
  }
  function accept(name,revision,value){
    if(!active()||revision<=(versions.get(name)??-1))return;
    versions.set(name,revision);
    apply(name,value);
  }
  const maxBytes=bookVersion?{...limits,correo:900000,enviosCorreo:900000}:limits;
  for(const name of Object.keys(maxBytes)){
    const error=()=>{if(active())fail(name)};
    stops.push(onSnapshot(ref(name),{includeMetadataChanges:true},snap=>{
      if(!active()||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
      const record=snap.data(),rev=record?.revision??0;
      if(rev<=(versions.get(name)??-1))return;
      decode(name,record).then(data=>accept(name,rev,data)).catch(error);
    },error));
  }
  getDocFromServer(ref("lectores")).then(snapshot=>{
    const ids=snapshot.data()?.ids;
    if(!Array.isArray(ids)||ids.length!==2)throw Error("missing readers");
    if(active())apply("lectores",ids);
  }).catch(()=>{if(active())fail("lectores")});

  // Orden local por documento. Firestore vuelve a ejecutar la operación sobre la
  // última revisión si otro dispositivo confirmó un cambio entre lectura y escritura.
  function change(name,edit){
    const task=(pending.get(name)||Promise.resolve()).catch(()=>{}).then(async()=>{
      check();
      let base;
      const commit=()=>runTransaction(db,async tx=>{
        check();
        const record=(await tx.get(ref(name))).data(),previous=record?.revision??0;
        base=previous;
        const data=await decode(name,record);
        const patch=edit(data,previous);
        if(!patch)return {revision:previous,value:data};
        const revision=previous+1;
        const cipher=await seal(key,name+"/"+revision,JSON.stringify(patch.value),maxBytes[name]);
        if(patch.write)await patch.write(tx);
        check();
        tx.set(ref(name),{revision,cipher});
        return {revision,value:patch.value,result:patch.result};
      });
      // Las reglas pueden rechazar la revisión desactualizada antes de que
      // Firestore señale la colisión. Sólo reintentar si la revisión avanzó.
      let next;
      for(let attempt=0;;attempt++){
        try{next=await commit();break}
        catch(error){
          if(error.code!=="permission-denied"||base===undefined||attempt>=2||!active())throw error;
          const head=await getDocFromServer(ref(name));
          if(!(head.data()?.revision>base))throw error;
        }
      }
      accept(name,next.revision,next.value);
      return next.result;
    });
    pending.set(name,task);
    const done=()=>{if(pending.get(name)===task)pending.delete(name)};
    task.then(done,done);
    return task;
  }
  return {
    get mailVersion(){return bookVersion?.()},
    saveMail(config,base){
      return change("correo",list=>{
        if((list[0]?.v??0)!==base)throw Error("conflict");
        return {value:[{...config,v:base+1}]};
      });
    },
    // El bloqueo de cada aviso y la comprobación de Caja son una sola operación.
    // La petición a Gmail siempre ocurre fuera de la transacción, que puede repetirse.
    reserveMail(entry,expectedBook,expectedSettings){
      return change("enviosCorreo",list=>{
        if(list.some(x=>x.id===entry.id||x.key===entry.key&&x.status!=="failed"&&
            (x.reminder||x.status!=="sent"||entry.at-x.at<300000)))throw Error("duplicate");
        const value=[{...entry,status:"pending"},...list];
        // Conservar hasta 500 envíos, sin adjuntos. No liberar intentos sin resolver.
        while(value.length>500||encoder.encode(JSON.stringify(value)).length>880000){
          const i=value.findLastIndex(x=>["sent","failed"].includes(x.status));
          if(i<1)throw Error("size");
          value.splice(i,1);
        }
        return {value,write:async tx=>{
          const latest=(await tx.get(ref("registro"))).data();
          if(!latest||latest.revision!==expectedBook||bookVersion()!==expectedBook)throw Error("stale");
          const config=(await tx.get(ref("correo"))).data();
          if((config?.revision??0)!==expectedSettings)throw Error("stale");
        }};
      });
    },
    finishMail(id,status,gmailId="",reason="",manual=false){
      return change("enviosCorreo",list=>{
        const found=list.find(x=>x.id===id);
        if(!found||!["pending","unknown"].includes(found.status)||
          !["sent","failed","unknown"].includes(status))throw Error("conflict");
        if(manual&&found.status==="pending"&&Date.now()-found.at<120000)throw Error("sending");
        return {value:list.map(x=>x.id===id?{...x,status,gmailId,reason,manual}:x)};
      });
    },
    setRate(value,importing=false){
      if(!/^\d{1,15}\.\d{2}$/.test(value)||!(Number(value)>0))return Promise.reject(Error("invalid UMA"));
      return change("umaManual",old=>old===value||importing&&old?null:{value});
    },
    mark(tokens,read){
      return change("avisos",list=>{
        const states=new Map(list);
        for(const token of tokens){
          if(!/^[a-f0-9]{32}$/.test(token)||typeof read!=="boolean")throw Error("invalid notice");
          states.delete(token);states.set(token,read);
        }
        // false prevalece sobre una lectura antigua, incluso desde la otra cuenta.
        return {value:[...states].slice(-1200)};
      });
    },
    issue(item,pdf){
      return change("constancias",list=>{
        if(!validId(item.id)||!pdf.startsWith("%PDF-1.4")||list.some(x=>x.id===item.id))throw Error("invalid receipt");
        return {value:[item,...list].slice(0,15),write:async tx=>{
          const cipher=await seal(key,"pdf/"+item.id,pdf,950000);
          tx.set(pdfRef(item.id),{cipher});
          for(const removed of list.slice(14))tx.delete(pdfRef(removed.id));
        }};
      });
    },
    async pdf(id){
      check();
      if(!validId(id))throw Error("invalid id");
      const data=(await getDocFromServer(pdfRef(id))).data();
      const pdf=await open(key,"pdf/"+id,data.cipher);
      check();
      if(!pdf.startsWith("%PDF-1.4"))throw Error("invalid PDF");
      return pdf;
    },
    saveDraft(id,rev,data){
      const copyId=crypto.randomUUID();
      return change("borradores",list=>{
        const old=list.find(x=>x.id===id);
        const conflict=(old?.rev??0)!==rev;
        const draft={id:conflict?copyId:id,rev:conflict?1:rev+1,updated:Date.now(),data};
        return {value:[draft,...list.filter(x=>x.id!==draft.id)],result:{draft,conflict}};
      });
    },
    removeDraft(id,rev){
      return change("borradores",list=>{
        if(!list.some(x=>x.id===id&&x.rev===rev))throw Error("conflict");
        return {value:list.filter(x=>x.id!==id)};
      });
    },
    get saving(){return pending.size>0},
    async flush(){while(pending.size)await Promise.allSettled([...pending.values()])},
    close(){closed=true;stops.forEach(stop=>stop())}
  };
}
