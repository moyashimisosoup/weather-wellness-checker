// R3b: isolated synthetic trial database, never opens the production database.
import {newId,validateSnapshot} from "../src/local-store.mjs";
import {readForReview,prepareMigration,prepareWrite,prepareClear,prepareRestore} from "./reflection-storage-contract.mjs";
import {confirmReflectionDraft} from "./reflection-draft.mjs";
export const EVAL_DB="wwc-reflection-evaluation-r3";
const STORE="state",KEY="snapshot",WEATHER="weather-v1",PREFS="recall-preferences",AI_RECEIPTS="reflection-receipts-v1";
export function openEvaluationStore({now=()=>Date.now()}={}){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(EVAL_DB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
  req.onerror=()=>reject(Error("評価用保存を開けません"));
  req.onblocked=()=>reject(Error("他の評価画面を閉じてください"));
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();
   function tx(mode,work){
    return new Promise((ok,no)=>{let tr;try{tr=db.transaction(STORE,mode)}catch(e){no(e);return}
     const s=tr.objectStore(STORE),q=s.get(KEY);let result,reason;
     q.onsuccess=()=>{try{result=work(q.result,s)}catch(e){reason=e;tr.abort()}};
     tr.oncomplete=()=>ok(result);tr.onabort=()=>no(reason||tr.error||Error("評価用保存に失敗しました"));tr.onerror=()=>{};
    })
   }
   function write(fn,expectedRevision,extra={}){
    return tx("readwrite",(raw,s)=>{const opts={...extra,now:now(),expectedRevision,newRevision:newId()},result=fn(raw,opts),snapshot=result.snapshot??result;s.put(snapshot,KEY);if(result.deleteWeatherCache)s.delete(WEATHER);if(result.deleteRecallPreferences){s.delete(PREFS);s.delete(AI_RECEIPTS)}return snapshot})
   }
   resolve({
    read:()=>tx("readonly",raw=>readForReview(raw,{now:now()})),
    migrate:(expectedRevision,confirmed)=>write(prepareMigration,expectedRevision,{confirmed}),
    save:(expectedRevision,content)=>write(prepareWrite,expectedRevision,{active:true,content}),
    clear:(expectedRevision,confirmed)=>write(prepareClear,expectedRevision,{confirmed}),
    restore:(expectedRevision,backup,confirmed)=>write((raw,opts)=>prepareRestore(raw,backup,opts),expectedRevision,{confirmed}),
    commitDraft(expectedRevision,draft,clock=Date.now()){
     return new Promise((ok,no)=>{
      const tr=db.transaction(STORE,"readwrite"),s=tr.objectStore(STORE),q=s.get(KEY),k=s.get(AI_RECEIPTS);let result,reason;
      k.onsuccess=()=>{try{
       const current=readForReview(q.result,{now:now()});if(current.kind!=="v2"||!current.snapshot.active||current.snapshot.revision!==expectedRevision)throw Error("別の画面で更新されました。再読み込みしてください");
       const keys=k.result??[];if(!Array.isArray(keys)||keys.length>10000||keys.some(x=>typeof x!=="string"||!/^[a-f0-9]{64}$/.test(x))||new Set(keys).size!==keys.length)throw Error("受領記録が不正です");
       const r=confirmReflectionDraft(draft,current.snapshot.content,{revision:expectedRevision,now:now(),clock,receiptKeys:keys});
       if(r.duplicate){result={...r,snapshot:current.snapshot};return}
       if(keys.length>=10000)throw Error("受領記録の上限です");
       const snapshot=prepareWrite(q.result,{now:now(),expectedRevision,newRevision:newId(),active:true,content:r.content});s.put(snapshot,KEY);s.put([...keys,draft.key],AI_RECEIPTS);result={...r,snapshot};
      }catch(e){reason=e;tr.abort()}};
      tr.oncomplete=()=>ok(result);tr.onabort=()=>no(reason||tr.error||Error("評価用保存に失敗しました"));tr.onerror=()=>{};
     })
    },
    // Seed only an empty isolated DB; never overwrite an existing trial.
    seedLegacy:(content)=>tx("readwrite",(raw,s)=>{if(raw!==undefined)throw Error("評価用DBは空ではありません");const v=validateSnapshot({revision:newId(),active:true,content});s.put(v,KEY);return v}),
    close:()=>db.close()
   })
  }
 })
}
