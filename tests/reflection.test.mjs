import test from "node:test";
import assert from "node:assert/strict";
import {canonicalZone,dayNumber,shiftDay,localDate,periodDays,detailPlan,validateReflection,validateReflections,samePeriodIds,snoozeUntilDate,recallCandidate} from "../evaluation/reflection-model.mjs";
import {validateRecord} from "../src/local-store.mjs";
import {prepareScheduled} from "../src/analysis-quality.mjs";
const now=Date.parse("2026-12-15T03:00:00Z"),zone="Asia/Tokyo";
const point=(d,z=zone)=>({record_id:"p-"+d,observed_at:d+"T03:00:00.000Z",entry_type:"scheduled",time_zone:z,condition:{overall:"good",symptoms:[]}});
const reflection=(extra={})=>({reflection_id:"r-1",created_at:"2026-12-15T02:00:00.000Z",updated_at:"2026-12-15T02:00:00.000Z",period_start_date:"2026-12-08",period_end_date:"2026-12-14",time_zone:zone,overall_impression:"variable",parts:[],memo:"",schema_version:"0.1",input_source:"synthetic",weather_viewed:null,...extra});
const candidate=(points,extra={})=>recallCandidate({pointRecords:points,reflections:[],now,timeZone:zone,zoneConfirmed:true,...extra});
test("calendar math uses actual dates, not 24-hour local elapsed time",()=>{
 assert.equal(shiftDay("2024-02-28",1),"2024-02-29");assert.equal(shiftDay("2024-02-29",1),"2024-03-01");
 assert.equal(shiftDay("2026-12-31",1),"2027-01-01");assert.equal(periodDays("2024-02-28","2024-03-01"),3);
 for(const d of ["2025-02-29","2026-04-31","2026-2-01","2026-00-01","2026-01-00",null])assert.throws(()=>dayNumber(d));
 assert.throws(()=>periodDays("2026-12-14","2026-12-01"));assert.throws(()=>periodDays("2026-12-01","2026-12-15"));
 assert.equal(localDate(Date.parse("2024-03-10T04:59:00Z"),"America/New_York"),"2024-03-09");
 assert.equal(localDate(Date.parse("2024-03-10T05:00:00Z"),"America/New_York"),"2024-03-10");
 assert.equal(localDate(Date.parse("2024-11-03T05:30:00Z"),"America/New_York"),"2024-11-03");
 assert.equal(localDate(Date.parse("2024-11-03T06:30:00Z"),"America/New_York"),"2024-11-03");
 assert.equal(localDate(Date.parse("2026-12-14T15:00:00Z"),zone),"2026-12-15");
 assert.throws(()=>canonicalZone("+09:00"));assert.throws(()=>canonicalZone("Mars/Olympus"));
});
test("detail plans are bounded, 3 days newest first, odd halves first longer",()=>{
 assert.deepEqual(detailPlan("2026-12-12","2026-12-14").map(p=>p.start_date),["2026-12-14","2026-12-13","2026-12-12"]);
 assert.deepEqual(detailPlan("2026-12-08","2026-12-14"),[{start_date:"2026-12-08",end_date:"2026-12-11"},{start_date:"2026-12-12",end_date:"2026-12-14"}]);
 assert.deepEqual(detailPlan("2026-12-11","2026-12-14"),[{start_date:"2026-12-11",end_date:"2026-12-12"},{start_date:"2026-12-13",end_date:"2026-12-14"}]);
 for(const start of ["2026-12-14","2026-12-13","2026-12-07","2026-12-01"])assert.deepEqual(detailPlan(start,"2026-12-14"),[]);
});
test("candidate gap boundaries, no demand for a first-time user, today excluded",()=>{
 for(const [date,kind,reason,days] of [["2026-12-14","none","short_gap"],["2026-12-12","none","short_gap"],["2026-12-11","offer",null,3],["2026-12-10","offer",null,4],["2026-12-07","offer",null,7],["2026-12-06","offer",null,8],["2026-11-30","offer",null,14],["2026-11-29","none","long_gap"]]){
  const x=candidate([point(date),point("2026-12-15")]);assert.equal(x.kind,kind,date);if(kind==="none")assert.equal(x.reason,reason);else assert.equal(x.days,days);
 }
 assert.equal(candidate([]).reason,"no_prior_point");assert.equal(candidate([point("2026-12-15")]).reason,"no_prior_point");
 const c=candidate([point("2026-12-07"),point("2026-12-04"),point("2026-12-11")]);assert.equal(c.period_start_date,"2026-12-12");assert.equal(c.period_end_date,"2026-12-14");
 assert.equal(c.detail,"daily");assert.equal(c.parts.length,3);
 assert.equal(candidate([point("2026-12-06")]).detail,"memo");
});
test("spring/fall DST, leap day and year crossing keep calendar ranges",()=>{
 const p=(observed_at,time_zone)=>({entry_type:"event",observed_at,time_zone});
 for(const [observed,instant,expected] of [["2024-03-07T14:00:00Z","2024-03-11T13:00:00Z","2024-03-08"],["2024-10-31T13:00:00Z","2024-11-04T14:00:00Z","2024-11-01"]]){
  const x=recallCandidate({pointRecords:[p(observed,"America/New_York")],reflections:[],now:Date.parse(instant),timeZone:"America/New_York",zoneConfirmed:true});
  assert.equal(x.days,3);assert.equal(x.period_start_date,expected);
 }
 const x=candidate([point("2026-12-28")],{now:Date.parse("2027-01-01T03:00:00Z")});assert.equal(x.days,3);assert.equal(x.period_end_date,"2026-12-31");
 const leap=candidate([point("2024-02-26")],{now:Date.parse("2024-03-01T03:00:00Z")});assert.equal(leap.days,3);assert.equal(leap.period_end_date,"2024-02-29");
});
test("existing reflections resolve the tail without manufacturing points",()=>{
 const p=point("2026-12-01"),r=reflection({period_start_date:"2026-12-02",period_end_date:"2026-12-10",overall_impression:"unknown"});
 const c=candidate([p],{reflections:[r]});assert.equal(c.days,4);assert.equal(c.period_start_date,"2026-12-11");
 assert.equal(candidate([p],{reflections:[reflection()]}).reason,"short_gap");
 assert.equal(candidate([],{reflections:[r]}).reason,"no_prior_point");
 const baseline=prepareScheduled([p],{outcomeKind:"overall_bad"});assert.equal(baseline.selected.length,1);
 assert.equal(prepareScheduled([p,r],{outcomeKind:"overall_bad"}).selected.length,1);assert.throws(()=>validateRecord(r));
 assert.equal(p.condition.overall,"good");assert.equal(r.overall_impression,"unknown");
});
test("snooze and timezone uncertainty never pressure the user",()=>{
 const p=point("2026-12-07");
 assert.equal(candidate([p],{enabled:false}).reason,"disabled");
 assert.equal(candidate([p],{zoneConfirmed:false}).reason,"zone_unconfirmed");
 assert.equal(candidate([point("2026-12-07",null)]).reason,"zone_ambiguous");
 assert.equal(candidate([p,point("2026-12-15","Europe/London")]).reason,"zone_ambiguous");
 assert.equal(candidate([point("2026-12-01","Europe/London"),p]).kind,"offer");
 assert.equal(candidate([p],{reflections:[reflection({time_zone:"Europe/London"})]}).reason,"zone_ambiguous");
 assert.equal(candidate([p],{timeZone:"bad"}).reason,"data_unavailable");
 assert.equal(candidate([p],{reflections:[{}]}).reason,"data_unavailable");
 assert.equal(snoozeUntilDate("2026-12-29"),"2027-01-05");
 assert.equal(candidate([p],{snoozeUntil:"2026-12-16"}).reason,"snoozed");
 assert.equal(candidate([p],{snoozeUntil:"2026-12-15"}).kind,"offer");
 assert.equal(candidate([p],{now:Date.parse("2026-12-16T03:00:00Z"),snoozeUntil:"2026-12-22"}).reason,"snoozed");
});
test("summary and unknown are explicit; details remain optional and independent",()=>{
 const r=reflection({parts:[{start_date:"2026-12-12",end_date:"2026-12-14",impression:"unknown"}]});
 const clean=validateReflection(r,{now});assert.deepEqual(clean,r);assert.notEqual(clean.parts,r.parts);
 assert.equal(clean.parts.length,1);assert.equal(clean.overall_impression,"variable");
 assert.equal(validateReflection(reflection({overall_impression:"unknown"}),{now}).overall_impression,"unknown");
 assert.deepEqual(validateReflection(reflection(),{now}).parts,[]);
 assert.equal(validateReflection(reflection({overall_impression:"bad",parts:[{start_date:"2026-12-08",end_date:"2026-12-11",impression:"good"}]})).overall_impression,"bad");
});
test("strict validator rejects fabricated precision, impossible dates, future and overlapping detail",()=>{
 const part={start_date:"2026-12-08",end_date:"2026-12-11",impression:"good"};
 for(const bad of [{overall_impression:null},{overall_impression:"__proto__"},{overall_impression:""},{observed_at:"2026-12-10T00:00:00Z"},{entry_type:"scheduled"},{region_id:"tokyo"},{period_end_date:"2026-12-15"},{period_start_date:"2026-11-30"},{time_zone:null},{period_start_date:"2026-11-31"},{parts:[part,part]},{parts:[{...part,end_date:"2026-12-12"}]},{parts:[{...part,impression:null}]},{parts:[{...part,hour:9}]},{schema_version:"9"},{memo:"a".repeat(1001)},{updated_at:"2026-12-14T00:00:00Z"},{updated_at:"2026-12-16T00:00:00Z"},{input_source:"ai"},{weather_viewed:"false"}])assert.throws(()=>validateReflection(reflection(bad),{now}),JSON.stringify(bad));
 assert.throws(()=>validateReflection(reflection({created_at:"2026-12-15T02:00:00+00:00"})));
 const x=reflection();delete x.overall_impression;assert.throws(()=>validateReflection(x));
 assert.throws(()=>validateReflections([reflection(),reflection()]));
});
test("same-period manual duplicates are reported, never merged or automatically overwritten",()=>{
 const r=reflection(),r2=reflection({reflection_id:"r-2",overall_impression:"good"}),r3=reflection({reflection_id:"r-3",period_start_date:"2026-12-09"});
 assert.equal(validateReflections([r,r2,r3]).length,3);
 assert.deepEqual(samePeriodIds([r,r2,r3],r),["r-1","r-2"]);
 assert.deepEqual(samePeriodIds([r,r2,r3],r,{excludeId:"r-1"}),["r-2"]);
 assert.deepEqual(samePeriodIds([r,r2,r3],{...r,time_zone:"Europe/London"}),[]);
});

test("R3c explicitly caches shared reflection model but keeps period data out of point analysis",async()=>{const {readFile}=await import("node:fs/promises");const sw=await readFile(new URL("../sw.js",import.meta.url),"utf8"),app=await readFile(new URL("../src/app.mjs",import.meta.url),"utf8");assert.ok(sw.includes("evaluation/reflection-model.mjs")&&app.includes("prepareScheduled(records")&&app.includes("prepareAutomaticSlots(records")&&!app.includes("prepareScheduled(reflections"));});
