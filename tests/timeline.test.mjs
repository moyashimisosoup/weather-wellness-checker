import test from "node:test";import assert from "node:assert/strict";import {HOUR,DAY,projectTimeline,previewData,ratingOf,weatherLabel} from "../src/timeline.mjs";import {SOURCE,MODEL} from "../src/weather.mjs";
const start=Date.UTC(2024,0,1),end=start+DAY,opts={start,end,regionId:"tokyo"};
const row=(i,pressure=1010,more={})=>({at:new Date(start+i*HOUR).toISOString(),region_id:"tokyo",source:SOURCE,model:MODEL,pressure_msl:pressure,weather_code:0,...more});
const rec=(i,overall,region_id="tokyo")=>({observed_at:new Date(start+i*HOUR).toISOString(),region_id,condition:{overall,symptoms:[]}});
test("weather time gaps split segments, no invented readings or mixed-region data",()=>{const d=projectTimeline([rec(0,"good"),rec(1,null),rec(2,"bad","osaka")],[row(0),row(1,1012),row(2,null),row(3,1014),row(4,999,{region_id:"osaka"}),row(5,999,{model:"other"})],opts);assert.equal(d.hours.length,24);assert.deepEqual(d.segments.map(s=>s.length),[2,1]);assert.equal(d.covered,3);assert.deepEqual(d.counts,{good:1,normal:0,bad:0,unknown:1});assert.equal(d.hours[2].pressure,null);assert.equal(d.hours[4].weather,"未取得");assert.throws(()=>projectTimeline([], [row(0),row(0)],opts))});
test("record-only mode never accepts weather; end exclusive and valid range",()=>{const d=projectTimeline([rec(0,"normal"),rec(23,"bad"),rec(24,"good")],[row(0)],{start,end});assert.equal(d.covered,0);assert.equal(d.observations.length,2);assert.equal(d.counts.normal,1);assert.equal(d.counts.bad,1);assert.throws(()=>projectTimeline([],[],{start,end:start+8*DAY}));assert.equal(ratingOf(rec(1,"__proto__")),"unknown")});
test("fixed synthetic preview is deterministic, finite and independent of records",()=>{const a=previewData(7);assert.deepEqual(a,previewData(7));assert.equal(a.hours.length,168);assert.equal(a.covered,163);assert.equal(a.segments.length,2);assert.equal(a.observations.length,14);assert.ok(a.high>a.low);assert.equal(previewData(1).hours.length,24);assert.throws(()=>previewData(2));assert.equal(weatherLabel(95),"雷");assert.equal(weatherLabel(null),"未取得")});

test("fixed public pilot never uses user records and does not mix weather regions",async()=>{
 const {publicPilotData,PILOT_REGION,PILOT_START}=await import("../src/timeline.mjs");
 const {SOURCE,MODEL}=await import("../src/weather.mjs");
 const at=PILOT_START+"T00:00:00.000Z";
 const x=publicPilotData([{at,region_id:PILOT_REGION,source:SOURCE,model:MODEL,pressure_msl:1010,weather_code:0},{at,region_id:"tokyo",source:SOURCE,model:MODEL,pressure_msl:999,weather_code:3}],7);
 assert.equal(x.covered,1);assert.equal(x.hours[0].pressure,1010);assert.equal(x.observations.length,14);assert.equal(publicPilotData([],1).observations.length,2);assert.throws(()=>publicPilotData([],2));
});

test("hour selection snaps and clamps; missing values stay unknown independently",async()=>{
 const {hourIndexAtFraction}=await import("../src/timeline.mjs");
 assert.equal(hourIndexAtFraction(24,0),0);assert.equal(hourIndexAtFraction(24,.51),12);assert.equal(hourIndexAtFraction(24,1),23);assert.equal(hourIndexAtFraction(24,-1),0);assert.throws(()=>hourIndexAtFraction(0,.5));
 const d=projectTimeline([], [row(0,1010,{temperature_2m:-2.3,relative_humidity_2m:0,precipitation:0}),row(1,null,{temperature_2m:4})],opts);
 assert.equal(d.hours[0].temperature,-2.3);assert.equal(d.hours[0].humidity,0);assert.equal(d.hours[0].precipitation,0);assert.equal(d.hours[1].pressure,null);assert.equal(d.hours[1].temperature,4);assert.equal(d.hours[2].temperature,null);
 assert.equal(previewData(7).hours[104].temperature,null);
});

test("long overview counts every observation, keeps missing pressure and partial windows",async()=>{
 const {overviewTimeline,longPreviewData,pressureDelta}=await import("../src/timeline.mjs");
 const p=longPreviewData(365);const bins=overviewTimeline(p.records,p.weather,{start:p.start,end:p.end,regionId:p.regionId});
 assert.equal(bins.length,53);assert.equal(bins[0].expected,24);assert.equal(bins.reduce((n,b)=>n+b.expected,0),365*24);
 assert.equal(bins.reduce((n,b)=>n+Object.values(b.counts).reduce((a,x)=>a+x,0),0),p.records.length);
 assert.equal(bins.reduce((n,b)=>n+b.covered,0),365*24-5);
 assert.deepEqual(longPreviewData(30).records,p.records.filter(r=>Date.parse(r.observed_at)>=p.end-30*DAY));
 const no=overviewTimeline([],[],{start:p.end-30*DAY,end:p.end,stepDays:1});assert.equal(no.length,30);assert.ok(no.every(b=>b.mean===null&&b.covered===0));
 const data=previewData(7);assert.equal(pressureDelta(data.hours,24,24),data.hours[24].pressure-data.hours[0].pressure);assert.equal(pressureDelta(data.hours,104,6),null);assert.equal(pressureDelta(data.hours,0,6),null);
});
