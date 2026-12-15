// Fixed synthetic scenarios only; no production store, no real weather or AI.
import {reflectionTimeline,WINDOWS} from "./reflection-timeline.mjs";
import {prepareReflectionDraft,syntheticExample} from "./reflection-draft.mjs";
import {makeRecord} from "../src/model.mjs";
import {newId} from "../src/local-store.mjs";
import {IMPRESSIONS,localDate,shiftDay,recallCandidate,detailPlan,periodDays,samePeriodIds,validateReflection,snoozeUntilDate} from "./reflection-model.mjs";
import {emptyR3,exportBackupV2,importBackupForReview,BACKUP_MAX_BYTES} from "./reflection-storage-contract.mjs";
import {openEvaluationStore} from "./reflection-idb.mjs";
const now=Date.parse("2026-12-15T03:00:00Z"),at=new Date(now).toISOString(),zone="Asia/Tokyo",today=localDate(now,zone),marks={good:"○",normal:"△",bad:"×",variable:"〜",unknown:"？"};
const $=id=>document.getElementById(id),screen=$("trialScreen");
let store,snapshot=null,kind="empty",busy=false,page="setup",draft=null,todayAnswer=null,snooze=null,restoreRaw=null,restoreRevision=null,graphDays=30,graphEnd=today,aiRaw="",aiDraft=null;
const msg=s=>$("trialStatus").textContent=s;
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function b(text,fn,primary=false,disabled=false){const e=el("button",text,primary?"primary":"");e.type="button";e.disabled=busy||disabled;e.onclick=fn;return e}
function card(title){const c=el("section",undefined,"trial-card"),h=el("h2",title);h.tabIndex=-1;c.append(h);screen.append(c);return c}
function go(p){page=p;render();screen.querySelector("h2")?.focus()}
function actions(c,...items){const a=el("div",undefined,"trial-actions");a.append(...items);c.append(a)}
function range(s,e){return s===e?s:s+" 〜 "+e}
function choose(c,keys,value,onchange){const a=el("div",undefined,"trial-choices");a.setAttribute("role","group");a.setAttribute("aria-label","架空の体調");for(const k of keys){const e=b("",()=>{onchange(k);render();screen.querySelector('[data-choice="'+k+'"]')?.focus()});e.dataset.choice=k;e.setAttribute("aria-pressed",String(k===value));e.append(el("span",marks[k]),el("strong",IMPRESSIONS[k]));a.append(e)}c.append(a)}
function point(date,overall){return {...makeRecord({id:newId(),observed:date+"T03:00:00Z",recorded:at,updated:at,entryType:"event",regionId:null,timeZone:zone,selected:[],severity:null,overall,factors:[],factorsAbsent:[],memo:""}),input_source:"synthetic"}}
function content(){return snapshot?.content??emptyR3()}
function assertSynthetic(c){
 if(c.records.some(r=>r.input_source!=="synthetic"||r.condition.memo!==""||r.condition.symptoms.length||r.condition.factors.length||r.condition.factors_absent.length||r.region_id!==null||r.time_zone!==zone)||c.reflections?.some(r=>r.input_source!=="synthetic"||r.memo!==""||r.time_zone!==zone)||c.defaultRegion!==""||c.receipts.length)throw Error("この評価室の架空バックアップだけを使用してください");
 return c
}
async function perform(fn,success){if(busy||!store)return;busy=true;render();try{await fn();if(success)msg(success)}catch(e){msg(e.message||"保存に失敗しました。入力は保持しています。");}finally{busy=false;render()}}
async function load(){const r=await store.read();if(r.snapshot)assertSynthetic(r.snapshot.content);kind=r.kind;snapshot=r.snapshot;page=kind==="v2"&&snapshot.active?"home":"setup"}
function begin(s,e){draft={start:s,end:e,overall:null,parts:{},idx:0,id:null,returnPage:page};go("period")}
function cancel(){const p=draft.returnPage;draft=null;go(p)}
function offer(){return recallCandidate({pointRecords:content().records,reflections:content().reflections||[],now,timeZone:zone,zoneConfirmed:true,snoozeUntil:snooze})}
function todaySaved(){return content().records.some(r=>localDate(Date.parse(r.observed_at),zone)===today)}
function timelineCard(c){
 const a=card("体調と振り返りの推移");a.append(el("p","● 時点記録　／　破線の帯：期間の印象。帯は毎日の体調を表すものではありません。","trial-note"));
 const options=el("select");options.id="timelinePeriod";options.setAttribute("aria-label","グラフ表示期間");for(const n of WINDOWS){const o=el("option",n+"日");o.value=n;o.selected=n===graphDays;options.append(o)}options.onchange=()=>{graphDays=+options.value;render();$("timelinePeriod")?.focus()};
 const date=el("input");date.type="date";date.id="timelineEnd";date.max=today;date.value=graphEnd;date.setAttribute("aria-label","グラフの終了日");date.onchange=()=>{try{if(date.value>today)throw Error("試験日までを指定してください");reflectionTimeline([],[],{end:date.value,days:graphDays,zone,now});graphEnd=date.value;render();$("timelineEnd")?.focus()}catch(e){msg(e.message);date.value=graphEnd}};
 actions(a,options,date,b("前の期間",()=>{try{const d=shiftDay(graphEnd,-graphDays);reflectionTimeline([],[],{end:d,days:graphDays,zone,now});graphEnd=d;render()}catch(e){msg(e.message)}}),b("今日まで",()=>{graphEnd=today;render()}));
 const t=reflectionTimeline(c.records,c.reflections,{end:graphEnd,days:graphDays,zone,now});
 a.append(el("p",range(t.start,t.end)+"　時点 "+t.dots.length+"件／振り返り "+t.bands.length+"件","trial-range"));
 const grid=el("div",undefined,"trial-timeline"),pointRow=el("div",undefined,"trial-plot-row");pointRow.setAttribute("aria-label","時点記録");
 const left=el("span","時点","trial-plot-label"),track=el("div",undefined,"trial-plot-track");pointRow.append(left,track);
 for(const d of t.pointDays){const n=d.good+d.normal+d.bad+d.unknown,node=el("span",n>1?String(n):marks[d.good?"good":d.normal?"normal":d.bad?"bad":"unknown"],"trial-point");node.style.left=((d.offset+.5)/t.days*100)+"%";node.setAttribute("aria-label",shiftDay(t.start,d.offset)+" 時点記録 "+n+"件");node.setAttribute("aria-hidden","true");track.append(node)}
 grid.append(pointRow);
 const maxLanes=12;
 for(let i=0;i<Math.min(t.lanes,maxLanes);i++){
  const row=el("div",undefined,"trial-plot-row"),lane=el("div",undefined,"trial-plot-track");row.append(el("span",i===0?"期間":"", "trial-plot-label"),lane);
  for(const band of t.bands.filter(x=>x.lane===i)){const node=el("span",marks[band.impression],"trial-band band-"+band.impression);node.style.left=(band.offset/t.days*100)+"%";node.style.width=(band.length/t.days*100)+"%";node.setAttribute("aria-label",range(band.start,band.end)+" 振り返り "+IMPRESSIONS[band.impression]);node.setAttribute("aria-hidden","true");node.title=node.getAttribute("aria-label");if(band.clippedLeft)node.dataset.left="true";if(band.clippedRight)node.dataset.right="true";lane.append(node);for(const p of band.parts){const detail=el("span",undefined,"trial-part band-"+p.impression);detail.style.left=(p.offset/t.days*100)+"%";detail.style.width=(p.length/t.days*100)+"%";detail.setAttribute("aria-hidden","true");lane.append(detail)}}
  grid.append(row)
 }
 a.append(grid);const pointDetails=el("details");pointDetails.append(el("summary","時点記録の内訳"));const points=el("ul",undefined,"trial-list");for(const d of t.pointDays)points.append(el("li",shiftDay(t.start,d.offset)+"：良い "+d.good+"／普通 "+d.normal+"／悪い "+d.bad+"／未回答 "+d.unknown));pointDetails.append(points);a.append(pointDetails);
 if(t.lanes>maxLanes)a.append(el("p","帯が重なるため、追加の期間は下の一覧で確認できます。","trial-note"));
 const list=el("ul",undefined,"trial-list");for(const band of t.bands){const li=el("li",range(band.start,band.end)+"　"+marks[band.impression]+" "+IMPRESSIONS[band.impression]);for(const p of c.reflections.find(r=>r.reflection_id===band.id).parts)li.append(el("p",range(p.start_date,p.end_date)+"："+IMPRESSIONS[p.impression],"trial-note"));list.append(li)}a.append(list);
 if(t.outsideZone||t.pointOutsideZone)a.append(el("p","異なるタイムゾーンの記録はこの暦日表示から除外しました。","trial-note"));
}
function aiCard(c){
 const a=card("Museなどから架空の振り返り案を取り込む");a.append(el("p","外部送信なし。架空のJSONだけ。内容を確認してから保存します。","trial-note"));
 const raw=el("textarea");raw.id="reflectionAiRaw";raw.rows=4;raw.maxLength=65536;raw.value=aiRaw;raw.setAttribute("aria-label","架空の振り返りJSON");raw.oninput=()=>{aiRaw=raw.value;aiDraft=null;const preview=$("reflectionAiPreview");if(preview)preview.replaceChildren()};a.append(raw);
 const file=el("input");file.type="file";file.id="reflectionAiFile";file.accept=".json,application/json";file.setAttribute("aria-label","架空JSONファイル");file.onchange=async()=>{const f=file.files[0];if(!f)return;if(f.size>65536){msg("64KB以下にしてください");return}try{const capturedRevision=snapshot?.revision,value=await f.text();if(busy||page!=="home"||snapshot?.revision!==capturedRevision||file.files[0]!==f)return;aiRaw=value;aiDraft=null;render()}catch(e){msg(e.message)}};a.append(file);
 actions(a,b("架空サンプルを入れる",()=>{aiRaw=JSON.stringify(syntheticExample(),null,2);aiDraft=null;render()}),b("入力案を確認",async()=>{const captured=aiRaw,rev=snapshot.revision;try{const result=await prepareReflectionDraft(captured,{now,revision:rev});if(busy||page!=="home"||aiRaw!==captured||snapshot?.revision!==rev)return;if(result.status!=="ready_for_review"){aiDraft=null;msg("日付・期間の印象を確認してください。");render();return}aiDraft=result;render();$("reflectionAiPreview")?.focus()}catch(e){aiDraft=null;msg("取り込めません："+e.message);render()}}));
 const box=el("div");box.id="reflectionAiPreview";box.tabIndex=-1;a.append(box);
 if(!aiDraft)return;
 const p=aiDraft.preview;box.append(el("h3","保存前の確認"),el("p",range(p.period_start_date,p.period_end_date)+"　"+IMPRESSIONS[p.overall_impression]));for(const part of p.parts)box.append(el("p",range(part.start_date,part.end_date)+"："+IMPRESSIONS[part.impression]));
 if(samePeriodIds(c.reflections,p).length)box.append(el("p","同じ期間が既にあります。同一案は重複保存せず、異なる案は別記録になります。"));
 actions(box,b("確認して振り返り案を保存",()=>perform(async()=>{const r=await store.commitDraft(snapshot.revision,aiDraft);snapshot=r.snapshot;aiDraft=null;aiRaw="";msg(r.duplicate?(r.exists?"この案は保存済みです。":"この案は処理済みです（削除済み）。"):"振り返り案を保存しました。")},""),true),b("取り消す",()=>{aiDraft=null;render()}));
}

