import {initializeApp} from "firebase/app";
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,inMemoryPersistence,onAuthStateChanged,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup,signOut} from "firebase/auth";
import {getFirestore,doc,getDocFromServer,runTransaction,onSnapshot} from "firebase/firestore";
import {connectPreferences} from "./preferencias.js";
import {connectWorkspace} from "./sincronizacion.js";
export {quickAccess} from "./acceso-rapido.js";
const config={
      apiKey: "AIzaSyBvXXACPC7r_Ix-taS_P_ZJBxhyZAzrg-A",
      authDomain: "gestor-cya.firebaseapp.com",
      projectId: "gestor-cya",
      storageBucket: "gestor-cya.firebasestorage.app",
      messagingSenderId: "991990798028",
      appId: "1:991990798028:web:66360f422cfaeac1919469",
      measurementId: "G-N4NGD4XDTK"
    };
const app=initializeApp(config);
// El registro y su clave se leen del servidor incluso en equipos de confianza.
const started=Math.floor(Date.now()/1000);
// Chrome en Android puede abrir Google a pedido. Conservar la preparación
// anticipada del SDK en Safari, iOS y navegadores integrados.
const ua=globalThis.navigator?.userAgent||'';
const lazyPopup=/Android/i.test(ua)&&/Chrome\//.test(ua)&&!/; wv\)/i.test(ua);
const options={
 persistence:[indexedDBLocalPersistence,browserLocalPersistence,inMemoryPersistence],
 ...(lazyPopup?{}:{popupRedirectResolver:browserPopupRedirectResolver})
};
const auth=initializeAuth(app,options);

