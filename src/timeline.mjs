// Pure timeline projection. No fetch, persistence or release-gate side effects.
import {SOURCE,MODEL} from "./weather.mjs";
export const HOUR=3600000,DAY=24*HOUR;
export const MARKS=Object.freeze({good:"○",normal:"△",bad:"×",unknown:"―"});
export const LABELS=Object.freeze({good:"良い",normal:"普通",bad:"悪い",unknown:"未回答"});
export function ratingOf(r){const v=r?.condition?.overall;return typeof v==="string"&&Object.hasOwn(MARKS,v)&&v!=="unknown"?v:"unknown"}
export function weatherLabel(code){if(!Number.isInteger(code))return "未取得";if(code===0)return "晴";if([1,2,3].includes(code))return "曇";if([45,48].includes(code))return "霧";if([51,53,55,56,57,61,63,65,66,67,80,81,82].includes(code))return "雨";if([71,73,75,77,85,86].includes(code))return "雪";if([95,96,99].includes(code))return "雷";return "不明"}
export function projectTimeline(records,weather,{start,end,regionId=null}){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>7*DAY||start%HOUR||end%HOUR)throw Error("Invalid chart window");
 const match=r=>regionId===null||r.region_id===regionId;
 const observations=records.filter(match).map(r=>({at:Date.parse(r.observed_at),rating:ratingOf(r),symptoms:[...(r.condition?.symptoms||[])],severity:r.condition?.severity??null})).filter(r=>r.at>=start&&r.at<end).sort((a,b)=>a.at-b.at);
 const indexed=new Map();
 if(regionId!==null)for(const w of weather){const t=Date.parse(w.at);if(w.region_id!==regionId||w.source!==SOURCE||w.model!==MODEL||!Number.isFinite(t)||t%HOUR||t<start||t>=end)continue;if(indexed.has(t))throw Error("Duplicate weather hour");indexed.set(t,w)}
 const hours=[],segments=[];let segment=[];
 for(let at=start;at<end;at+=HOUR){const w=indexed.get(at),pressure=Number.isFinite(w?.pressure_msl)?w.pressure_msl:null;hours.push({at,pressure,temperature:Number.isFinite(w?.temperature_2m)?w.temperature_2m:null,humidity:Number.isFinite(w?.relative_humidity_2m)?w.relative_humidity_2m:null,precipitation:Number.isFinite(w?.precipitation)?w.precipitation:null,weather:weatherLabel(w?.weather_code)});if(pressure===null){if(segment.length)segments.push(segment);segment=[]}else segment.push({at,pressure})}
 if(segment.length)segments.push(segment);
 const values=segments.flat().map(x=>x.pressure);const center=values.length?(Math.min(...values)+Math.max(...values))/2:1013;
 const low=values.length?Math.floor(Math.min(center-2,...values)/2)*2:1010,high=values.length?Math.ceil(Math.max(center+2,...values)/2)*2:1016;
 const counts={good:0,normal:0,bad:0,unknown:0};for(const o of observations)counts[o.rating]++;
 return {start,end,observations,hours,segments,low,high,counts,covered:values.length};
}
export function previewData(days=7){
 if(![1,3,7].includes(days))throw Error("Invalid preview period");const end=Date.UTC(2024,0,8),start=end-days*DAY,regionId="synthetic";
 const weather=[],records=[];for(let at=start;at<end;at+=HOUR){const i=(at-Date.UTC(2024,0,1))/HOUR,phase=i%72;weather.push({at:new Date(at).toISOString(),region_id:regionId,source:SOURCE,model:MODEL,pressure_msl:i>=104&&i<109?null:Math.round((1014+5*Math.cos(i/16)-2*Math.sin(i/8))*10)/10,temperature_2m:i>=104&&i<109?null:Math.round((8+3*Math.sin((i-6)*Math.PI/12))*10)/10,relative_humidity_2m:i>=104&&i<109?null:Math.round(65+15*Math.cos(i/8)),precipitation:i>=104&&i<109?null:phase<48?0:0.8,weather_code:i>=104&&i<109?null:phase<24?0:phase<48?3:61});if(i%24===0||i%24===12)records.push({observed_at:new Date(at).toISOString(),region_id:regionId,condition:{overall:["good","normal","bad","normal","good"][Math.floor(i/12)%5],symptoms:[],severity:null}})}
 return projectTimeline(records,weather,{start,end,regionId});
}

/* Fixed public place and period. Never uses the person's records or location. */
export const PILOT_REGION="sapporo",PILOT_START="2024-01-15",PILOT_END="2024-01-21";
export function publicPilotData(weather,days=7){
 if(![1,3,7].includes(days))throw Error("Invalid pilot period");
 const end=Date.parse(PILOT_END+"T00:00:00Z")+DAY,start=end-days*DAY,records=[];
 for(let at=start+8*HOUR;at<end;at+=12*HOUR){
  const i=Math.floor((at-Date.parse(PILOT_START+"T00:00:00Z"))/(12*HOUR));
  records.push({observed_at:new Date(at).toISOString(),region_id:PILOT_REGION,condition:{overall:["normal","good","normal","bad","good"][i%5],symptoms:[],severity:null}});
 }
 return projectTimeline(records,weather,{start,end,regionId:PILOT_REGION});
}

/* Select a real hourly slot, including missing hours. Right boundary is exclusive. */
export function hourIndexAtFraction(hours,fraction){
 if(!Number.isInteger(hours)||hours<1||!Number.isFinite(fraction))throw Error("Invalid selection");
 return Math.min(hours-1,Math.max(0,Math.round(fraction*hours)));
}
