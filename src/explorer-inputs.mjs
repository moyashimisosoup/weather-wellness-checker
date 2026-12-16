// Read-only timeline inputs. The ordinary adapter has no weather argument.
import {dayNumber,shiftDay,canonicalZone} from "../evaluation/reflection-model.mjs";
import {ratingOf} from "./timeline.mjs";
export const H=3600000,D=24*H,MAX=365*D,MIN=D;
const dates=new Map(),formatters=new Map();
function civil(t,zone){let fmt=formatters.get(zone);if(!fmt){fmt=new Intl.DateTimeFormat("en-CA",{timeZone:zone,calendar:"gregory",numberingSystem:"latn",year:"numeric",month:"2-digit",day:"2-digit"});if(formatters.size>=64)formatters.clear();formatters.set(zone,fmt)}const p=Object.fromEntries(fmt.formatToParts(t).map(p=>[p.type,p.value]));return p.year+"-"+p.month+"-"+p.day}
export function calendarStart(day,zone){
 zone=canonicalZone(zone);const key=zone+"|"+day;if(dates.has(key))return dates.get(key);
 const utc=dayNumber(day)*D;let lo=utc-36*H,hi=utc+36*H;
 while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(civil(mid,zone)<day)lo=mid;else hi=mid}
 if(civil(hi,zone)!==day)throw Error("存在しない暦日");
 if(dates.size>=2048)dates.clear();dates.set(key,hi);return hi;
}
export const calendarFloor=(t,zone)=>calendarStart(civil(Math.floor(t),zone),zone);
export function calendarShift(t,days,zone){return calendarStart(shiftDay(civil(Math.floor(t),zone),days),zone)}
export function ordinaryInputs(pointRows,periodRows,{now=Date.now(),zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"}={}){
 zone=canonicalZone(zone);const end=calendarShift(now,1,zone);let outsideZone=0,invalid=0;
 const records=[];for(const r of pointRows){const at=Date.parse(r.observed_at);if(!Number.isFinite(at)||at>=end){invalid++;continue}try{calendarFloor(at,zone)}catch{invalid++;continue}const c=r.condition||{};records.push({at,rating:ratingOf(r),symptoms:[...(c.symptoms||[])],severity:c.severity??null,factors:[...(c.factors||[])],absent:[...(c.factors_absent||[])],memo:c.memo||"",zone:r.time_zone||null})}
 records.sort((a,b)=>a.at-b.at);
 const reflections=[];for(const r of periodRows){try{if(canonicalZone(r.time_zone)!==zone){outsideZone++;continue}const start=calendarStart(r.period_start_date,zone),stop=calendarStart(shiftDay(r.period_end_date,1),zone);if(start>=stop||stop>end){invalid++;continue}reflections.push({start,end:stop,rating:r.overall_impression,memo:r.memo||"",parts:r.parts.map(p=>({start:calendarStart(p.start_date,zone),end:calendarStart(shiftDay(p.end_date,1),zone),rating:p.impression}))})}catch{invalid++}}
 reflections.sort((a,b)=>a.start-b.start||a.end-b.end);
 const first=Math.min(end-MAX,records[0]?.at??end,reflections[0]?.start??end);
 return {start:calendarFloor(first,zone),end,zone,records,reflections,weather:[],outsideZone,invalid};
}
export function sampleInputs(){
 const end=Date.parse("2026-12-16T00:00:00+09:00"),start=end-MAX,records=[],weather=[],reflections=[];
 for(let i=0;i<365;i++){const day=start+i*D;
  if(i%13!==5&&i%13!==6&&i%17!==3)for(const hour of (i%4===0?[8,15,21]:i%3===0?[17]:[8,19])){const n=(i*7+hour*3)%17,phase=Math.sin(i/8)+.65*Math.sin(i/19),score=n/17+phase*.19,rating=n===16?"unknown":score<.43?"good":score<.75?"normal":"bad";records.push({at:day+hour*H,rating,symptoms:rating==="bad"?["架空の頭痛"]:[]})}
  for(let h=0;h<24;h++){const j=i*24+h;weather.push({at:day+h*H,pressure:(j%197<5||i===361)?null:Math.round((1014+5.2*Math.sin(j/15.7)+2.9*Math.cos(j/38)+1.4*Math.sin(j/6))*10)/10,weather:i%5===0?"雨":i%4===0?"曇":"晴"})}
  if(i%37===9)reflections.push({start:day,end:day+5*D,rating:["variable","normal","bad","good"][i%4]})
 }
 reflections.push({start:end-6*D,end:end-2*D,rating:"variable",parts:[{start:end-6*D,end:end-4*D,rating:"normal"}]});reflections.sort((a,b)=>a.start-b.start);
 return {start,end,zone:"Asia/Tokyo",records,reflections,weather,outsideZone:0,invalid:0};
}
