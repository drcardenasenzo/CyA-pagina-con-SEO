import {initializeApp} from "firebase/app";
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,inMemoryPersistence,onAuthStateChanged,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup,signOut} from "firebase/auth";
import {getFirestore,doc,getDocFromServer,runTransaction,onSnapshot} from "firebase/firestore";
import {connectPreferences} from "./preferencias.js";
import {connectWorkspace} from "./sincronizacion.js";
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
// Solo se conserva la sesión de Firebase. El registro y su clave se leen del servidor.
const options={
 persistence:[indexedDBLocalPersistence,browserLocalPersistence,inMemoryPersistence],
 popupRedirectResolver:browserPopupRedirectResolver
};
const auth=initializeAuth(app,options);

const db=getFirestore(app);
const record=doc(db,'gestorV2','registro');
let revision=0;
export async function login(){
 const provider=new GoogleAuthProvider();
 provider.setCustomParameters({prompt:"select_account"});
 await signInWithPopup(auth,provider);
}
export function logout(){
 return signOut(auth);
}
export function onSession(change){
 return onAuthStateChanged(auth,user=>change(user?.uid??null));
}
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
