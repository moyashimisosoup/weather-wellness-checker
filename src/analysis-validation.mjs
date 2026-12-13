// Internal research evaluation only. No weather result is displayed or exported.
import {POLICY,prepareScheduled,qualityReport,factorState,observationOutcome,validateOutcomeSelection} from "./analysis-quality.mjs";
import {SOURCE,MODEL} from "./weather.mjs";
const DAY=86400000,HOUR=3600000;
const dateNumber=d=>Date.parse(d+"T00:00:00Z")/DAY;
const week=d=>Math.floor((dateNumber(d)+3)/7);
const dateStr=n=>new Date(n*DAY).toISOString().slice(0,10);
function group(a,r){
 if(!a||!r.region_id||a.region_id!==r.region_id||a.source!==SOURCE||a.model!==MODEL||Date.parse(a.anchor_at)!==Math.floor(Date.parse(r.observed_at)/HOUR)*HOUR)return null;
 const delta=a.windows?.find(x=>x.hours===POLICY.hours)?.before;
 return !Number.isFinite(delta)?null:delta<=-POLICY.threshold?"falling":delta>=POLICY.threshold?"rising":"stable";
}
function indexAlign(aligned){const map=new Map();for(const a of aligned){if(map.has(a.record_id))throw Error("Duplicate alignment");map.set(a.record_id,a)}return map}
function cell(rows){const n=rows.length,y=rows.filter(x=>x.yes).length;return {n,y,days:new Set(rows.map(x=>x.day)).size,rate:n?y/n:null}}
function estimate(rows,weights){
 let a=0,b=0,total=0;
 for(const [key,w] of weights){const stratum=rows.filter(x=>x.key===key),f=cell(stratum.filter(x=>x.exposure==="falling")),s=cell(stratum.filter(x=>x.exposure==="stable"));if(!f.n||!s.n)return null;a+=w*f.rate;b+=w*s.rate;total+=w}
 return total?{falling:a/total,stable:b/total,difference:(a-b)/total}:null;
}
export function matchedComparison(records,aligned,{symptom=null,tag="睡眠不足",outcomeKind="symptom"}={}){
 validateOutcomeSelection(outcomeKind,symptom);if(typeof tag!=="string"||!tag.trim())throw Error("Invalid analysis selection");
 const map=indexAlign(aligned),p=prepareScheduled(records,{outcomeKind}),rows=[],excluded={unknownBlind:0,otherSymptoms:0,weatherMissing:0,rising:0,factorUnknown:0};
 for(const x of p.selected){const r=x.r;if(r.analysis_seen!==false){excluded.unknownBlind++;continue}const yes=observationOutcome(r,symptom,outcomeKind);if(yes===null){excluded.otherSymptoms++;continue}const exposure=group(map.get(r.record_id),r);if(!exposure){excluded.weatherMissing++;continue}if(exposure==="rising"){excluded.rising++;continue}const factor=factorState(r,tag);if(factor==="unknown"){excluded.factorUnknown++;continue}
 rows.push({day:x.day,key:JSON.stringify([r.region_id,x.slot,factor]),yes,exposure})}
 const weights=new Map(),strata=[];
 for(const key of new Set(rows.map(x=>x.key))){const a=rows.filter(x=>x.key===key),f=cell(a.filter(x=>x.exposure==="falling")),s=cell(a.filter(x=>x.exposure==="stable"));if(f.n<5||s.n<5||f.days<3||s.days<3)continue;weights.set(key,a.length);strata.push({key,falling:f,stable:s,pooledWeight:a.length})}
 const supported=rows.filter(x=>weights.has(x.key)),point=estimate(supported,weights),weeks=[...new Set(supported.map(x=>week(x.day)))];let resampling=null;
 // Fixed reference weights, resample whole observed calendar weeks, never individual observations.
 // This is exploratory sensitivity, NOT a calibrated population confidence interval.
 if(point&&weeks.length>=8){const blocks=weeks.map(w=>supported.filter(x=>week(x.day)===w)),draws=[];let seed=0x57484331;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<400;i++){const sample=[];for(let j=0;j<blocks.length;j++)sample.push(...blocks[Math.floor(random()*blocks.length)]);const e=estimate(sample,weights);if(e)draws.push(e.difference)}
 draws.sort((a,b)=>a-b);if(draws.length>=320){resampling={kind:"calendar-week-block-resampling",weeks:weeks.length,validDraws:draws.length,totalDraws:400,lower:draws[Math.floor((draws.length-1)*.025)],upper:draws[Math.ceil((draws.length-1)*.975)],confidenceInterval:false}}
 }
 return {selection:{symptom,tag,...(outcomeKind==="overall_bad"?{outcomeKind}:{})},excluded,eligible:rows.length,supported:supported.length,overlapCoverage:rows.length?supported.length/rows.length:0,strata,point,resampling,displayAllowed:false,interpretation:"descriptive-standardization-only"};
}
export function chronologicalValidation(records,aligned,{symptom=null,tag="睡眠不足",outcomeKind="symptom"}={}){
 validateOutcomeSelection(outcomeKind,symptom);if(typeof tag!=="string"||!tag.trim())throw Error("Invalid analysis selection");
 const selected=prepareScheduled(records,{outcomeKind}).selected;
 if(!selected.length)return {status:"insufficient",periods:[],displayAllowed:false};
 // Anchor on earliest retained scheduled local date, before examining exposure/outcome statistics.
 const start=Math.min(...selected.map(x=>dateNumber(x.day))),periods=[];
 for(let i=0;i<2;i++){const lo=start+30*i,hi=lo+30,rs=selected.filter(x=>dateNumber(x.day)>=lo&&dateNumber(x.day)<hi).map(x=>x.r);
 const q=qualityReport(rs,aligned,{symptom,tag,outcomeKind}),m=matchedComparison(rs,aligned,{symptom,tag,outcomeKind});
 periods.push({kind:i===0?"discovery":"validation",start:dateStr(lo),end:dateStr(hi-1),records:rs.length,quality:q,matched:m})}
 const [a,b]=periods,da=a.matched.point?.difference,db=b.matched.point?.difference;
 const support=periods.every(p=>p.quality.readiness.candidate&&p.matched.overlapCoverage>=.8&&p.matched.supported>=20);
 const sameDirection=Number.isFinite(da)&&Number.isFinite(db)&&Math.abs(da)>1e-12&&Math.abs(db)>1e-12&&Math.sign(da)===Math.sign(db);
 return {status:!support?"insufficient":sameDirection?"same-direction-observed":"not-reproduced",periods,displayAllowed:false,interpretation:"fixed-window-descriptive-check-not-independent-population-validation"};
}
