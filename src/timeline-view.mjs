// SVG rendering with DOM methods; no innerHTML and no external chart library.
import {HOUR,DAY,MARKS,LABELS,projectTimeline,previewData,publicPilotData,hourIndexAtFraction} from "./timeline.mjs";
const NS="http://www.w3.org/2000/svg",W=340,L=38,R=10;
const color={good:"#426C8C",normal:"#526775",bad:"#A6574D",unknown:"#7C8790"};
function node(tag,attrs={},text){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e}
function elem(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
// Original 16x16 pixel paths. Drawn only from explicit weather categories.
const pixelWeather={
 "晴":[["#C88D39","M7 0h2v3H7zM7 13h2v3H7zM0 7h3v2H0zM13 7h3v2h-3zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2z"],["#E4BA69","M6 4h4v1h2v6h-2v1H6v-1H4V5h2z"]],
 "曇":[["#7893A6","M5 4h5v2h3v2h2v5H1V8h2V6h2z"],["#DCE6EB","M5 5h5v2h3v2h1v3H2V9h2V7h1z"]],
 "雨":[["#7893A6","M5 1h5v2h3v2h2v5H1V5h2V3h2z"],["#DCE6EB","M5 2h5v2h3v2h1v3H2V6h2V4h1z"],["#507C9D","M3 11h2v3H3zM7 12h2v3H7zM11 11h2v3h-2z"]],
 "雪":[["#7893A6","M5 1h5v2h3v2h2v5H1V5h2V3h2z"],["#DCE6EB","M5 2h5v2h3v2h1v3H2V6h2V4h1z"],["#507C9D","M3 12h2v2H3zM7 14h2v2H7zM11 12h2v2h-2z"]],
 "霧":[["#8295A2","M1 3h12v2H1zM3 7h12v2H3zM1 11h12v2H1z"]],
 "雷":[["#7893A6","M5 1h5v2h3v2h2v4H1V5h2V3h2z"],["#D4A348","M8 6h4L9 10h3l-6 6 2-5H5z"]]
};
function weatherIcon(kind,x,y,size){
 const g=node("g",{transform:"translate("+x+" "+y+") scale("+size/16+")",class:"weather-icon","data-weather":kind,role:"img","aria-label":kind,"shape-rendering":"crispEdges"});
 g.append(node("title",{},kind));
 if(Object.hasOwn(pixelWeather,kind))for(const [fill,d] of pixelWeather[kind])g.append(node("path",{fill,d}));
 else g.append(node("path",{fill:"#8295A2",d:"M4 7h8v2H4z"}));
 return g;
}
const dateLabel=(t,zone)=>new Intl.DateTimeFormat("ja-JP",{timeZone:zone,month:"numeric",day:"numeric",hour:"2-digit",hourCycle:"h23"}).format(t);
export function drawTimeline(container,data,{weather=false,zone="Asia/Tokyo",publicPilot=false}={}){
 container.replaceChildren();
 const height=weather?282:158,top=weather?172:12,bottom=height-29;
 const svg=node("svg",{viewBox:"0 0 "+W+" "+height,role:"img","aria-label":weather?(publicPilot?"公開地点の過去気象と架空体調":"架空の気圧と体調の推移"):"体調記録の時系列"});
 svg.append(node("title",{},weather?(publicPilot?"実気象・架空体調の評価例":"架空例：気圧と体調の推移"):"体調の推移（記録時点）"));
 const x=t=>L+(t-data.start)/(data.end-data.start)*(W-L-R);
 const label=(px,py,t,anchor="start",cls="chart-label")=>node("text",{x:px,y:py,"text-anchor":anchor,class:cls},t);
 for(let i=0;i<=2;i++){const t=data.start+(data.end-data.start)*i/2,px=x(t);svg.append(node("line",{x1:px,y1:weather?18:top,x2:px,y2:bottom,class:"chart-grid"}),label(px,height-7,dateLabel(t,zone),i===0?"start":i===2?"end":"middle"))}
 if(weather){
  const y=v=>108-(v-data.low)/(data.high-data.low)*84;
  for(const value of [data.high,(data.high+data.low)/2,data.low]){svg.append(node("line",{x1:L,y1:y(value),x2:W-R,y2:y(value),class:"chart-grid"}),label(L-4,y(value)+4,value,"end"))}
  svg.append(label(2,13,"hPa"));
  for(const segment of data.segments){if(segment.length===1){const v=segment[0];svg.append(node("circle",{cx:x(v.at),cy:y(v.pressure),r:2.2,fill:"#507C9D"}))}else svg.append(node("polyline",{points:segment.map(v=>x(v.at)+","+y(v.pressure)).join(" "),fill:"none",stroke:"#507C9D","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round"}))}
  // Sample at evenly spaced representative hours, never an invented daily summary.
  const step=data.end-data.start===DAY?6*HOUR:DAY;
  for(let t=data.start;t<data.end;t+=step){const at=t+step/2,v=data.hours.find(h=>h.at===at);if(v){svg.append(weatherIcon(v.weather,x(at)-10,124,20),label(x(at),158,v.weather,"middle","chart-weather"))}}
 }
 const ratings=Object.keys(MARKS),lanes=(bottom-top)/4;
 for(const [i,k] of ratings.entries()){const y=top+lanes*(i+.5);svg.append(label(L-7,y+4,MARKS[k],"end"),node("line",{x1:L,y1:y,x2:W-R,y2:y,class:"chart-grid"}));}
 // Plot events in time bins only to avoid unreadable overlaps, retaining counts.
 const bins=new Map();for(const o of data.observations){const i=ratings.indexOf(o.rating),bin=Math.floor((o.at-data.start)/(data.end-data.start)*48),key=i+"|"+bin;const b=bins.get(key)||{i,bin,n:0,at:o.at};b.n++;bins.set(key,b)}
 for(const b of bins.values()){const k=ratings[b.i],px=b.n===1?x(b.at):L+(b.bin+.5)/48*(W-L-R),py=top+lanes*(b.i+.5);const e=node("text",{x:px,y:py+4,"text-anchor":"middle",fill:color[k],"font-size":13,"font-weight":700},b.n===1?MARKS[k]:String(b.n));e.append(node("title",{},LABELS[k]+" "+b.n+"件"));svg.append(e)}
 if(weather)attachWeatherCursor(container,svg,data,{x,bottom,zone});else container.append(svg);
 const legend=elem("p",Object.keys(MARKS).map(k=>MARKS[k]+" "+LABELS[k]+" "+data.counts[k]+"件").join("　"),"chart-legend");container.append(legend);
 container.append(elem("p",zone+" 表示・点は記録時刻。密集した記録は同じ区間の件数で表示。"+(weather?" 気圧 "+data.covered+"/"+data.hours.length+"時間（"+(publicPilot?"ERA5推定値":"架空")+"・欠測は線を切断）。天気は代表時刻の表示。":""),"fieldnote"));
}
export function renderRecordTrend(container,records,days=7){if(![1,3,7].includes(days))throw Error("Invalid period");const times=records.map(r=>Date.parse(r.observed_at)).filter(Number.isFinite);if(!times.length){const end=(Math.floor(Date.now()/HOUR)+1)*HOUR,zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";drawTimeline(container,projectTimeline([],[],{start:end-days*DAY,end}),{zone});container.append(elem("p","記録すると、ここに○△×が並びます。","chart-empty"));return}const end=(Math.floor(Math.max(...times)/HOUR)+1)*HOUR;const data=projectTimeline(records,[],{start:end-days*DAY,end});const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";drawTimeline(container,data,{zone})}
export function renderWeatherPreview(container,days){drawTimeline(container,previewData(days),{weather:true})}

export function renderPublicPilot(container,rows,days){drawTimeline(container,publicPilotData(rows,days),{weather:true,publicPilot:true})}

/* One shared cursor for real public-pilot and fully synthetic weather charts.
 * No interpolation, no fetching, no modification of observations.
 */
function attachWeatherCursor(container,svg,data,{x,bottom,zone}){
 const wrap=elem("div",undefined,"chart-interactive"),tip=elem("div",undefined,"chart-tooltip");
 tip.hidden=true;tip.setAttribute("aria-hidden","true");
 const date=elem("strong",undefined,"cursor-date"),values=elem("div",undefined,"cursor-values");
 tip.append(date,values);
 const line=node("line",{class:"chart-crosshair",x1:L,x2:L,y1:18,y2:bottom,visibility:"hidden","pointer-events":"none"});
 const dot=node("circle",{class:"chart-cursor-dot",r:3.6,visibility:"hidden","pointer-events":"none"});
 const hit=node("rect",{x:L,y:12,width:W-L-R,height:bottom-12,fill:"transparent",class:"chart-cursor-hit",tabindex:0,role:"slider","aria-label":"気象の時間選択","aria-valuemin":0,"aria-valuemax":data.hours.length-1,"aria-valuenow":0,"aria-valuetext":"未選択。左右キーで1時間移動"});
 svg.append(line,dot,hit);
 // The SVG contains an interactive control, so do not flatten it to role=img.
 svg.setAttribute("role","group");
 wrap.append(svg,tip);container.append(wrap);
 const controls=elem("div",undefined,"chart-cursor-controls");
 const help=elem("span","タップ・スライド／左右キーで時刻を選択","fieldnote");
 const clear=elem("button","選択解除","chart-cursor-clear");clear.type="button";clear.disabled=true;
 controls.append(help,clear);container.append(controls);
 let index=0,pinned=false,active=null,shown=false;
 const fullDate=new Intl.DateTimeFormat("ja-JP",{timeZone:zone,month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const fmt=(n,unit,digits=1)=>Number.isFinite(n)?n.toFixed(digits)+unit:"未取得";
 function select(i){
  index=Math.max(0,Math.min(data.hours.length-1,i));const h=data.hours[index],px=x(h.at);
  line.setAttribute("x1",px);line.setAttribute("x2",px);line.setAttribute("visibility","visible");
  if(Number.isFinite(h.pressure)){dot.setAttribute("cx",px);dot.setAttribute("cy",108-(h.pressure-data.low)/(data.high-data.low)*84);dot.setAttribute("visibility","visible")}else dot.setAttribute("visibility","hidden");
  date.textContent=fullDate.format(h.at);
  const rows=[["気圧",fmt(h.pressure," hPa")],["気温",fmt(h.temperature," ℃")],["湿度",fmt(h.humidity," %",0)],["降水",fmt(h.precipitation," mm")],["天気",h.weather]];
  values.replaceChildren(...rows.map(([k,value])=>{const row=elem("div");row.append(elem("span",k),elem("b",value));return row}));
  // Place the bubble on the opposite side of the chart, not outside the card.
  tip.classList.toggle("cursor-left",px>(L+W-R)/2);
  tip.hidden=false;shown=true;clear.disabled=false;
  hit.setAttribute("aria-valuenow",index);
  hit.setAttribute("aria-valuetext",date.textContent+"、"+rows.map(r=>r.join(" ")).join("、"));
 }
 function hide(){pinned=false;shown=false;line.setAttribute("visibility","hidden");dot.setAttribute("visibility","hidden");tip.hidden=true;clear.disabled=true;hit.setAttribute("aria-valuetext","未選択。左右キーで1時間移動")}
 function pointerIndex(e){const box=hit.getBoundingClientRect();return box.width>0?hourIndexAtFraction(data.hours.length,(e.clientX-box.left)/box.width):index}
 hit.addEventListener("pointerdown",e=>{
  if(e.pointerType==="mouse"&&e.button!==0)return;
  if(active!==null)return;
  pinned=true;active=e.pointerId;select(pointerIndex(e));
  if(e.pointerType!=="mouse")try{hit.setPointerCapture(e.pointerId)}catch{}
 });
 hit.addEventListener("pointermove",e=>{if(active===e.pointerId||active===null&&e.pointerType==="mouse")select(pointerIndex(e))});
 function end(e){if(active===e.pointerId)active=null}
 hit.addEventListener("pointerup",e=>{if(active===e.pointerId)select(pointerIndex(e));end(e)});
 hit.addEventListener("pointercancel",end);hit.addEventListener("lostpointercapture",end);
 hit.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse"){end(e);if(!pinned)hide()}});
 hit.addEventListener("focus",()=>{if(!shown)select(index)});
 hit.addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();hide();return}
  const next={ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,Home:0,End:data.hours.length-1,PageUp:index+24,PageDown:index-24}[e.key];
  if(next===undefined)return;e.preventDefault();pinned=true;select(next);
 });
 clear.addEventListener("click",hide);
}
