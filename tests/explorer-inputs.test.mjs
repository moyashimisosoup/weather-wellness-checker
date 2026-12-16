import test from "node:test";
import assert from "node:assert/strict";
import {calendarStart,calendarFloor,calendarShift,ordinaryInputs,sampleInputs,D,H} from "../src/explorer-inputs.mjs";
test("civil day boundaries and DST are not treated as fixed 24-hour calendar days",()=>{
 assert.equal(calendarStart("2026-12-16","Asia/Tokyo"),Date.parse("2026-12-15T15:00:00Z"));
 const spring=calendarStart("2026-03-08","America/New_York"),fall=calendarStart("2026-11-01","America/New_York");
 assert.equal(calendarShift(spring,1,"America/New_York")-spring,23*H);
 assert.equal(calendarShift(fall,1,"America/New_York")-fall,25*H);
 assert.equal(calendarFloor(spring+5*H,"America/New_York"),spring);
 assert.throws(()=>calendarStart("2026-02-30","Asia/Tokyo"));
});
test("ordinary projection has no weather, preserves exact observations and independent period impressions",()=>{
 const point={observed_at:"2026-12-15T03:05:00Z",time_zone:"Asia/Tokyo",condition:{overall:"bad",symptoms:["頭痛"],severity:2,factors:["睡眠不足"],factors_absent:[],memo:"架空記録"}};
 const old={...point,observed_at:"2024-01-02T00:00:00Z",condition:{...point.condition,overall:null}};
 const period={period_start_date:"2026-12-08",period_end_date:"2026-12-14",time_zone:"Asia/Tokyo",overall_impression:"variable",parts:[{start_date:"2026-12-08",end_date:"2026-12-11",impression:"normal"}],memo:"架空の期間"};
 const records=[point,old],periods=[period,{...period,time_zone:"Europe/London"}],before=JSON.stringify([records,periods]);
 const a=ordinaryInputs(records,periods,{now:Date.parse("2026-12-16T02:00:00Z"),zone:"Asia/Tokyo",weather:[{pressure:999}]});
 assert.equal(a.end,Date.parse("2026-12-16T15:00:00Z"));assert.equal(a.start,Date.parse("2024-01-01T15:00:00Z"));assert.equal(a.records.length,2);assert.equal(a.records[0].rating,"unknown");assert.equal(a.records[1].at,Date.parse(point.observed_at));assert.equal(a.records[1].memo,"架空記録");
 assert.equal(a.reflections.length,1);assert.equal(a.reflections[0].end-a.reflections[0].start,7*D);assert.equal(a.reflections[0].parts[0].end-a.reflections[0].parts[0].start,4*D);assert.equal(a.outsideZone,1);assert.deepEqual(a.weather,[]);assert.equal(JSON.stringify([records,periods]),before);
 const sample=sampleInputs();assert.equal(sample.weather.length,365*24);assert.ok(sample.weather.some(w=>w.pressure===null));assert.ok(!JSON.stringify(sample).includes("架空記録"));assert.notEqual(sample.records,a.records);
});
