const AUDIO_CORPUS='DGT-NT';
const AUDIO_CORPUS_VERSION='v0.93-reviewed-nt';
const PERSONAL_ID=/^personal-[a-z0-9][a-z0-9-]{0,62}$/;
const AUDIO_FORMATS={opus:{mime:'audio/ogg; codecs="opus"',extension:'opus'}};
const LIVE_GREEK={id:'live-greek',name:'Greek — live (Kostas, experimental)',origin:'live',layer:'greek',format:'wav'};
const HOSTED_NARRATORS=[
 {id:'01',name:'English male',speaker:'Paul',layer:'dgt'},
 {id:'02',name:'English female',speaker:'Anna',layer:'dgt'},
 {id:'03',name:'Custom voice',speaker:'Darren',layer:'dgt'},
 {id:'04',name:'Greek transliteration',layer:'transliteration'},
].map(narrator=>({...narrator,origin:'hosted',corpus:AUDIO_CORPUS,corpusVersion:AUDIO_CORPUS_VERSION,format:'opus'}));

function createNarratorRegistry(){
 const personal=new Map();
 let database;
 function open(){
  if(!database)database=new Promise((resolve,reject)=>{
   const request=indexedDB.open('dgtbible-personal-audio',1);
   request.onupgradeneeded=()=>{
    const db=request.result;
    db.createObjectStore('narrators',{keyPath:'id'});
    db.createObjectStore('recordings',{keyPath:['narrator','key']});
   };
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error);
  }).catch(error=>{database=null;throw error});
  return database;
 }
 async function transaction(names,mode,operation){
  const tx=(await open()).transaction(names,mode);
  return new Promise((resolve,reject)=>{
   const request=operation(tx);
   tx.oncomplete=()=>resolve(request?.result);
   tx.onabort=()=>reject(tx.error||new Error('Audio storage operation was interrupted.'));
  });
 }
 const range=id=>IDBKeyRange.bound([id],[id,[]]);
 const list=()=>[...HOSTED_NARRATORS,LIVE_GREEK,...personal.values()];
 const get=id=>personal.get(id)||(id===LIVE_GREEK.id?LIVE_GREEK:HOSTED_NARRATORS.find(item=>item.id===id));
 const keys=async id=>(await transaction(['recordings'],'readonly',tx=>
  tx.objectStore('recordings').getAllKeys(range(id)))).map(([,key])=>key);
 const recording=(id,key)=>transaction(['recordings'],'readonly',tx=>tx.objectStore('recordings').get([id,key]));
 const changed=()=>document.dispatchEvent(new Event('narrators-changed'));
 async function restore(){
  const saved=await transaction(['narrators'],'readonly',tx=>tx.objectStore('narrators').getAll());
  personal.clear();
  for(const narrator of saved)personal.set(narrator.id,narrator);
 }
 async function save(narrator,record){
  await transaction(['narrators','recordings'],'readwrite',tx=>{
   tx.objectStore('narrators').put(narrator);
   tx.objectStore('recordings').put({...record,narrator:narrator.id});
  });
  personal.set(narrator.id,narrator);
 }
 async function remove(id){
  if(!personal.has(id))return;
  await transaction(['narrators','recordings'],'readwrite',tx=>{
   tx.objectStore('narrators').delete(id);
   tx.objectStore('recordings').delete(range(id));
  });
  personal.delete(id);
  changed();
 }
 return {list,get,keys,recording,restore,save,remove,changed};
}
