// R4: independent calendar-lane projection. No weather or point imputation.
import {dayNumber,shiftDay,localDate,canonicalZone,validateReflections} from "./reflection-model.mjs";
export const WINDOWS=Object.freeze([1,3,7,30,90,365]);
export function reflectionTimeline(points,reflections,{end,days=30,zone="Asia/Tokyo",now}={}){
 if(!WINDOWS.includes(days))throw Error("表示期間を確認してください");
 const z=canonicalZone(zone),hi=dayNumber(end),lo=hi-days+1,start=shiftDay(end,1-days);
 const rows=validateReflections(reflections,{now}),outsideZone=rows.filter(r=>canonicalZone(r.time_zone)!==z).length;
 const spans=rows.filter(r=>canonicalZone(r.time_zone)===z).map(r=>({r,a:dayNumber(r.period_start_date),b:dayNumber(r.period_end_date)})).filter(x=>x.a<=hi&&x.b>=lo).sort((x,y)=>x.a-y.a||x.b-y.b||x.r.reflection_id.localeCompare(y.r.reflection_id));
 const ends=[],bands=spans.map(({r,a,b})=>{const left=Math.max(a,lo),right=Math.min(b,hi);let lane=ends.findIndex(v=>v<left);if(lane<0)lane=ends.length;ends[lane]=right;return {id:r.reflection_id,start:r.period_start_date,end:r.period_end_date,impression:r.overall_impression,offset:left-lo,length:right-left+1,clippedLeft:a<lo,clippedRight:b>hi,lane,parts:r.parts.map(p=>({...p,offset:Math.max(dayNumber(p.start_date),lo)-lo,length:Math.min(dayNumber(p.end_date),hi)-Math.max(dayNumber(p.start_date),lo)+1})).filter(p=>p.length>0)}})
 const dots=[],counts=new Map();let pointOutsideZone=0;
 for(const p of points){try{if(canonicalZone(p.time_zone)!==z){pointOutsideZone++;continue}const date=localDate(Date.parse(p.observed_at),zone),offset=dayNumber(date)-lo;if(offset<0||offset>=days)continue;const rating=["good","normal","bad"].includes(p.condition?.overall)?p.condition.overall:"unknown";dots.push({id:p.record_id,date,offset,rating});const c=counts.get(offset)||{offset,good:0,normal:0,bad:0,unknown:0};c[rating]++;counts.set(offset,c)}catch{pointOutsideZone++}}
 return {start,end,days,bands,lanes:ends.length,dots,pointDays:[...counts.values()].sort((a,b)=>a.offset-b.offset),outsideZone,pointOutsideZone};
}