function render(){
 screen.replaceChildren();const c=content(),active=kind==="v2"&&snapshot?.active;
 $("exportTrial").disabled=busy||!active;$("importTrial").disabled=busy||kind!=="v2";$("clearTrial").disabled=busy||kind!=="v2";
 if(page==="blocked"){card("保存状態を確認できません").append(el("p","入力や初期化は行わず、再読み込みしてください。"));return}
 if(page==="setup"){
  const a=card("架空の場面を選ぶ");a.append(el("p","以前の架空記録を1件用意します。空白期間の違いを試せます。","trial-note"));
  if(kind==="v1"){a.append(el("p","旧形式の架空記録が1件以上あります。内容を維持して移行します。"),b("確認して移行",()=>perform(async()=>{snapshot=await store.migrate(snapshot.revision,true);kind="v2";page="home"},"旧形式を移行しました"),true));return}
  const select=el("select");select.id="trialGap";for(const n of [1,3,7,14,15]){const o=el("option",n+"日空いている");o.value=n;if(n===7)o.selected=true;select.append(o)}a.append(select);
  a.append(b("架空の場面を開始",()=>{const gap=+select.value;perform(async()=>{
   if(kind==="empty"){snapshot=await store.seedLegacy({records:[point(shiftDay(today,-gap-1),"normal")],defaultRegion:"",receipts:[]});kind="v1";page="setup";return}
   snapshot=await store.save(snapshot.revision,{...emptyR3(),records:[point(shiftDay(today,-gap-1),"normal")]});page="home"
  },"架空の場面を用意しました")},true));return
 }
 if(page==="home"){
  const a=card("いまの体調は？");const img=el("img");img.src="../assets/icons/chicken-normal.svg";img.alt="";img.className="chicken";a.prepend(img);
  if(!todaySaved()){choose(a,["good","normal","bad"],todayAnswer,k=>todayAnswer=k);a.append(b("今日の架空記録を保存",()=>perform(async()=>{snapshot=await store.save(snapshot.revision,{...c,records:[...c.records,point(today,todayAnswer)]});todayAnswer=null;page="home"},"今日の記録を受け取りました"),true,!todayAnswer))}
  else{a.append(el("p","今日の記録は保存済みです。"));const o=offer();if(o.kind==="offer"&&!draft){const x=card("少し振り返ってみる？");x.append(el("p",range(o.period_start_date,o.period_end_date)+"（"+o.days+"日間）","trial-range"));actions(x,b("振り返る",()=>begin(o.period_start_date,o.period_end_date)),b("今回は振り返らない",()=>{snooze=snoozeUntilDate(today);render()}));}}
  if(draft)actions(a,b("追加途中の内容を再開",()=>go(draft.resume||"optional")),b("追加途中の内容を破棄",()=>go("discard")));
  else a.append(b("期間を選んで振り返る",()=>begin(shiftDay(today,-1),shiftDay(today,-1))));
  const h=card("保存した架空記録");h.append(el("p","時点記録 "+c.records.length+"件 ／ 振り返り "+c.reflections.length+"件"));const ul=el("ul",undefined,"trial-list");
  for(const r of [...c.records].reverse())ul.append(el("li",localDate(Date.parse(r.observed_at),zone)+"　"+marks[r.condition.overall]+" 時点記録"));
  for(const r of [...c.reflections].reverse()){const item=el("li");item.append(el("strong",range(r.period_start_date,r.period_end_date)),el("p",marks[r.overall_impression]+" "+IMPRESSIONS[r.overall_impression]+"　振り返り（詳細"+r.parts.length+"件）"));item.append(b("この振り返りを削除",()=>{if(confirm("この架空の振り返りを削除しますか？"))perform(async()=>{snapshot=await store.save(snapshot.revision,{...c,reflections:c.reflections.filter(v=>v.reflection_id!==r.reflection_id)});if(draft?.id===r.reflection_id)draft=null},"削除しました")}));ul.append(item)}
  h.append(ul);timelineCard(c);aiCard(c);return
 }
 if(page==="discard"){const a=card("追加途中の内容を破棄する？");a.append(el("p","保存済みの概要は残ります。"));actions(a,b("破棄する",()=>{draft=null;go("home")},true),b("戻る",()=>go("home")));return}
 if(page==="period"){const a=card("いつのことを振り返る？");for(const [k,label] of [["start","はじめの日"],["end","おわりの日"]]){const l=el("label",label),i=el("input");i.type="date";i.id="period-"+k;l.htmlFor=i.id;i.max=shiftDay(today,-1);i.value=draft[k];i.onchange=()=>{draft[k]=i.value;draft.overall=null;draft.parts={}};a.append(l,i)}
  a.append(el("p","昨日までの1〜14日間を選べます。","trial-note"),b("この期間で振り返る",()=>{try{periodDays(draft.start,draft.end);if(draft.end>=today)throw Error("昨日までの期間を選んでください");go("summary")}catch(e){msg(e.message)}},true));actions(a,b("今回はやめる",cancel));return}
 if(page==="summary"){const a=card("この期間、どんな感じだった？");a.append(el("p",range(draft.start,draft.end),"trial-range"),el("p","覚えている範囲で大丈夫です。","trial-note"));choose(a,Object.keys(IMPRESSIONS),draft.overall,k=>draft.overall=k);a.append(b("ここまでを記録",()=>go("confirm"),true,!draft.overall));actions(a,b("期間を変える",()=>go("period")),b("今回はやめる",cancel));return}
 if(page==="confirm"){const a=card("この内容を記録する？");a.append(el("p",range(draft.start,draft.end)),el("p",marks[draft.overall]+" "+IMPRESSIONS[draft.overall]),el("p","期間の印象として保存し、日ごとの体調に置き換えません。","trial-note"));
  const duplicate=samePeriodIds(c.reflections,{period_start_date:draft.start,period_end_date:draft.end,time_zone:zone}).length>0;
  if(duplicate)a.append(el("p","同じ期間の振り返りがあります。上書きしません。"));
  a.append(b(duplicate?"別の振り返りとして記録":"この内容で記録",()=>perform(async()=>{const row=validateReflection({reflection_id:newId(),created_at:at,updated_at:at,period_start_date:draft.start,period_end_date:draft.end,time_zone:zone,overall_impression:draft.overall,parts:[],memo:"",schema_version:"0.1",input_source:"synthetic",weather_viewed:null},{now});snapshot=await store.save(snapshot.revision,{...c,reflections:[...c.reflections,row]});draft.id=row.reflection_id;page="optional"},"概要を端末に保存しました"),true));actions(a,b("戻る",()=>go("summary")),b("今回はやめる",cancel));return}
 if(page==="optional"){const a=card("振り返りを記録しました");a.append(el("p",range(draft.start,draft.end)),el("p",marks[draft.overall]+" "+IMPRESSIONS[draft.overall]),el("p","大まかな記録はできています。追加は任意です。","trial-note"));const plan=detailPlan(draft.start,draft.end);actions(a,b("ここまでにする",()=>{draft=null;go("home")},true),...(draft.overall!=="unknown"&&plan.length?[b("詳しく答える",()=>{draft.idx=0;go("part")})]:[]));return}
 if(page==="part"){const plan=detailPlan(draft.start,draft.end),part=plan[draft.idx],a=card("この期間はどうだった？");a.append(el("p",range(part.start_date,part.end_date)+"　"+(draft.idx+1)+"/"+plan.length,"trial-range"));choose(a,Object.keys(IMPRESSIONS),draft.parts[part.start_date],k=>draft.parts[part.start_date]=k);const next=()=>{if(draft.idx+1===plan.length)go("detail-confirm");else{draft.idx++;go("part")}};a.append(b("次へ",next,true,!draft.parts[part.start_date]));actions(a,b("この質問は飛ばす",()=>{delete draft.parts[part.start_date];next()}),b("戻る",()=>{if(draft.idx>0){draft.idx--;go("part")}else go("optional")}),b("あとで続ける",()=>{draft.resume="part";go("home")}));return}
 if(page==="detail-confirm"){const a=card("追加した内容を記録する？");const parts=detailPlan(draft.start,draft.end).filter(p=>draft.parts[p.start_date]).map(p=>({...p,impression:draft.parts[p.start_date]}));for(const p of parts)a.append(el("p",range(p.start_date,p.end_date)+"　"+IMPRESSIONS[p.impression]));a.append(el("p","最初の印象はそのまま残ります。","trial-note"),b("詳細を記録",()=>perform(async()=>{const old=c.reflections.find(r=>r.reflection_id===draft.id);if(!old)throw Error("概要が見つかりません");const row=validateReflection({...old,parts},{now});snapshot=await store.save(snapshot.revision,{...c,reflections:c.reflections.map(r=>r.reflection_id===row.reflection_id?row:r)});draft=null;page="home"},"詳細を端末に保存しました"),true));actions(a,b("戻る",()=>{draft.idx=detailPlan(draft.start,draft.end).length-1;go("part")}),b("あとで続ける",()=>{draft.resume="detail-confirm";go("home")}));return}
}
$("exportTrial").onclick=()=>{try{const raw=exportBackupV2(assertSynthetic(content()),{now}),url=URL.createObjectURL(new Blob([raw],{type:"application/json"})),a=el("a");a.href=url;a.download="wwc-synthetic-reflection-trial.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);msg("架空バックアップを書き出しました")}catch(e){msg(e.message)}};
$("importTrial").onchange=async()=>{const f=$("importTrial").files[0],box=$("restorePreview");box.replaceChildren();restoreRaw=null;restoreRevision=null;if(!f)return;try{if(f.size>BACKUP_MAX_BYTES)throw Error("2MB以下にしてください");const raw=await f.text(),r=importBackupForReview(raw,{now});assertSynthetic(r.content);restoreRaw=raw;restoreRevision=snapshot.revision;box.append(el("p","時点 "+r.content.records.length+"件 ／ 振り返り "+r.content.reflections.length+"件。現在の架空記録を置き換えます。削除済みAI案の受領履歴はリセットされます。"),b("確認して復元",()=>perform(async()=>{snapshot=await store.restore(restoreRevision,restoreRaw,true);kind="v2";draft=null;snooze=null;todayAnswer=null;restoreRaw=null;restoreRevision=null;box.replaceChildren();$("importTrial").value="";aiDraft=null;aiRaw="";page="home"},"復元しました"),true),b("取り消す",()=>{restoreRaw=null;restoreRevision=null;box.replaceChildren();$("importTrial").value=""}))}catch(e){msg(e.message);$("importTrial").value=""}};
$("clearTrial").onclick=()=>{if(confirm("評価室の架空記録を全消去しますか？"))perform(async()=>{snapshot=await store.clear(snapshot.revision,true);draft=null;todayAnswer=null;snooze=null;restoreRaw=null;restoreRevision=null;aiDraft=null;aiRaw="";$("restorePreview").replaceChildren();$("importTrial").value="";page="setup"},"評価室を全消去しました")};
try{store=await openEvaluationStore({now:()=>now});await load();render()}catch(e){page="blocked";msg(e.message);render()}
