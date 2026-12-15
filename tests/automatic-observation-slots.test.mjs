import test from "node:test";
import assert from "node:assert/strict";
import {prepareAutomaticSlots,prepareScheduled} from "../src/analysis-quality.mjs";
import {readinessPreview} from "../evaluation/ai-bridge.mjs";
const rec=(id,observed,opts={})=>({record_id:id,observed_at:observed,recorded_at:observed,time_zone:"Asia/Tokyo",entry_type:"event",analysis_seen:false,region_id:null,condition:{overall:"normal",symptoms:[]},...opts});
test("AM/PM first eligible record, all extra observations retained, not scheduled",()=>{
 const r=[rec("a","2026-12-15T00:00:00Z"),rec("b","2026-12-15T01:00:00Z",{condition:{overall:"bad",symptoms:["頭痛"]}}),rec("c","2026-12-15T06:00:00Z"),rec("d","2026-12-14T00:00:00Z",{recorded_at:"2026-12-15T07:00:00Z"})];
 const before=JSON.stringify(r),a=prepareAutomaticSlots(r);assert.deepEqual(a.selected.map(x=>x.r.record_id),["a","c"]);assert.equal(a.excluded.supplemental,1);assert.equal(a.excluded.retrospective,1);assert.equal(prepareScheduled(r,{outcomeKind:"overall_bad"}).selected.length,0);assert.equal(JSON.stringify(r),before);
 assert.equal(prepareAutomaticSlots(r,{outcomeKind:"symptom"}).selected.length,0);
 assert.deepEqual(prepareAutomaticSlots([...r].reverse()).selected.map(x=>x.r.record_id),["a","c"]);
});
test("delay boundary, future, missing zone, legacy, revealed, ambiguous location",()=>{
 const r=[rec("a","2026-12-10T00:00:00Z",{recorded_at:"2026-12-10T00:30:00Z"}),rec("b","2026-12-11T00:00:00Z",{recorded_at:"2026-12-11T00:30:01Z"}),rec("c","2026-12-12T00:00:00Z",{recorded_at:"2026-12-11T23:59:00Z"}),rec("d","2026-12-13T00:00:00Z",{time_zone:null}),rec("e","2026-12-14T00:00:00Z",{entry_type:"scheduled"}),rec("f","2026-12-15T00:00:00Z",{analysis_seen:true}),rec("g","2026-12-16T00:00:00Z",{region_id:"tokyo"}),rec("h","2026-12-16T01:00:00Z",{region_id:"osaka"})];
 const a=prepareAutomaticSlots(r);assert.deepEqual(a.selected.map(x=>x.r.record_id),["a"]);assert.deepEqual(a.excluded,{legacy:1,invalid:1,retrospective:2,supplemental:0,unanswered:0,ambiguousZone:2,postReveal:1});
 const p=readinessPreview(r,"overall_automatic_counts");assert.equal(p.automatic_candidate_records,1);assert.equal(p.scheduled_records,1);assert.equal(p.display_allowed,false);assert.equal(p.packet_version,"0.2");
});
test("local dates and zones, explicit unknown blindness",()=>{const a=prepareAutomaticSlots([rec("a","2026-12-14T23:00:00Z"),rec("b","2026-12-15T03:00:00Z"),rec("c","2026-12-15T15:00:00Z",{analysis_seen:null})]);assert.deepEqual(a.selected.map(x=>[x.day,x.slot]),[["2026-12-15","am"],["2026-12-15","pm"]]);assert.equal(a.excluded.postReveal,1)});
