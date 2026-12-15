// V1/V2 native store adapter for the ordinary synthetic evaluation app.
// Retain v1 until an explicitly confirmed reflection or v2 restore needs v2.
// No database version bump; old clients are fenced by the changed revision.
import {newId,validateContent,validateSnapshot,weatherTx} from "./local-store.mjs";
import {readForReview,prepareWrite,validateContentV2,validateSnapshotV2,exportBackupV2,importBackupForReview} from "../evaluation/reflection-storage-contract.mjs";
import {exportBackup} from "./local-store.mjs";
const DB="wwc-local-trial",STORE="state",KEY="snapshot",WEATHER="weather-v1";
const need=(ok,message)=>{if(!ok)throw Error(message)};
function normalized(r){
 if(r.kind==="empty")return null;
 const s=r.snapshot;
 if(!s.active)need(!s.content.records.length&&!s.content.receipts.length&&!s.content.reflections?.length&&s.content.defaultRegion==="","停止状態に記録が残っています。上書きしません。");
 return {revision:s.revision,active:s.active,version:r.kind==="v2"?2:1,content:r.kind==="v2"?s.content:{...s.content,reflections:[]}};
}
export function planUnifiedWrite(raw,expected,active,content,{now=Date.now(),allowMigration=false,forceV2=false,newRevision=newId()}={}){
 const review=readForReview(raw,{now}),old=normalized(review);
 need((old?.revision??null)===expected,"別の画面で更新されました。再読み込みしてください");
 need(typeof active==="boolean"&&/^[0-9a-f]{32}$/.test(newRevision)&&newRevision!==expected,"保存状態の版が不正です");
 const clean=validateContentV2(content,{now});
 need(active||(!clean.records.length&&!clean.reflections.length&&!clean.receipts.length&&clean.defaultRegion===""),"停止状態に記録を残せません");
 const upgrade=old?.version===2||forceV2||clean.reflections.length>0;
 if(upgrade){
  need(old?.version===2||allowMigration===true,"振り返りを含む新しい保存形式への変更を確認してください");
  return old?.version===2?prepareWrite(raw,{now,expectedRevision:expected,newRevision,active,content:clean}):validateSnapshotV2({snapshot_version:2,revision:newRevision,active,content:clean},{now});
 }
 const {reflections,...legacy}=clean;
 return validateSnapshot({revision:newRevision,active,content:validateContent(legacy)});
}
export function exportUnifiedBackup(content,version,{now=Date.now()}={}){
 if(version===2)return exportBackupV2(content,{now});
 need(!content.reflections.length,"振り返りを含む記録は新しいバックアップ形式が必要です");
 const {reflections,...legacy}=content;const raw=exportBackup(legacy);
 need(new TextEncoder().encode(raw).length<=2000000,"バックアップは2MB以下にしてください");
 return raw;
}
export const importUnifiedBackup=importBackupForReview;
export function openUnifiedStore({now=()=>Date.now()}={}){
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(Error("端末内保存を利用できません"));return}
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
  req.onerror=()=>reject(Error("端末内保存を開けません"));req.onblocked=()=>reject(Error("別のタブを閉じてください"));
  req.onsuccess=()=>{
   const db=req.result;db.onversionchange=()=>db.close();
   function tx(mode,work){return new Promise((ok,no)=>{
    let tr;try{tr=db.transaction(STORE,mode)}catch(e){no(e);return}
    const s=tr.objectStore(STORE),q=s.get(KEY);let result,reason;
    q.onsuccess=()=>{try{result=work(q.result,s)}catch(e){reason=e;tr.abort()}};
    tr.oncomplete=()=>ok(result);tr.onabort=()=>no(reason||tr.error||Error("端末内保存に失敗しました"));tr.onerror=()=>{};
   })}
   resolve({
    read:()=>tx("readonly",raw=>normalized(readForReview(raw,{now:now()}))),
    write:(expected,active,content,options={})=>tx("readwrite",(raw,s)=>{
     const next=planUnifiedWrite(raw,expected,active,content,{...options,now:now()});s.put(next,KEY);if(!active)s.delete(WEATHER);return normalized(readForReview(next,{now:now()}))
    }),
    readWeather:expected=>weatherTx(db,expected),
    clearWeather:expected=>weatherTx(db,expected,{clear:true,next:null}),
    writeWeather(expected,weatherRevision,snapshot){return legacyWeatherWrite(db,expected,weatherRevision,snapshot)},
    close:()=>db.close()
   })
  }
 })
}
import {validateWeatherSnapshot} from "./weather-sync.mjs";
function legacyWeatherWrite(db,expected,weatherRevision,snapshot){const next=snapshot===null?null:{revision:newId(),snapshot:validateWeatherSnapshot(snapshot)};return weatherTx(db,expected,{weatherRevision,next})}
