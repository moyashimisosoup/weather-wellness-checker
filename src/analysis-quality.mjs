// Internal descriptive research. No diagnosis, prediction or display permission.
import {symptoms,initialFactors,overallLabels} from "./model.mjs";
import {SOURCE,MODEL} from "./weather.mjs";
const H=3600000,D=24*H;
export const POLICY=Object.freeze({hours:6,threshold:2,minSpanDays:30,minDays:20,minGroupDays:10,minYes:10,minNo:10,minCoverage:0.8,maxEpisodeGapHours:24});
const timestamp=s=>typeof s==="string"&&/(Z|[+-]\d{2}:\d{2})$/.test(s)?Date.parse(s):NaN;
const validSymptoms=s=>Array.isArray(s)&&s.length>0&&new Set(s).size===s.length&&s.every(x=>symptoms.includes(x))&&(!s.includes("症状なし")||s.length===1);
function localSlot(r){
 const t=timestamp(r.observed_at);if(!Number.isFinite(t)||typeof r.time_zone!=="string"||!r.time_zone)return null;
 try{const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:r.time_zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(t).map(p=>[p.type,p.value]));const day=parts.year+"-"+parts.month+"-"+parts.day;return {day,slot:+parts.hour<12?"am":"pm"}}catch{return null}
}
// UI counts observations, not validated analytical samples. Same recorded-local slots as prepareScheduled.
export function scheduledSlotStatus(records,observed,timeZone,excludeId=null){
 const t=new Date(observed);if(!observed||!Number.isFinite(t.getTime()))return null;
 const current=localSlot({observed_at:t.toISOString(),time_zone:timeZone});if(!current)return null;
 const counts={am:0,pm:0};for(const r of records){if(r.entry_type!=="scheduled"||r.record_id===excludeId)continue;const slot=localSlot(r);if(slot?.day===current.day)counts[slot.slot]++}
 return {...current,counts};
}
const rating=r=>{const v=r.condition?.overall;return typeof v==="string"&&Object.hasOwn(overallLabels,v)?v:null};
export function validateOutcomeSelection(outcomeKind,symptom=null){if(!["symptom","overall_bad"].includes(outcomeKind)||outcomeKind==="overall_bad"&&symptom!==null||symptom!==null&&(!symptoms.includes(symptom)||symptom==="症状なし"))throw Error("Invalid outcome selection")}
export function observationOutcome(r,symptom=null,outcomeKind="symptom"){if(outcomeKind==="overall_bad"){const v=rating(r);return v===null?null:v==="bad"}const s=r.condition?.symptoms;if(!validSymptoms(s))return null;return s.includes("症状なし")?false:!symptom||s.includes(symptom)?true:null}
export function factorState(r,tag){
 const c=r.condition||{};if(Array.isArray(c.factors)&&c.factors.includes(tag))return "present";
 // Older records contain no explicit negative answers. Never infer absence.
 if(Array.isArray(c.factors_absent)&&c.factors_absent.includes(tag))return "absent";
 return "unknown";
}
export function prepareScheduled(records,{outcomeKind="symptom"}={}){
 validateOutcomeSelection(outcomeKind);
 const bins=new Map(),excluded={event:0,invalid:0,duplicate:0,conflict:0,postReveal:0};
 for(const r of records){if(r.entry_type!=="scheduled"){excluded.event++;continue}if(r.analysis_seen===true){excluded.postReveal++;continue}
 const slot=localSlot(r);if(!slot||!r.record_id||!(outcomeKind==="overall_bad"?rating(r)!==null:validSymptoms(r.condition?.symptoms))){excluded.invalid++;continue}
 // At most one morning/evening observation per recorded local date, irrespective of region.
 const k=slot.day+"|"+slot.slot;if(!bins.has(k))bins.set(k,[]);bins.get(k).push({r,...slot});
 }
 const selected=[];
 for(const group of bins.values()){
 const signature=x=>JSON.stringify([x.r.region_id??null,x.r.time_zone,outcomeKind==="overall_bad"?rating(x.r):[...x.r.condition.symptoms].sort(),outcomeKind==="overall_bad"?null:x.r.condition.severity??null,[...(x.r.condition.factors||[])].sort(),[...(x.r.condition.factors_absent||[])].sort(),x.r.analysis_seen??null]);
 if(new Set(group.map(signature)).size>1){excluded.conflict+=group.length;continue}
 group.sort((a,b)=>timestamp(a.r.observed_at)-timestamp(b.r.observed_at)||a.r.record_id.localeCompare(b.r.record_id));
 selected.push(group[0]);excluded.duplicate+=group.length-1;
 }
 return {selected:selected.sort((a,b)=>timestamp(a.r.observed_at)-timestamp(b.r.observed_at)),excluded};
}
const empty=()=>({yes:0,no:0,n:0,rate:null,days:0});
function counts(rows){const g=empty();for(const x of rows)g[x.yes?"yes":"no"]++;g.n=g.yes+g.no;g.rate=g.n?g.yes/g.n:null;g.days=new Set(rows.map(x=>x.day)).size;return g}
function comparison(rows){const falling=counts(rows.filter(x=>x.exposure==="falling")),stable=counts(rows.filter(x=>x.exposure==="stable")),rising=counts(rows.filter(x=>x.exposure==="rising"));return {falling,stable,rising,fallingMinusStable:falling.n&&stable.n?falling.rate-stable.rate:null}}
function exposureOf(a,r){if(!a||a.region_id!==r.region_id||a.source!==SOURCE||a.model!==MODEL||timestamp(a.anchor_at)!==Math.floor(timestamp(r.observed_at)/H)*H)return null;const v=a.windows?.find(w=>w.hours===POLICY.hours)?.before;return !Number.isFinite(v)?null:v<=-POLICY.threshold?"falling":v>=POLICY.threshold?"rising":"stable"}
export function qualityReport(records,aligned,{symptom=null,tag="睡眠不足",outcomeKind="symptom"}={}){
 validateOutcomeSelection(outcomeKind,symptom);
 if(typeof tag!=="string"||!tag.trim())throw Error("Invalid factor");
 const {selected,excluded}=prepareScheduled(records,{outcomeKind});
 const index=new Map();for(const a of aligned){if(index.has(a.record_id))throw Error("Duplicate alignment");index.set(a.record_id,a)}
 const eligible=[],rows=[];let otherSymptoms=0,missing=0,unknownBlind=0;
 for(const x of selected){const yes=observationOutcome(x.r,symptom,outcomeKind);if(yes===null){otherSymptoms++;continue}
 const item={day:x.day,slot:x.slot,region:x.r.region_id??null,yes,factor:factorState(x.r,tag),rating:rating(x.r)};
 eligible.push(item);if(x.r.analysis_seen!==false)unknownBlind++;
 const exposure=exposureOf(index.get(x.r.record_id),x.r);if(!exposure){missing++;continue}rows.push({...item,exposure})}
 const comparisonAll=comparison(rows),all=counts(rows),days=[...new Set(rows.map(x=>x.day))].sort();
 const span=days.length?Math.round((Date.parse(days.at(-1))-Date.parse(days[0]))/D)+1:0;
 const coverage=eligible.length?rows.length/eligible.length:0;
 const byFactor=Object.fromEntries(["present","absent","unknown"].map(k=>[k,{all:counts(eligible.filter(x=>x.factor===k)),weather:comparison(rows.filter(x=>x.factor===k))}]));
 const bySlot=Object.fromEntries(["am","pm"].map(k=>[k,comparison(rows.filter(x=>x.slot===k))]));
 const byRegion=[...new Set(rows.map(x=>x.region))].map(region=>({region,...comparison(rows.filter(x=>x.region===region))}));
 // Leave-one-calendar-week-out range: sensitivity check, not a confidence interval.
 const week=day=>Math.floor((Date.parse(day)/D+3)/7);
 const weeks=[...new Set(days.map(week))];const effects=weeks.map(w=>comparison(rows.filter(x=>week(x.day)!==w)).fallingMinusStable).filter(Number.isFinite);
 const sensitivity=weeks.length>=4&&effects.length===weeks.length?{weeks:weeks.length,min:Math.min(...effects),max:Math.max(...effects),kind:"leave-one-week-out",confidenceInterval:false}:null;
 const blockers=[];if(span<POLICY.minSpanDays)blockers.push("span");if(days.length<POLICY.minDays)blockers.push("observed-days");if(all.yes<POLICY.minYes||all.no<POLICY.minNo)blockers.push("outcome-counts");if(comparisonAll.falling.days<POLICY.minGroupDays||comparisonAll.stable.days<POLICY.minGroupDays)blockers.push("exposure-days");if(coverage<POLICY.minCoverage)blockers.push("weather-coverage");if(unknownBlind)blockers.push("blind-status-unknown");if(!byFactor.present.all.n||!byFactor.absent.all.n)blockers.push("factor-comparison-unavailable");if(!sensitivity)blockers.push("week-sensitivity-unavailable");
 const ratingDistribution=outcomeKind==="overall_bad"?Object.fromEntries(["falling","stable","rising"].map(k=>[k,Object.fromEntries(Object.keys(overallLabels).map(v=>[v,rows.filter(x=>x.exposure===k&&x.rating===v).length]))])):null;
 return {policy:POLICY,symptom,tag,...(outcomeKind==="overall_bad"?{outcomeKind,ratingDistribution}:{}),excluded,otherSymptoms,missing,eligible:eligible.length,coverage,span,days:days.length,unknownBlind,all,weather:comparisonAll,byFactor,bySlot,byRegion,sensitivity,readiness:{candidate:blockers.length===0,blockers,displayAllowed:false},interpretation:"descriptive-only"};
}
// Clusters of observed positive records, NOT measured episodes or known onsets.
export function observedClusters(records,symptom){
 if(!symptoms.includes(symptom)||symptom==="症状なし")throw Error("Unknown symptom");
 const sorted=records.filter(r=>Number.isFinite(timestamp(r.observed_at))&&validSymptoms(r.condition?.symptoms)).slice().sort((a,b)=>timestamp(a.observed_at)-timestamp(b.observed_at));
 const clusters=[];let current=null,lastNegative=null;
 for(const r of sorted){const t=timestamp(r.observed_at),s=r.condition.symptoms;
 if(s.includes("症状なし")){if(current)current.nextSymptomFreeAt=r.observed_at;current=null;lastNegative=r.observed_at;continue}
 if(!s.includes(symptom))continue;
 if(!current||t-timestamp(current.lastPositiveAt)>POLICY.maxEpisodeGapHours*H){current={firstPositiveAt:r.observed_at,lastPositiveAt:r.observed_at,previousSymptomFreeAt:lastNegative,nextSymptomFreeAt:null,observations:1,onsetKnown:false};clusters.push(current)}
 else{current.lastPositiveAt=r.observed_at;current.observations++}
 }
 return clusters;
}

