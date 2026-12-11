import {fetchArchive,backfillPlan,HOURLY,SOURCE,MODEL} from "./weather.mjs";
const D=86400000,H=3600000;
export const REGIONS=Object.freeze([
Object.freeze({id:"tokyo",name:"東京",latitude:35.68,longitude:139.76}),
Object.freeze({id:"sapporo",name:"札幌",latitude:43.06,longitude:141.35}),
Object.freeze({id:"sendai",name:"仙台",latitude:38.27,longitude:140.87}),
Object.freeze({id:"nagoya",name:"名古屋",latitude:35.18,longitude:136.91}),
Object.freeze({id:"osaka",name:"大阪",latitude:34.69,longitude:135.50}),
Object.freeze({id:"hiroshima",name:"広島",latitude:34.39,longitude:132.46}),
Object.freeze({id:"fukuoka",name:"福岡",latitude:33.59,longitude:130.40}),
Object.freeze({id:"naha",name:"那覇",latitude:26.21,longitude:127.68})]);
export const getRegion=id=>REGIONS.find(r=>r.id===id)||null;
const day=t=>new Date(t).toISOString().slice(0,10);
const dayTime=s=>Date.parse(s+"T00:00:00Z");
const key=(id,date)=>id+"|"+date;
export function requiredDays(records){const needed=new Map();for(const r of records){if(!getRegion(r.region_id))continue;const t=Date.parse(r.observed_at);if(!Number.isFinite(t))continue;for(let i=-1;i<=1;i++){const date=day(t+i*D);needed.set(key(r.region_id,date),{region_id:r.region_id,date})}}return [...needed.values()].sort((a,b)=>a.region_id.localeCompare(b.region_id)||a.date.localeCompare(b.date))}
export function createWeatherCache(){const days=new Map();return {
complete(id,date){const batch=days.get(key(id,date));return !!batch&&batch.rows.length===24&&batch.rows.every(x=>HOURLY.every(k=>Number.isFinite(x[k])))},
put(batch){const place=getRegion(batch.region?.id);if(!place||batch.source!==SOURCE||batch.model!==MODEL)throw Error("Unexpected weather source");const groups=new Map();for(const row of batch.rows){if(row.region_id!==place.id||row.source!==SOURCE||row.model!==MODEL)throw Error("Mixed weather rows");const date=day(Date.parse(row.at));if(!groups.has(date))groups.set(date,[]);groups.get(date).push(row)}for(const [date,rows] of groups){const timestamps=new Set(rows.map(r=>r.at));if(rows.length!==24||timestamps.size!==24||rows.some(r=>Date.parse(r.at)%H!==0))throw Error("Invalid hourly coverage");const old=days.get(key(place.id,date));if(old&&this.complete(place.id,date)&&rows.some(r=>HOURLY.some(k=>!Number.isFinite(r[k]))))continue;days.set(key(place.id,date),{...batch,rows:rows.map(r=>({...r}))})}},
rows(){return [...days.values()].flatMap(b=>b.rows.map(r=>({...r})))},
clear(){days.clear()}
}}
export function planSync(records,cache,now=Date.now(),limit=8){if(!Number.isInteger(limit)||limit<1||limit>8)throw Error("Invalid batch limit");const missing=requiredDays(records).filter(x=>!cache.complete(x.region_id,x.date)),ready=[],deferred=[];for(const x of missing){if(backfillPlan(x.date,x.date,now).batches.length)ready.push(x);else deferred.push(x)}const groups=[];for(const x of ready){const prev=groups.at(-1);if(prev&&prev.region_id===x.region_id&&dayTime(x.date)-dayTime(prev.end)===D&&dayTime(x.date)-dayTime(prev.start)<31*D)prev.end=x.date;else groups.push({region_id:x.region_id,start:x.date,end:x.date})}return {batches:groups.slice(0,limit),remainingBatches:Math.max(0,groups.length-limit),deferredDays:deferred.length}}
export async function syncWeather(records,cache,{now=Date.now(),fetcher=fetchArchive,signal,limit=8}={}){const plan=planSync(records,cache,now,limit);let completed=0,failed=0;for(const b of plan.batches){if(signal?.aborted)break;try{const batch=await fetcher(getRegion(b.region_id),b.start,b.end,{now,signal});if(signal?.aborted)break;cache.put(batch);completed++}catch(e){if(signal?.aborted)break;failed++;break}}return {completed,failed,deferredDays:plan.deferredDays,remainingBatches:plan.remainingBatches,missingDays:requiredDays(records).filter(x=>!cache.complete(x.region_id,x.date)).length}}
