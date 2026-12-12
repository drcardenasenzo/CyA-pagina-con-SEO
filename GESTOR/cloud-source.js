import {initializeApp} from "firebase/app";
import {initializeAuth,inMemoryPersistence,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup,signOut} from "firebase/auth";
import {getFirestore,doc,getDocFromServer,runTransaction,onSnapshot} from "firebase/firestore";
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
const options={persistence:inMemoryPersistence,popupRedirectResolver:browserPopupRedirectResolver};
const auth=initializeAuth(app,options);

const db=getFirestore(app);
const record=doc(db,'gestorV2','registro');
let revision=0;
export async function login(){
 const provider=new GoogleAuthProvider();
 provider.setCustomParameters({prompt:"select_account"});
 const {user}=await signInWithPopup(auth,provider);
 const base=(await getDocFromServer(doc(db,'gestorV2','base'))).data();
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
export async function write(cipher,key){
 const previous=revision;
 await runTransaction(db,async tx=>{
   const current=(await tx.get(record)).data();
   if((current?.revision??0)!==previous)throw Error('conflict');
   if(key){
     if(current.format===2)throw Error('already migrated');
     tx.set(doc(db,'gestorV2','key'),{value:key});
   }else if(current.format!==2)throw Error('migration required');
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
