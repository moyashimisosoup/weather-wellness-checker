import test from "node:test";
import assert from "node:assert/strict";
import {reflectionTimeline,WINDOWS} from "../evaluation/reflection-timeline.mjs";
import {prepareReflectionDraft,confirmReflectionDraft,syntheticExample} from "../evaluation/reflection-draft.mjs";
const now=Date.parse("2026-12-15T03:00:00Z"),at=new Date(now).toISOString();
const ref=(id,changes={})=>({reflection_id:id,created_at:at,updated_at:at,period_start_date:"2026-12-08",period_end_date:"2026-12-14",time_zone:"Asia/Tokyo",overall_impression:"variable",parts:[{start_date:"2026-12-08",end_date:"2026-12-11",impression:"normal"}],memo:"",schema_version:"0.1",input_source:"synthetic",weather_viewed:null,...changes});
const point={record_id:"p",observed_at:"2026-12-14T15:30:00Z",time_zone:"Asia/Tokyo",condition:{overall:"good"}};
test("bands clip without converting to points, overlap lanes and explicit detail gaps",()=>{
 const r=[ref("a"),ref("b"),ref("c",{time_zone:"Europe/London"})];
 const t=reflectionTimeline([point],r,{end:"2026-12-15",days:7,now});
 assert.equal(t.start,"2026-12-09");assert.equal(t.bands.length,2);assert.equal(t.lanes,2);assert.equal(t.outsideZone,1);
 assert.deepEqual(t.bands.map(x=>[x.offset,x.length,x.clippedLeft,x.clippedRight,x.lane]),[[0,6,true,false,0],[0,6,true,false,1]]);
 assert.equal(t.bands[0].parts[0].length,3);assert.equal(t.dots.length,1);assert.equal(t.dots[0].date,"2026-12-15");
 for(const days of WINDOWS)assert.equal(reflectionTimeline([point],r,{end:"2026-12-15",days,now}).dots.length,1);
 const right=reflectionTimeline([],r,{end:"2026-12-10",days:3,now});assert.equal(right.bands[0].clippedRight,true);assert.equal(right.dots.length,0);
});
test("Muse candidate is bounded, strict and explicit; no generated fields accepted",async()=>{
 const x=syntheticExample(),opts={now,revision:"a",clock:1000},raw=JSON.stringify(x);
 const d=await prepareReflectionDraft(raw,opts);
 assert.equal(d.status,"ready_for_review");assert.equal(d.expires,301000);assert.match(d.key,/^[a-f0-9]{64}$/);
 const content={records:[point],reflections:[]};
 const saved=confirmReflectionDraft(d,content,{...opts,clock:2000});assert.equal(saved.content.records.length,1);assert.equal(saved.content.reflections.length,1);assert.equal(content.reflections.length,0);
 assert.equal(confirmReflectionDraft(d,saved.content,{...opts,clock:2000}).duplicate,true);
 assert.equal(confirmReflectionDraft(d,content,{...opts,clock:2000,receiptKeys:[d.key]}).exists,false);
 assert.throws(()=>confirmReflectionDraft(d,content,{...opts,revision:"b"}),/期限/);assert.throws(()=>confirmReflectionDraft(d,content,{...opts,clock:301000}),/期限/);
 assert.equal((await prepareReflectionDraft(JSON.stringify({...x,payload:{...x.payload,overall_impression:null}}),opts)).status,"needs_review");
 for(const patch of [{memo:"x"},{time_zone:"UTC"},{period_end_date:"2026-12-15"},{reflection_id:"x"},{parts:[{start_date:"2026-12-08",end_date:"2026-12-08",impression:"good"}]}])await assert.rejects(prepareReflectionDraft(JSON.stringify({...x,payload:{...x.payload,...patch}}),opts));
 await assert.rejects(prepareReflectionDraft(raw.replace('"memo":""','"memo":"","memo":""'),opts));
});
