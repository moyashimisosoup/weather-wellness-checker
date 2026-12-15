// SVG rendering with DOM methods; no innerHTML and no external chart library.
import {HOUR,DAY,MARKS,LABELS,projectTimeline,previewData,publicPilotData,hourIndexAtFraction,LONG_PERIODS,longPreviewData,overviewTimeline,pressureDelta} from "./timeline.mjs";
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
export function renderRecordTrend(container,records,days=7){if(LONG_PERIODS.includes(days)){renderLongTrend(container,records,[],days);return}if(![1,3,7].includes(days))throw Error("Invalid period");const times=records.map(r=>Date.parse(r.observed_at)).filter(Number.isFinite);if(!times.length){const end=(Math.floor(Date.now()/HOUR)+1)*HOUR,zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";drawTimeline(container,projectTimeline([],[],{start:end-days*DAY,end}),{zone});container.append(elem("p","記録すると、ここに○△×が並びます。","chart-empty"));return}const end=(Math.floor(Math.max(...times)/HOUR)+1)*HOUR;const data=projectTimeline(records,[],{start:end-days*DAY,end});const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";drawTimeline(container,data,{zone})}
export function renderWeatherPreview(container,days){if(LONG_PERIODS.includes(days)){const p=longPreviewData(days);renderLongTrend(container,p.records,p.weather,days,{regionId:p.regionId,end:p.end,weather:true});return}drawTimeline(container,previewData(days),{weather:true})}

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
  const delta=lag=>{const n=pressureDelta(data.hours,index,lag);return n===null?"比較不可":(n>0?"+":"")+n.toFixed(1)+" hPa"};
  const rows=[["気圧",fmt(h.pressure," hPa")],["6時間前との差",delta(6)],["24時間前との差",delta(24)],["気温",fmt(h.temperature," ℃")],["湿度",fmt(h.humidity," %",0)],["降水",fmt(h.precipitation," mm")],["天気",h.weather]];
  const observed=data.observations.filter(o=>o.at>=h.at&&o.at<h.at+HOUR);if(observed.length)rows.push(["この1時間の体調",Object.keys(MARKS).map(k=>{const n=observed.filter(o=>o.rating===k).length;return n?MARKS[k]+" "+n+"件":""}).filter(Boolean).join("・")]);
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

/* Overview + bounded detail: no large SVG with thousands of overlapping observations.
 * Previous/next ranges keep older personal records reachable. Weather sample stays fixed. */
const longState=new WeakMap();
function renderLongTrend(container,records,weatherRows,days,{regionId=null,end=null,weather=false}={}){
 const times=records.map(r=>Date.parse(r.observed_at)).filter(Number.isFinite);
 const latest=end??(Math.floor((times.length?Math.max(...times):Date.now())/HOUR)+1)*HOUR;
 const earliest=times.length?Math.min(...times):latest;
 const saved=longState.get(container);
 let offset=saved?.days===days&&!weather?Math.max(0,saved.offset):0;
 let selected=saved?.days===days?saved.selected:null;
 const zone=weather?"Asia/Tokyo":Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
 const date=new Intl.DateTimeFormat("ja-JP",{timeZone:zone,year:"numeric",month:"numeric",day:"numeric"});
 const range=(a,b)=>date.format(a)+" 〜 "+date.format(b-1);
 const short=new Intl.DateTimeFormat("ja-JP",{timeZone:zone,month:"numeric",day:"numeric"});
 container.replaceChildren();
 const nav=elem("div",undefined,"long-range-nav"),previous=elem("button","‹ 前へ"),next=elem("button","次へ ›"),period=elem("strong",undefined,"long-range-label");
 previous.type=next.type="button";previous.setAttribute("aria-label","前の表示期間");next.setAttribute("aria-label","次の表示期間");
 if(!weather){nav.append(previous,period,next);container.append(nav)}else container.append(period);
 const overview=elem("div",undefined,"long-overview"),choose=elem("div",undefined,"long-choose"),label=elem("label","詳しく見る期間"),select=elem("select"),detail=elem("div",undefined,"long-detail"),back=elem("button","‹"),forward=elem("button","›");
 select.setAttribute("aria-label","詳しく見る期間");back.type=forward.type="button";back.setAttribute("aria-label","前の詳細期間");forward.setAttribute("aria-label","次の詳細期間");
 label.append(select);choose.append(back,label,forward);
 container.append(overview,choose,detail);
 let detailWindows=[],rangeStart,rangeEnd;
 function drawDetail(){
  selected=Math.max(0,Math.min(detailWindows.length-1,Number(select.value)||0));const w=detailWindows[selected];back.disabled=selected===0;forward.disabled=selected===detailWindows.length-1;
  longState.set(container,{days,offset,selected});detail.replaceChildren();detail.append(elem("h3",range(w.start,w.end),"long-detail-title"));
  const plot=elem("div");detail.append(plot);drawTimeline(plot,projectTimeline(records,weatherRows,{...w,regionId}),{weather,zone});
  overview.querySelectorAll("[data-long-bin]").forEach(e=>{const at=Number(e.getAttribute("data-long-bin"));e.setAttribute("opacity",at>=w.start&&at<w.end?"1":".55")});
 }
 function drawOverview(){
  rangeEnd=latest-offset*days*DAY;rangeStart=rangeEnd-days*DAY;period.textContent=range(rangeStart,rangeEnd);previous.disabled=weather||earliest>=rangeStart;next.disabled=offset===0;
  const bins=overviewTimeline(records,weatherRows,{start:rangeStart,end:rangeEnd,regionId,stepDays:days===30?1:7});
  detailWindows=overviewTimeline([],[],{start:rangeStart,end:rangeEnd,stepDays:7}).map(({start,end})=>({start,end}));
  overview.replaceChildren();const svg=node("svg",{viewBox:"0 0 340 "+(weather?180:112),role:"img","aria-label":weather?"長期気圧範囲と体調記録件数":"長期体調記録件数"});
  const left=30,right=330,span=(right-left)/bins.length,baseY=weather?152:84,barHeight=48;
  const counts=bins.map(b=>Object.values(b.counts).reduce((a,n)=>a+n,0)),maxCount=Math.max(1,...counts);
  const pressure=bins.filter(b=>b.covered),lo=pressure.length?Math.floor(Math.min(...pressure.map(b=>b.min))/2)*2:1010,hi=pressure.length?Math.max(lo+2,Math.ceil(Math.max(...pressure.map(b=>b.max))/2)*2):1016;
  const py=p=>14+(hi-p)/(hi-lo)*68;
  if(weather){for(const p of [lo,hi])svg.append(node("line",{x1:left,x2:right,y1:py(p),y2:py(p),class:"chart-grid"}),node("text",{x:left-3,y:py(p)+3,"text-anchor":"end",class:"chart-label"},p));}
  svg.append(node("line",{x1:left,x2:right,y1:baseY,y2:baseY,class:"chart-grid"}));
  bins.forEach((b,i)=>{
   const x=left+(i+.5)*span,g=node("g",{"data-long-bin":b.start});
   if(weather&&b.covered){g.append(node("line",{x1:x,x2:x,y1:py(b.max),y2:py(b.min),stroke:"#507C9D","stroke-width":Math.max(1,Math.min(3,span/3))}),node("circle",{cx:x,cy:py(b.mean),r:Math.max(1,Math.min(2.2,span/4)),fill:"#426C8C"}))}
   let y=baseY;for(const k of Object.keys(MARKS)){const n=b.counts[k];if(!n)continue;const h=n/maxCount*barHeight;y-=h;g.append(node("rect",{x:x-Math.max(1,span*.35),y,width:Math.max(2,span*.7),height:h,fill:color[k],rx:Math.min(1,span/4)}))}
   g.append(node("title",{},range(b.start,b.end)+" "+Object.keys(MARKS).map(k=>LABELS[k]+b.counts[k]+"件").join("、")+(weather?" 気圧 "+b.covered+"/"+b.expected+"時間":"")));svg.append(g)
  });
  for(const [x,at,anchor] of [[left,rangeStart,"start"],[(left+right)/2,rangeStart+(rangeEnd-rangeStart)/2,"middle"],[right,rangeEnd-1,"end"]])svg.append(node("text",{x,y:baseY+17,"text-anchor":anchor,class:"chart-label"},short.format(at)));
  overview.append(svg,elem("p",(weather?"気圧：範囲と平均（取得できた時間のみ）・":"")+ (days===30?"1日":"最大7日")+"ごとの記録件数。空欄は未記録。","fieldnote"));
  const legend=elem("p",undefined,"long-legend");for(const k of Object.keys(MARKS)){const e=elem("span",MARKS[k]+" "+LABELS[k]);e.style.color=color[k];legend.append(e)}overview.append(legend);
  select.replaceChildren(...detailWindows.map((w,i)=>{const o=elem("option",range(w.start,w.end));o.value=String(i);return o}));
  select.value=String(selected===null?detailWindows.length-1:Math.min(detailWindows.length-1,selected));drawDetail();
 }
 previous.onclick=()=>{offset++;selected=null;drawOverview()};next.onclick=()=>{offset=Math.max(0,offset-1);selected=null;drawOverview()};
 select.onchange=drawDetail;back.onclick=()=>{select.value=String(selected-1);drawDetail()};forward.onclick=()=>{select.value=String(selected+1);drawDetail()};drawOverview();
}
