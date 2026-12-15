// R1: pure calendar and period-reflection model. No DOM, persistence, network,
// weather, analytics, AI, clocks or generated IDs. Caller supplies now and zone.
export const IMPRESSIONS=Object.freeze({good:"良かった",normal:"普通だった",bad:"つらかった",variable:"波があった",unknown:"覚えていない"});
export const RECALL_POLICY=Object.freeze({minOfferDays:3,maxDays:14,snoozeDays:7});
const DAY=86400000;
const need=(ok,message)=>{if(!ok)throw Error(message)};
const own=(x,k)=>Object.hasOwn(x,k);
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k));
const impression=x=>typeof x==="string"&&own(IMPRESSIONS,x);
const idOk=x=>typeof x==="string"&&/^[a-zA-Z0-9-]{1,80}$/.test(x);
const stamp=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().replace(".000Z","Z")===x.replace(".000Z","Z");
const validNow=x=>Number.isSafeInteger(x)&&Number.isFinite(new Date(x).getTime());
export function canonicalZone(zone){
 if(typeof zone!=="string"||zone.length>64||!(zone==="UTC"||/^[A-Za-z][A-Za-z0-9_+.-]*(?:\/[A-Za-z0-9_+.-]+)+$/.test(zone)))throw Error("タイムゾーンを確認してください");
 try{return new Intl.DateTimeFormat("en",{timeZone:zone}).resolvedOptions().timeZone}catch{throw Error("タイムゾーンを確認してください")}
}
// UTC day numbers encode *calendar labels*, not elapsed local 24h periods.
export function dayNumber(date){
 need(typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date),"日付を確認してください");
 const t=Date.parse(date+"T00:00:00Z");
 need(Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===date&&date>="1900-01-01"&&date<="2100-12-31","日付を確認してください");
 return t/DAY;
}
function fromDay(n){need(Number.isSafeInteger(n),"日付を確認してください");const d=new Date(n*DAY).toISOString().slice(0,10);dayNumber(d);return d}
export function shiftDay(date,n){need(Number.isSafeInteger(n),"日数を確認してください");return fromDay(dayNumber(date)+n)}
export function localDate(ms,zone){
 need(validNow(ms),"日時を確認してください");canonicalZone(zone);
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:zone,calendar:"gregory",numberingSystem:"latn",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(ms).map(p=>[p.type,p.value]));
 const d=p.year+"-"+p.month+"-"+p.day;dayNumber(d);return d;
}
export function periodDays(start,end){const n=dayNumber(end)-dayNumber(start)+1;need(n>=1&&n<=RECALL_POLICY.maxDays,"1〜14日の期間を指定してください");return n}
export function detailPlan(start,end){
 const days=periodDays(start,end);
 if(days===3)return [end,shiftDay(end,-1),start].map(d=>({start_date:d,end_date:d}));
 if(days>=4&&days<=7){const split=shiftDay(start,Math.ceil(days/2)-1);return [{start_date:start,end_date:split},{start_date:shiftDay(split,1),end_date:end}]}
 return [];
}
export function validateReflection(x,{now}={}){
 need(exact(x,["reflection_id","created_at","updated_at","period_start_date","period_end_date","time_zone","overall_impression","parts","memo","schema_version","input_source","weather_viewed"]),"振り返り形式を確認してください");
 need(idOk(x.reflection_id)&&x.schema_version==="0.1"&&stamp(x.created_at)&&stamp(x.updated_at)&&Date.parse(x.updated_at)>=Date.parse(x.created_at),"ID・入力日時・形式を確認してください");
 if(now!==undefined)need(validNow(now)&&Date.parse(x.updated_at)<=now,"入力日時が未来です");
 const zone=canonicalZone(x.time_zone),createdDay=localDate(Date.parse(x.created_at),zone);
 const n=periodDays(x.period_start_date,x.period_end_date);
 need(x.period_end_date<createdDay,"振り返りは入力日の前日までです");
 need(impression(x.overall_impression),"全体の印象を選んでください");
 need(["manual","ai_assisted","synthetic"].includes(x.input_source)&&[true,false,null].includes(x.weather_viewed),"入力経路・閲覧状態を確認してください");
 need(typeof x.memo==="string"&&x.memo.length<=1000,"メモを確認してください");
 const plan=detailPlan(x.period_start_date,x.period_end_date);
 need(Array.isArray(x.parts)&&x.parts.length<=plan.length&&x.parts.length<=3,"詳細の数を確認してください");
 const seen=new Set(),parts=[];
 for(const p of x.parts){
  need(exact(p,["start_date","end_date","impression"])&&impression(p.impression),"詳細の形式を確認してください");
  const key=p.start_date+"/"+p.end_date;
  need(plan.some(q=>q.start_date===p.start_date&&q.end_date===p.end_date)&&!seen.has(key),"詳細の期間が重複または範囲外です");
  seen.add(key);parts.push({start_date:p.start_date,end_date:p.end_date,impression:p.impression});
 }
 parts.sort((a,b)=>a.start_date.localeCompare(b.start_date));
 // Missing parts stay missing. Unknown is an explicit value. No inferred ratings.
 return {reflection_id:x.reflection_id,created_at:x.created_at,updated_at:x.updated_at,period_start_date:x.period_start_date,period_end_date:x.period_end_date,time_zone:x.time_zone,overall_impression:x.overall_impression,parts,memo:x.memo,schema_version:x.schema_version,input_source:x.input_source,weather_viewed:x.weather_viewed};
}
export function validateReflections(rows,options={}){
 need(Array.isArray(rows)&&rows.length<=10000,"振り返りの件数を確認してください");
 const clean=rows.map(r=>validateReflection(r,options));
 need(new Set(clean.map(r=>r.reflection_id)).size===clean.length,"振り返りIDが重複しています");
 return clean;
}
export function samePeriodIds(reflections,period,{excludeId=null}={}){
 const zone=canonicalZone(period.time_zone);periodDays(period.period_start_date,period.period_end_date);
 return validateReflections(reflections).filter(r=>r.reflection_id!==excludeId&&canonicalZone(r.time_zone)===zone&&r.period_start_date===period.period_start_date&&r.period_end_date===period.period_end_date).map(r=>r.reflection_id);
}
// Snooze is a local calendar label, exclusive end. No record is created.
export function snoozeUntilDate(today){return shiftDay(today,RECALL_POLICY.snoozeDays)}
const none=reason=>({kind:"none",reason});
// All arguments explicit; conservative if zone or data is uncertain.
// Today does not serve as the historical anchor, even after saving today's point.
export function recallCandidate({pointRecords,reflections,now,timeZone,zoneConfirmed=false,enabled=true,snoozeUntil=null}={}){
 if(!enabled)return none("disabled");
 if(zoneConfirmed!==true)return none("zone_unconfirmed");
 try{
  const zone=canonicalZone(timeZone),today=localDate(now,zone);
  if(snoozeUntil!==null){dayNumber(snoozeUntil);if(today<snoozeUntil)return none("snoozed")}
  need(Array.isArray(pointRecords),"記録を確認してください");
  const clean=validateReflections(reflections,{now});
  const points=pointRecords.map(p=>{
   need(p&&["event","scheduled"].includes(p.entry_type)&&stamp(p.observed_at)&&Date.parse(p.observed_at)<=now,"時点記録を確認してください");
   const date=localDate(Date.parse(p.observed_at),zone);
   let same=false;try{same=canonicalZone(p.time_zone)===zone}catch{}
   return {date,same};
  });
  const past=points.filter(p=>p.date<today);
  if(!past.length)return none("no_prior_point");
  const last=past.reduce((a,p)=>a>p.date?a:p.date,past[0].date);
  // Check the anchor day and newer observations including today. Earlier
  // travel does not make a subsequent same-zone anchor ambiguous.
  if(points.some(p=>p.date>=last&&!p.same))return none("zone_ambiguous");
  let anchor=last;
  for(const r of clean){
   if(r.period_end_date<last)continue;
   if(canonicalZone(r.time_zone)!==zone)return none("zone_ambiguous");
   if(r.period_end_date>=today)return none("zone_ambiguous");
   if(r.period_end_date>anchor)anchor=r.period_end_date;
  }
  const days=dayNumber(today)-dayNumber(anchor)-1;
  if(days<RECALL_POLICY.minOfferDays)return none("short_gap");
  if(days>RECALL_POLICY.maxDays)return none("long_gap");
  const start=shiftDay(anchor,1),end=shiftDay(today,-1);
  return {kind:"offer",period_start_date:start,period_end_date:end,time_zone:timeZone,days,detail:days===3?"daily":days<=7?"halves":"memo",parts:detailPlan(start,end)};
 }catch{return none("data_unavailable")}
}