// Automatic descriptive candidates are NOT scheduled observations.
// Select first contemporaneous observation per local AM/PM, independent of outcome.
// No promotion of a later symptom-positive/negative record to fill missing answers.
export const AUTO_SLOT_POLICY=Object.freeze({version:"1",maxDelayMinutes:30});
export function prepareAutomaticSlots(records,{outcomeKind="overall_bad"}={}){
 validateOutcomeSelection(outcomeKind);
 const bins=new Map(),excluded={legacy:0,invalid:0,retrospective:0,supplemental:0,unanswered:0,ambiguousZone:0,postReveal:0};
 for(const r of records){
  if(r.entry_type==="scheduled"){excluded.legacy++;continue}
  const slot=localSlot(r),observed=timestamp(r.observed_at),recorded=timestamp(r.recorded_at);
  if(r.entry_type!=="event"||!r.record_id||!slot||!Number.isFinite(recorded)||!Number.isFinite(observed)){excluded.invalid++;continue}
  if(recorded<observed||recorded-observed>AUTO_SLOT_POLICY.maxDelayMinutes*60000){excluded.retrospective++;continue}
  if(r.analysis_seen!==false){excluded.postReveal++;continue}
  const k=slot.day+"|"+slot.slot;if(!bins.has(k))bins.set(k,[]);bins.get(k).push({r,...slot});
 }
 const selected=[];
 for(const group of bins.values()){
  // Zone/region changes within a slot cannot be combined without explicit evidence.
  if(new Set(group.map(x=>x.r.time_zone+"|"+(x.r.region_id??""))).size>1){excluded.ambiguousZone+=group.length;continue}
  group.sort((a,b)=>timestamp(a.r.observed_at)-timestamp(b.r.observed_at)||timestamp(a.r.recorded_at)-timestamp(b.r.recorded_at)||a.r.record_id.localeCompare(b.r.record_id));
  excluded.supplemental+=group.length-1;
  const first=group[0];if(observationOutcome(first.r,null,outcomeKind)===null){excluded.unanswered++;continue}
  selected.push(first);
 }
 return {selected:selected.sort((a,b)=>timestamp(a.r.observed_at)-timestamp(b.r.observed_at)),excluded,policy:AUTO_SLOT_POLICY,displayAllowed:false};
}
