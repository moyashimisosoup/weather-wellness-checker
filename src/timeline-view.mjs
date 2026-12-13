// SVG rendering with DOM methods; no innerHTML and no external chart library.
import {HOUR,DAY,MARKS,LABELS,projectTimeline,previewData} from "./timeline.mjs";
const NS="http://www.w3.org/2000/svg",W=340,L=38,R=10;
const color={good:"#426C8C",normal:"#526775",bad:"#A6574D",unknown:"#7C8790"};
function node(tag,attrs={},text){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e}
function elem(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
const dateLabel=(t,zone)=>new Intl.DateTimeFormat("ja-JP",{timeZone:zone,month:"numeric",day:"numeric",hour:"2-digit",hourCycle:"h23"}).format(t);
export function drawTimeline(container,data,{weather=false,zone="Asia/Tokyo"}={}){
 container.replaceChildren();
 const height=weather?244:132,top=weather?150:12,bottom=height-27;
 const svg=node("svg",{viewBox:"0 0 "+W+" "+height,role:"img","aria-label":weather?"架空の気圧と体調の推移":"体調記録の時系列"});
 svg.append(node("title",{},weather?"架空例：気圧と体調の推移":"体調の推移（記録時点）"));
 const x=t=>L+(t-data.start)/(data.end-data.start)*(W-L-R);
 const label=(px,py,t,anchor="start",cls="chart-label")=>node("text",{x:px,y:py,"text-anchor":anchor,class:cls},t);
 for(let i=0;i<=2;i++){const t=data.start+(data.end-data.start)*i/2,px=x(t);svg.append(node("line",{x1:px,y1:weather?18:top,x2:px,y2:bottom,class:"chart-grid"}),label(px,height-7,dateLabel(t,zone),i===0?"start":i===2?"end":"middle"))}
 if(weather){
  const y=v=>108-(v-data.low)/(data.high-data.low)*84;
  for(const value of [data.high,(data.high+data.low)/2,data.low]){svg.append(node("line",{x1:L,y1:y(value),x2:W-R,y2:y(value),class:"chart-grid"}),label(L-4,y(value)+4,value,"end"))}
  svg.append(label(2,13,"hPa"));
  for(const segment of data.segments){if(segment.length===1){const v=segment[0];svg.append(node("circle",{cx:x(v.at),cy:y(v.pressure),r:2.2,fill:"#507C9D"}))}else svg.append(node("polyline",{points:segment.map(v=>x(v.at)+","+y(v.pressure)).join(" "),fill:"none",stroke:"#507C9D","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round"}))}
  for(let t=data.start;t<data.end;t+=DAY){const v=data.hours.find(h=>h.at===t+12*HOUR);if(v)svg.append(label(x(t+12*HOUR),128,v.weather,"middle","chart-weather"))}
 }
 const ratings=Object.keys(MARKS),lanes=(bottom-top)/4;
 for(const [i,k] of ratings.entries()){const y=top+lanes*(i+.5);svg.append(label(L-7,y+4,MARKS[k],"end"),node("line",{x1:L,y1:y,x2:W-R,y2:y,class:"chart-grid"}));}
 // Plot events in time bins only to avoid unreadable overlaps, retaining counts.
 const bins=new Map();for(const o of data.observations){const i=ratings.indexOf(o.rating),bin=Math.floor((o.at-data.start)/(data.end-data.start)*48),key=i+"|"+bin;const b=bins.get(key)||{i,bin,n:0};b.n++;bins.set(key,b)}
 for(const b of bins.values()){const k=ratings[b.i],px=L+(b.bin+.5)/48*(W-L-R),py=top+lanes*(b.i+.5);const e=node("text",{x:px,y:py+4,"text-anchor":"middle",fill:color[k],"font-size":13,"font-weight":700},b.n===1?MARKS[k]:String(b.n));e.append(node("title",{},LABELS[k]+" "+b.n+"件"));svg.append(e)}
 container.append(svg);
 const legend=elem("p",Object.keys(MARKS).map(k=>MARKS[k]+" "+LABELS[k]+" "+data.counts[k]+"件").join("　"),"chart-legend");container.append(legend);
 container.append(elem("p",zone+" 表示・点は記録時刻。密集した記録は同じ区間の件数で表示。"+(weather?" 気圧取得相当 "+data.covered+"/"+data.hours.length+"時間（欠測は線を切断）。":""),"fieldnote"));
}
export function renderRecordTrend(container,records){const times=records.map(r=>Date.parse(r.observed_at)).filter(Number.isFinite);if(!times.length){container.replaceChildren(elem("p","まだ記録がありません","fieldnote"));return}const end=(Math.floor(Math.max(...times)/HOUR)+1)*HOUR;const data=projectTimeline(records,[],{start:end-7*DAY,end});const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";drawTimeline(container,data,{zone})}
export function renderWeatherPreview(container,days){drawTimeline(container,previewData(days),{weather:true})}
