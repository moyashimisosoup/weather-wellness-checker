// R3a: pure evaluation contract. Not imported by the live app or service worker.
// Caller supplies explicit now, expected revision and new revision. No IndexedDB or I/O.
import {validateContent,validateSnapshot,importBackup} from "../src/local-store.mjs";
import {validateReflections} from "./reflection-model.mjs";
const need=(v,m)=>{if(!v)throw Error(m)};
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const rev=x=>typeof x==="string"&&/^[0-9a-f]{32}$/.test(x);
const checkNow=now=>need(Number.isSafeInteger(now)&&Number.isFinite(new Date(now).getTime()),"検証日時を確認してください");
export const BACKUP_MAX_BYTES=2000000;
export const emptyR3=()=>({records:[],defaultRegion:"",receipts:[],reflections:[]});
export function validateContentV2(x,{now}={}){
 checkNow(now);
 need(exact(x,["records","defaultRegion","receipts","reflections"]),"期間記録を含む保存形式が不正です");
 const {records,defaultRegion,receipts}=validateContent({records:x.records,defaultRegion:x.defaultRegion,receipts:x.receipts});
 const reflections=validateReflections(x.reflections,{now});
 const ids=new Set(records.map(r=>r.record_id));
 need(reflections.every(r=>!ids.has(r.reflection_id)),"時点記録と振り返りのIDが重複しています");
 return {records,defaultRegion,receipts,reflections};
}
export function validateSnapshotV2(x,{now}={}){
 checkNow(now);
 need(exact(x,["snapshot_version","revision","active","content"])&&x.snapshot_version===2&&rev(x.revision)&&typeof x.active==="boolean","保存状態の版・形式が不正です");
 const content=validateContentV2(x.content,{now});
 if(!x.active)need(!content.records.length&&!content.reflections.length&&!content.receipts.length&&content.defaultRegion==="","停止状態に保存内容を残せません");
 return {snapshot_version:2,revision:x.revision,active:x.active,content};
}
// Read v1 without changing it. Explicit migration only, in a later transaction.
export function readForReview(raw,{now}={}){
 checkNow(now);
 if(raw===null||raw===undefined)return {kind:"empty",snapshot:null};
 if(Object.hasOwn(raw,"snapshot_version"))return {kind:"v2",snapshot:validateSnapshotV2(raw,{now})};
 return {kind:"v1",snapshot:validateSnapshot(raw)};
}
function nextRevision(current,expected,next){
 need(expected===null||rev(expected),"比較する版が不正です");
 need((current?.revision??null)===expected,"別の画面で更新されました。再読み込みしてください");
 need(rev(next)&&next!==expected,"新しい版が不正です");
}
// Explicit conversion; the same old revision cannot be reused by stale tabs.
export function prepareMigration(raw,{now,expectedRevision,newRevision,confirmed=false}={}){
 need(confirmed===true,"移行内容を確認してください");
 const r=readForReview(raw,{now});
 need(r.kind==="v1"||r.kind==="empty","移行済みの保存状態です");
 nextRevision(r.snapshot,expectedRevision,newRevision);
 const old=r.snapshot;
 // Never silently discard an anomalous inactive legacy snapshot.
 const content=old?{...old.content,reflections:[]}:emptyR3();
 return validateSnapshotV2({snapshot_version:2,revision:newRevision,active:old?.active??false,content},{now});
}
// This operation must be run inside the eventual native readwrite transaction.
// It refuses a corrupt current snapshot even when its revision happens to match.
export function prepareWrite(raw,{now,expectedRevision,newRevision,active,content}={}){
 const current=validateSnapshotV2(raw,{now});
 nextRevision(current,expectedRevision,newRevision);
 return validateSnapshotV2({snapshot_version:2,revision:newRevision,active,content},{now});
}
export function prepareClear(raw,{now,expectedRevision,newRevision,confirmed=false}={}){
 need(confirmed===true,"全消去を確認してください");
 return {snapshot:prepareWrite(raw,{now,expectedRevision,newRevision,active:false,content:emptyR3()}),deleteWeatherCache:true,deleteRecallPreferences:true};
}
function limit(raw){need(typeof raw==="string"&&new TextEncoder().encode(raw).length<=BACKUP_MAX_BYTES,"バックアップは2MB以下にしてください")}
export function exportBackupV2(content,{now}={}){
 const raw=JSON.stringify({format:"wwc.local-trial.backup",version:2,content:validateContentV2(content,{now})},null,2);
 limit(raw);return raw;
}
export function importBackupForReview(raw,{now}={}){
 checkNow(now);limit(raw);
 const data=JSON.parse(raw);
 need(exact(data,["format","version","content"])&&data.format==="wwc.local-trial.backup","バックアップ形式が違います");
 if(data.version===1)return {sourceVersion:1,content:validateContentV2({...importBackup(raw),reflections:[]},{now})};
 need(data.version===2,"バックアップの版が違います");
 return {sourceVersion:2,content:validateContentV2(data.content,{now})};
}
// Restore preview and explicit replacement are separate; no merge or guessed IDs.
export function prepareRestore(raw,backup,{now,expectedRevision,newRevision,confirmed=false}={}){
 need(confirmed===true,"復元内容を確認してください");
 const incoming=importBackupForReview(backup,{now});
 return {snapshot:prepareWrite(raw,{now,expectedRevision,newRevision,active:true,content:incoming.content}),sourceVersion:incoming.sourceVersion,deleteWeatherCache:true,deleteRecallPreferences:true};
}
