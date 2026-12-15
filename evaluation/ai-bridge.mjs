// APP-040 draft validation, reused by the local application.
// No network, storage, UI mutation, receipt, actual record creation or AI endpoint.
import {makeRecord,symptoms,normalizeTag,validOverall} from "../src/model.mjs";
import {prepareScheduled,prepareAutomaticSlots} from "../src/analysis-quality.mjs";

export const CONTRACT=Object.freeze({contract_version:"0.1",app_id:"weather-wellness-checker",
 schema_id:"wwc.record-draft",schema_version:"0.1",operation:"create_draft"});
export const CONTRACT_V2=Object.freeze({...CONTRACT,schema_version:"0.2"});
export const CONTRACT_V3=Object.freeze({...CONTRACT,schema_version:"0.3"});
const need=(ok,code)=>{if(!ok)throw new Error(code)};
const forbidden=new Set(["__proto__","constructor","prototype","owner","owner_id","record_id",
 "recorded_at","created_at","updated_at","confirmed_at","confirmed","approval","revision",
 "permission","analysis_seen","displayAllowed","operation_id","draft_id","region_id"]);
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&
 Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));

// Bounded strict JSON reader for this evaluation. JSON.parse alone silently
// accepts duplicate keys. Strings use native JSON decoding; duplicate keys
// are compared after decoding, including escaped spellings.
export function strictParse(raw){
 need(typeof raw==="string"&&new TextEncoder().encode(raw).length<=65536,"size");
 let i=0;
 const ws=()=>{while(i<raw.length&&/[ \t\r\n]/.test(raw[i]))i++};
 const fail=()=>{throw new Error("invalid_json")};
 const str=()=>{
  const start=i++;
  while(i<raw.length){
   const c=raw[i++];
   if(c==="\\"){if(i>=raw.length)fail();i++;continue}
   if(c==='"'){
    const s=JSON.parse(raw.slice(start,i));
    need(!/[\uD800-\uDFFF]/u.test(s),"invalid_unicode");
    return s;
   }
  }
  fail();
 };
 const value=depth=>{
  need(depth<=16,"depth");ws();
  if(raw[i]==='"')return str();
  if(raw[i]==="{"){
   i++;ws();const result=Object.create(null),seen=new Set();
   if(raw[i]==="}"){i++;return result}
   for(;;){
    ws();if(raw[i]!=='"')fail();const k=str();
    need(!seen.has(k)&&!forbidden.has(k),"reserved_or_duplicate_key");seen.add(k);
    ws();if(raw[i++]!==":")fail();result[k]=value(depth+1);
    ws();const c=raw[i++];if(c==="}")return result;if(c!==",")fail();
   }
  }
  if(raw[i]==="["){
   i++;ws();const result=[];
   if(raw[i]==="]"){i++;return result}
   for(;;){result.push(value(depth+1));ws();const c=raw[i++];if(c==="]")return result;if(c!==",")fail()}
  }
  const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(raw.slice(i));
  if(!m)fail();i+=m[0].length;const n=JSON.parse(m[0]);
  if(typeof n==="number")need(Number.isFinite(n)&&(!Number.isInteger(n)||Number.isSafeInteger(n)),"number");
  return n;
 };
 const out=value(0);ws();need(i===raw.length,"invalid_json");return out;
}

const payloadKeys=["observed_at","time_precision","time_zone","entry_type","symptoms","severity","factors","factors_absent","memo"];
const list=(v,limit)=>Array.isArray(v)&&v.length<=limit&&v.every(s=>typeof s==="string")&&new Set(v).size===v.length;
// Strict minute/second RFC3339 with offset. Do not let Date normalize invalid
// calendar dates or infer local time. Require the IANA zone to agree with the
// supplied local wall time, including DST ambiguities.
function checkedTime(value,zone){
 const m=typeof value==="string"&&/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
 need(m&&typeof zone==="string"&&zone.length<=64&&zone.includes("/")&&m[7]!=="-00:00","time");
 const [y,mo,d,h,mi,s]=m.slice(1,7).map(x=>Number(x??0));
 need(y>=1900&&y<=2100&&mo>=1&&mo<=12&&d>=1&&d<=31&&h<=23&&mi<=59&&s<=59,"time");
 const dt=new Date(Date.UTC(y,mo-1,d,h,mi,s));
 need(dt.getUTCFullYear()===y&&dt.getUTCMonth()===mo-1&&dt.getUTCDate()===d,"time");
 if(m[7]!=="Z"){const oh=Number(m[7].slice(1,3)),om=Number(m[7].slice(4));need(oh<=14&&om<=59&&(oh!==14||om===0),"offset")}
 const instant=new Date(value);need(Number.isFinite(+instant),"time");
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(instant).map(p=>[p.type,p.value]));
 need([+parts.year,+parts.month,+parts.day,+parts.hour,+parts.minute,+parts.second].every((v,i)=>v===[y,mo,d,h,mi,s][i]),"zone_offset_mismatch");
 return instant.toISOString();
}

