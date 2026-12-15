import test from "node:test";
import assert from "node:assert/strict";
import {planUnifiedWrite,exportUnifiedBackup,importUnifiedBackup} from "../src/unified-store.mjs";
import {makeRecord} from "../src/model.mjs";
import {validateSnapshot,importBackup} from "../src/local-store.mjs";
const now=Date.parse("2026-12-15T03:00:00Z"),at=new Date(now).toISOString(),a="a".repeat(32),b="b".repeat(32),c="c".repeat(32);
const point={...makeRecord({id:"p",observed:"2026-12-08T03:00:00Z",recorded:at,updated:at,entryType:"event",selected:[],severity:null,overall:"normal",factors:[],memo:"",timeZone:"Asia/Tokyo"}),input_source:"synthetic"};
const content={records:[point],receipts:[],defaultRegion:"",reflections:[]};
const row={reflection_id:"r",created_at:at,updated_at:at,period_start_date:"2026-12-09",period_end_date:"2026-12-14",time_zone:"Asia/Tokyo",overall_impression:"variable",parts:[],memo:"",schema_version:"0.1",input_source:"synthetic",weather_viewed:null};
const v1=()=>planUnifiedWrite(null,null,true,content,{now,newRevision:a});
test("ordinary writes preserve v1; migration is explicit, v2 old-reader refusal and CAS",()=>{
 const old=v1();assert.equal(old.snapshot_version,undefined);assert.deepEqual(validateSnapshot(old),old);
 const next={...content,reflections:[row]};assert.throws(()=>planUnifiedWrite(old,a,true,next,{now,newRevision:b}),/確認/);
 const migrated=planUnifiedWrite(old,a,true,next,{now,newRevision:b,allowMigration:true});assert.equal(migrated.snapshot_version,2);assert.deepEqual(migrated.content,next);
 assert.throws(()=>validateSnapshot(migrated));assert.throws(()=>planUnifiedWrite(migrated,a,true,content,{now,newRevision:c}),/別の画面/);
 assert.equal(planUnifiedWrite(migrated,b,true,content,{now,newRevision:c}).snapshot_version,2);
 const empty={records:[],reflections:[],receipts:[],defaultRegion:""};
 const clear=planUnifiedWrite(migrated,b,false,empty,{now,newRevision:c});assert.equal(clear.active,false);assert.equal(clear.snapshot_version,2);
 assert.throws(()=>planUnifiedWrite({...old,active:false},a,true,content,{now,newRevision:b}),/停止状態/);
 assert.throws(()=>planUnifiedWrite({...old,content:null},a,true,content,{now,newRevision:b}));
});
test("old and new backup formats, explicit version choice, point preservation",()=>{
 const v=exportUnifiedBackup(content,1,{now});assert.equal(JSON.parse(v).version,1);assert.deepEqual(importBackup(v),v1().content);
 assert.deepEqual(importUnifiedBackup(v,{now}).content,content);
 const next={...content,reflections:[row]},raw=exportUnifiedBackup(next,2,{now});assert.equal(JSON.parse(raw).version,2);assert.deepEqual(importUnifiedBackup(raw,{now}).content,next);
 assert.throws(()=>exportUnifiedBackup(next,1,{now}));assert.throws(()=>importBackup(raw));
 assert.throws(()=>planUnifiedWrite(v1(),a,true,content,{now,newRevision:b,forceV2:true}),/確認/);
 assert.equal(planUnifiedWrite(v1(),a,true,content,{now,newRevision:b,forceV2:true,allowMigration:true}).snapshot_version,2);
});