const db=getFirestore(app);
const record=doc(db,'gestorV2','registro');
let revision=0;
export async function login(){
 const provider=new GoogleAuthProvider();
 provider.setCustomParameters({prompt:"select_account"});
 await signInWithPopup(auth,provider,browserPopupRedirectResolver);
}
export function logout(){
 return signOut(auth);
}
export function onSession(change){
 return onAuthStateChanged(auth,user=>change(user?.uid??null));
}
function signedIn(uid){
 const user=auth.currentUser;
 if(!uid||user?.uid!==uid||!user.email||!user.emailVerified)
   throw Object.assign(Error("account"),{code:"permission-denied"});
 return user;
}
export function sameSession(session){
 const user=auth.currentUser;
 return !!session?.uid&&!!session.email&&user?.uid===session.uid&&user.emailVerified&&user.email?.toLowerCase()===session.email;
}
async function identity(user,restore){
 // No repetir una renovación hecha por Firebase al recuperar la sesión.
 // Si el token es anterior al arranque, comprobar su vigencia en paralelo a Firestore.
 let result=await user.getIdTokenResult();
 if(restore&&result.claims.iat<started)result=await user.getIdTokenResult(true);
 const {sub,email,email_verified,auth_time,exp}=result.claims;
 const session={uid:sub,email:email?.toLowerCase(),authTime:auth_time};
 if(!email_verified||sub!==user.uid||!Number.isFinite(auth_time)||!(exp>Date.now()/1000)
    ||result.signInProvider!=="google.com"||!sameSession(session))
   throw Object.assign(Error("account"),{code:"permission-denied"});
 return session;
}
export async function openSession(uid,restore,onIdentity){
 const user=signedIn(uid);
 // Sólo el formato anterior a la migración puede no tener clave.
 const key=getDocFromServer(doc(db,"gestorV2","key"))
   .then(s=>({value:s.data()?.value}),error=>({error}));
 // La respuesta pequeña con la clave ya exige autorización del estudio. Desbloquea
 // sólo el resumen mientras llega el registro. La clave no se persiste en el equipo.
 const authorized=Promise.all([identity(user,restore),key]).then(([session,secret])=>{
   if(!sameSession(session))throw Error("session changed");
   onIdentity(session,secret.value);
   return {session,secret};
 });
 const [{session,secret},baseSnap,recordSnap]=await Promise.all([
   authorized,getDocFromServer(doc(db,"gestorV2","base")),getDocFromServer(record)
 ]);
 if(!sameSession(session))throw Error("session changed");
 const base=baseSnap.data(),current=recordSnap.data();
 if(!base||!current?.cipher)throw Error("unavailable");
 if(current.format===2&&!secret.value)throw secret.error||Error("unavailable");
 revision=current.revision??0;
 return {session,seed:base.seed,routes:base.routes.split(","),accounts:base.accounts.split(","),
   current};
}
// Compatibilidad durante la actualización de pestañas que aún usan el HTML anterior.
export async function profile(uid,restore){
 const user=auth.currentUser;
 if(!user||user.uid!==uid)throw Error("session changed");
 if(restore)await user.getIdToken(true);
 const base=(await getDocFromServer(doc(db,'gestorV2','base'))).data();
 if(auth.currentUser?.uid!==uid)throw Error("session changed");
 return {email:user.email,seed:base.seed,routes:base.routes.split(","),accounts:base.accounts.split(',')};
}
export async function read(){
 const data=(await getDocFromServer(record)).data();
 revision=data?.revision??0;
 return data;
}
export async function key(){
 return (await getDocFromServer(doc(db,'gestorV2','key'))).data().value;
}
export function token(){
 return auth.currentUser.getIdToken();
}
// Los identificadores aleatorios van dentro del registro cifrado. No se enumera la colección.
function side(id){
 if(!/^[a-f0-9]{32}$/.test(id))throw Error('invalid identity reference');
 return doc(record,'identidad',id);
}
export async function identityPart(id){
 return (await getDocFromServer(side(id))).data()?.cipher;
}
export async function write(cipher,key,attachments){
 const previous=revision;
 await runTransaction(db,async tx=>{
   const current=(await tx.get(record)).data();
   if((current?.revision??0)!==previous)throw Error('conflict');
   if(key){
     if(current.format===2)throw Error('already migrated');
     tx.set(doc(db,'gestorV2','key'),{value:key});
   }else if(current.format!==2)throw Error('migration required');
   for(const {id,cipher} of attachments?.add||[])tx.set(side(id),{cipher});
   for(const id of attachments?.remove||[])tx.delete(side(id));
   tx.set(record,{cipher,format:2,revision:previous+1});
 });
 revision=previous+1;
}
export function watch(update,fail){
 return onSnapshot(record,{includeMetadataChanges:true},snap=>{
   if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
   const data=snap.data();
   if(!data)return fail();
   if(data.revision>revision)update(data,()=>{if(data.revision<=revision)return false;revision=data.revision;return true});
 },fail);
}

export function preferences(uid,key,apply,status){
 const current=()=>auth.currentUser?.uid===uid;
 if(!uid||!current())throw Error("session changed");
 return connectPreferences(db,uid,key,current,apply,status);
}

export function workspace(uid,key,apply,fail){
 const current=()=>auth.currentUser?.uid===uid;
 if(!uid||!current())throw Error("session changed");
 return connectWorkspace(db,key,current,apply,fail,()=>revision);
}

// Se autoriza el envío por separado. El usuario de la sesión principal no cambia.
let mailAuth;
export async function authorizeMail(expected){
 const uid=auth.currentUser?.uid;
 if(!uid||!expected)throw Error("account");
 mailAuth??=initializeAuth(initializeApp(config,"correo"),{
   persistence:inMemoryPersistence,popupRedirectResolver:browserPopupRedirectResolver
 });
 const provider=new GoogleAuthProvider();
 provider.addScope("https://www.googleapis.com/auth/gmail.send");
 provider.setCustomParameters({login_hint:expected});
 const result=await signInWithPopup(mailAuth,provider);
 try{
   const access=GoogleAuthProvider.credentialFromResult(result)?.accessToken;
   if(!access||!result.user.emailVerified||result.user.email?.toLowerCase()!==expected.toLowerCase()
     ||auth.currentUser?.uid!==uid)throw Error("account");
   return access;
 }finally{await signOut(mailAuth)}
}
