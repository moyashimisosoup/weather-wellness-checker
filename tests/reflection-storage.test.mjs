import test from "node:test";
import assert from "node:assert/strict";
import {makeRecord} from "../src/model.mjs";
import {validateSnapshot,exportBackup,importBackup} from "../src/local-store.mjs";
import {emptyR3,validateContentV2,validateSnapshotV2,readForReview,prepareMigration,prepareWrite,prepareClear,exportBackupV2,importBackupForReview,prepareRestore,BACKUP_MAX_BYTES} from "../evaluation/reflection-storage-contract.mjs";
const now=Date.parse("2026-12-15T03:00:00Z"),at=new Date(now).toISOString(),a="a".repeat(32),b="b".repeat(32),c="c".repeat(32);
const point={...makeRecord({id:"point-1",observed:"2026-12-07T23:00:00Z",recorded:at,updated:at,entryType:"event",regionId:"tokyo",timeZone:"Asia/Tokyo",selected:[],severity:null,overall:"normal",factors:[],factorsAbsent:[],memo:"架空"}),input_source:"synthetic"};
const row={reflection_id:"period-1",created_at:at,updated_at:at,period_start_date:"2026-12-09",period_end_date:"2026-12-14",time_zone:"Asia/Tokyo",overall_impression:"variable",parts:[{start_date:"2026-12-09",end_date:"2026-12-11",impression:"unknown"}],memo:"架空",schema_version:"0.1",input_source:"synthetic",weather_viewed:null};
const legacy=()=>({revision:a,active:true,content:{records:[point],defaultRegion:"tokyo",receipts:[{key:"e".repeat(64),record_id:"deleted-point"}]}});
const upgrade=()=>prepareMigration(legacy(),{now,expectedRevision:a,newRevision:b,confirmed:true});
const withPeriod=()=>prepareWrite(upgrade(),{now,expectedRevision:b,newRevision:c,active:true,content:{...upgrade().content,reflections:[row]}});
test("review is read-only; v1 migration preserves normalized point/region/receipt data and adds no inferred periods",()=>{
 const old=legacy(),before=JSON.stringify(old);
 assert.equal(readForReview(old,{now}).kind,"v1");assert.equal(JSON.stringify(old),before);
 assert.throws(()=>prepareMigration(old,{now,expectedRevision:a,newRevision:b}),/確認/);
 const migrated=upgrade();assert.equal(migrated.snapshot_version,2);assert.equal(migrated.revision,b);
 assert.deepEqual(migrated.content,{...validateSnapshot(old).content,reflections:[]});
 assert.equal(JSON.stringify(old),before);
 // actual previous validator rejects new version AND added field.
 assert.throws(()=>validateSnapshot(migrated));assert.throws(()=>validateSnapshot({revision:b,active:true,content:migrated.content}));
});
test("empty migration, stale revision, duplicate migration and corrupt legacy data",()=>{
 assert.deepEqual(prepareMigration(null,{now,expectedRevision:null,newRevision:b,confirmed:true}),{snapshot_version:2,revision:b,active:false,content:emptyR3()});
 assert.throws(()=>prepareMigration(legacy(),{now,expectedRevision:c,newRevision:b,confirmed:true}),/別の画面/);
 assert.throws(()=>prepareMigration(legacy(),{now,expectedRevision:a,newRevision:a,confirmed:true}),/新しい版/);
 assert.throws(()=>prepareMigration(upgrade(),{now,expectedRevision:b,newRevision:c,confirmed:true}),/移行済み/);
 assert.throws(()=>prepareMigration({...legacy(),active:false},{now,expectedRevision:a,newRevision:b,confirmed:true}),/停止状態/);
 assert.throws(()=>readForReview({...legacy(),content:null},{now}));
 assert.throws(()=>readForReview({...upgrade(),snapshot_version:3},{now}));
});
test("separate period content: no point expansion, strict fields, duplicate and future refusal",()=>{
 const saved=withPeriod();assert.equal(saved.content.records.length,1);assert.deepEqual(saved.content.reflections,[row]);
 assert.equal(saved.content.receipts.length,1);assert.equal(readForReview(saved,{now}).kind,"v2");
 for(const r of [{...row,reflection_id:"point-1"},{...row,observed_at:at},{...row,updated_at:"2026-12-16T00:00:00Z"},{...row,parts:[{start_date:"2026-12-09",end_date:"2026-12-09",impression:"good"}]}])assert.throws(()=>validateContentV2({...saved.content,reflections:[r]},{now}));
 assert.throws(()=>validateContentV2({...saved.content,reflections:[row,row]},{now}));
 assert.throws(()=>validateContentV2({...saved.content,snoozeUntil:"2026-12-22"},{now}));
 assert.throws(()=>validateContentV2(saved.content));
});
test("write CAS rejects stale and corrupt current data without modifying either input",()=>{
 const old=withPeriod(),before=JSON.stringify(old),content={...old.content,reflections:[]};
 assert.throws(()=>prepareWrite(old,{now,expectedRevision:b,newRevision:a,active:true,content}),/別の画面/);
 assert.throws(()=>prepareWrite({...old,content:{...old.content,reflections:[null]}},{now,expectedRevision:c,newRevision:a,active:true,content}));
 assert.equal(JSON.stringify(old),before);
 assert.deepEqual(prepareWrite(old,{now,expectedRevision:c,newRevision:a,active:true,content}).content,content);
});
test("v1 backups restore into separate v2 period array; v2 roundtrip and old reader rejects it",()=>{
 const v1=exportBackup(legacy().content),restored=importBackupForReview(v1,{now});
 assert.equal(restored.sourceVersion,1);assert.deepEqual(restored.content,{...importBackup(v1),reflections:[]});
 const v2=exportBackupV2(withPeriod().content,{now});assert.equal(JSON.parse(v2).version,2);
 assert.deepEqual(importBackupForReview(v2,{now}),{sourceVersion:2,content:withPeriod().content});
 assert.throws(()=>importBackup(v2));assert.throws(()=>importBackupForReview(v2.replace('"version": 2','"version": 3'),{now}));
 assert.throws(()=>importBackupForReview(v2.replace('"reflections":','"periods":'),{now}));
 assert.throws(()=>importBackupForReview(" ".repeat(BACKUP_MAX_BYTES+1),{now}));
});
test("export cannot produce a backup which exceeds import byte limit",()=>{
 const rows=Array.from({length:720},(_,i)=>({...row,reflection_id:"period-"+i,memo:"あ".repeat(1000)}));
 assert.throws(()=>exportBackupV2({...upgrade().content,reflections:rows},{now}),/2MB/);
});
test("restore is explicit replacement and clear requests all cache/preference cleanup",()=>{
 const current=withPeriod(),before=JSON.stringify(current),raw=exportBackup(legacy().content);
 assert.throws(()=>prepareRestore(current,raw,{now,expectedRevision:c,newRevision:a}),/確認/);
 assert.throws(()=>prepareRestore(current,raw,{now,expectedRevision:b,newRevision:a,confirmed:true}),/別の画面/);
 const restored=prepareRestore(current,raw,{now,expectedRevision:c,newRevision:a,confirmed:true});
 assert.equal(restored.sourceVersion,1);assert.equal(restored.snapshot.content.reflections.length,0);assert.equal(restored.deleteWeatherCache,true);assert.equal(restored.deleteRecallPreferences,true);
 assert.throws(()=>prepareClear(current,{now,expectedRevision:c,newRevision:b}),/確認/);
 const clear=prepareClear(current,{now,expectedRevision:c,newRevision:b,confirmed:true});
 assert.deepEqual(clear,{snapshot:{snapshot_version:2,revision:b,active:false,content:emptyR3()},deleteWeatherCache:true,deleteRecallPreferences:true});
 assert.equal(JSON.stringify(current),before);
});
