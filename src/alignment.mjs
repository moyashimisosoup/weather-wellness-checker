// Internal retrospective alignment only. Never consumed by the recording UI.
import {SOURCE,MODEL,HOURLY} from "./weather.mjs";
const H=3600000;
export const WINDOWS=Object.freeze([3,6,12,24]);
const key=(region,t)=>JSON.stringify([region,t]);
const validTime=s=>typeof s==="string"&&/(Z|[+-]\d{2}:\d{2})$/.test(s)?Date.parse(s):NaN;
const finite=v=>Number.isFinite(v)?v:null;
const delta=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?Math.round((b-a)*100)/100:null;
export function buildWeatherIndex(rows){
 const index=new Map();
 for(const row of rows){
  if(row.source!==SOURCE||row.model!==MODEL)continue;
  const t=validTime(row.at);
  if(!row.region_id||!Number.isFinite(t)||t%H!==0)throw Error("Invalid weather key");
  const k=key(row.region_id,t);if(index.has(k))throw Error("Duplicate weather hour");
  index.set(k,Object.fromEntries(HOURLY.map(f=>[f,finite(row[f])])));
 }
 return index;
}
export function alignRecords(records,rows){
 const index=buildWeatherIndex(rows);
 return records.map(record=>{
  const t=validTime(record.observed_at),id=record.region_id;
  if(!Number.isFinite(t)||!id)return {record_id:record.record_id,region_id:id??null,status:!id?"no-region":"invalid-time",anchor_at:null,anchor_offset_minutes:null,anchor:null,windows:[],coverage:{pressure_hours:0,expected:49}};
  const anchor=Math.floor(t/H)*H;
  const at=offset=>index.get(key(id,anchor+offset*H))||null;
  const a=at(0),series=Array.from({length:49},(_,i)=>({offset_hours:i-24,at:new Date(anchor+(i-24)*H).toISOString(),values:at(i-24)}));
  const count=series.filter(s=>Number.isFinite(s.values?.pressure_msl)).length;
  return {record_id:record.record_id,region_id:id,status:Number.isFinite(a?.pressure_msl)?"aligned":count?"anchor-missing":"weather-missing",source:SOURCE,model:MODEL,anchor_at:new Date(anchor).toISOString(),anchor_offset_minutes:(t-anchor)/60000,anchor:a,coverage:{pressure_hours:count,expected:49},windows:WINDOWS.map(hours=>({hours,before:delta(at(-hours)?.pressure_msl,a?.pressure_msl),after:delta(a?.pressure_msl,at(hours)?.pressure_msl)})),series};
 });
}
// Descriptive counts only; not independent events, not causal estimates.
export function scheduledSummary(records,aligned,{hours=6,threshold=2,symptom=null}={}){
 if(!WINDOWS.includes(hours)||!Number.isFinite(threshold)||threshold<=0||symptom==="症状なし")throw Error("Invalid analysis parameters");
 const map=new Map(aligned.map(x=>[x.record_id,x]));
 const groups={falling:{yes:0,no:0},stable:{yes:0,no:0},rising:{yes:0,no:0}};
 let scheduled=0,missing=0,excluded=0;const dates=new Set();
 for(const r of records){
  if(r.entry_type!=="scheduled")continue;
  scheduled++;
  const symptoms=r.condition?.symptoms;
  if(!Array.isArray(symptoms)||!symptoms.length||symptoms.includes("症状なし")&&symptoms.length!==1){excluded++;continue}
  // Symptom-specific comparison uses symptom-free observations as controls,
  // not observations of other symptoms.
  const yes=symptom?symptoms.includes(symptom):!symptoms.includes("症状なし");
  if(!yes&&!symptoms.includes("症状なし")){excluded++;continue}
  const a=map.get(r.record_id),value=a?.windows.find(w=>w.hours===hours)?.before;
  if(!Number.isFinite(value)){missing++;continue}
  const group=value<=-threshold?"falling":value>=threshold?"rising":"stable";
  groups[group][yes?"yes":"no"]++;
  dates.add(a.anchor_at.slice(0,10));
 }
 const counts=Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,{...v,n:v.yes+v.no,rate:v.yes+v.no?v.yes/(v.yes+v.no):null}]));
 return {hours,threshold,symptom,scheduled,missing,excluded,utc_days:dates.size,groups:counts,interpretation:"descriptive-only",displayAllowed:false};
}