export function preparePreview(raw){
 const env=strictParse(raw);
 const v3=env?.schema_version==="0.3",v2=env?.schema_version==="0.2"||v3,contract=v3?CONTRACT_V3:v2?CONTRACT_V2:CONTRACT;
 need(exact(env,[...Object.keys(contract),"payload"])&&Object.entries(contract).every(([k,v])=>env[k]===v),"contract");
 const p=env.payload;need(exact(p,v3?[...payloadKeys.filter(k=>k!=="entry_type"),"overall"]:v2?[...payloadKeys,"overall"]:payloadKeys),"payload");
 const overall=v2?p.overall:null;need(validOverall(overall),"overall");
 need(p.observed_at===null||typeof p.observed_at==="string","time");
 need(["exact","approximate","unknown"].includes(p.time_precision),"precision");
 need(p.time_zone===null||typeof p.time_zone==="string","zone");
 if(!v3)need(p.entry_type===null||["scheduled","event"].includes(p.entry_type),"entry_type");
 need(list(p.symptoms,symptoms.length)&&p.symptoms.every(s=>symptoms.includes(s)),"symptoms");
 need(!p.symptoms.includes("症状なし")||p.symptoms.length===1,"symptom_conflict");
 need(p.severity===null||[1,2,3].includes(p.severity),"severity");
 need(!p.symptoms.includes("症状なし")||p.severity===null,"severity_conflict");
 if(v2&&!p.symptoms.length)need(p.severity===null,"severity_conflict");
 for(const tags of [p.factors,p.factors_absent]){
  need(list(tags,32)&&tags.every(s=>s.length>0&&s.length<=40&&normalizeTag(s)===s),"factors");
 }
 need(!p.factors.some(s=>p.factors_absent.includes(s)),"factor_conflict");
 need(typeof p.memo==="string"&&p.memo.length<=1000,"memo");
 const issues=[];
 let observed=null;
 if(p.time_precision!=="exact"||p.observed_at===null||p.time_zone===null)issues.push("observation_time");
 else observed=checkedTime(p.observed_at,p.time_zone);
 // Missing legacy classification is not a question; new drafts omit it entirely.
 if(!p.symptoms.length&&overall===null)issues.push("symptoms");
 if(issues.length)return {status:"needs_review",issues,preview:structuredClone(p)};
 // Use the real app model to check semantics; trusted fixture-only context.
 // No generated management fields or record object is exposed to the AI.
 const r=makeRecord({id:"synthetic-preview-only",observed,recorded:"2000-01-01T00:00:00Z",
  updated:"2000-01-01T00:00:00Z",entryType:p.entry_type??"event",selected:p.symptoms,
  severity:p.severity,overall,factors:p.factors,factorsAbsent:p.factors_absent,memo:p.memo,
  timeZone:p.time_zone,regionId:null,analysisSeen:false});
 return {status:"ready_for_review",preview:{observed_at:r.observed_at,time_zone:r.time_zone,
  time_precision:p.time_precision,entry_type:r.entry_type,symptoms:r.condition.symptoms,
  severity:r.condition.severity,factors:r.condition.factors,factors_absent:r.condition.factors_absent,
  memo:r.condition.memo,...(overall===null?{}:{overall})}};
}

// The only allowed projection is the existing non-weather readiness summary.
// The caller must select it explicitly; no weather result/coverage/blocker input
// is accepted at all. No raw records, dates, location, symptoms or notes returned.
export function readinessPreview(records,selection){
 if(["automatic_counts","overall_automatic_counts"].includes(selection)){
  const outcomeKind=selection==="overall_automatic_counts"?"overall_bad":"symptom",a=prepareAutomaticSlots(records,{outcomeKind}),q=prepareScheduled(records,{outcomeKind});
  return {packet_version:"0.2",app_id:CONTRACT.app_id,kind:selection,display_allowed:false,automatic_policy:a.policy.version,automatic_candidate_records:a.selected.length,automatic_candidate_days:new Set(a.selected.map(x=>x.day)).size,scheduled_records:q.selected.length,scheduled_days:new Set(q.selected.map(x=>x.day)).size};
 }
 need(["scheduled_counts","overall_scheduled_counts"].includes(selection),"unsupported_analysis");
 const q=prepareScheduled(records,{outcomeKind:selection==="overall_scheduled_counts"?"overall_bad":"symptom"});
 return {packet_version:"0.1",app_id:CONTRACT.app_id,kind:selection,
  display_allowed:false,scheduled_records:q.selected.length,
  scheduled_days:new Set(q.selected.map(x=>x.day)).size};
}
