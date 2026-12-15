// Fixed synthetic scenarios only; no production store, no real weather or AI.
import {makeRecord} from "../src/model.mjs";
import {newId} from "../src/local-store.mjs";
import {IMPRESSIONS,localDate,shiftDay,recallCandidate,detailPlan,periodDays,samePeriodIds,validateReflection,snoozeUntilDate} from "./reflection-model.mjs";
import {emptyR3,exportBackupV2,importBackupForReview,BACKUP_MAX_BYTES} from "./reflection-storage-contract.mjs";
import {openEvaluationStore} from "./reflection-idb.mjs";
const now=Date.parse("2026-12-15T03:00:00Z"),at=new Date(now).toISOString(),zone="Asia/Tokyo",today=localDate(now,zone),marks={good:"○",normal:"△",bad:"×",variable:"〜",unknown:"？"};
const $=id=>document.getElementById(id),screen=$("trialScreen");
let store,snapshot=null,kind="empty",busy=false,page="setup",draft=null,todayAnswer=null,snooze=null,restoreRaw=null,restoreRevision=null;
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
async function perform(fn,success){if(busy||!store)return;busy=true;render();try{await fn();msg(success)}catch(e){msg(e.message||"保存に失敗しました。入力は保持しています。");}finally{busy=false;render()}}
async function load(){const r=await store.read();if(r.snapshot)assertSynthetic(r.snapshot.content);kind=r.kind;snapshot=r.snapshot;page=kind==="v2"&&snapshot.active?"home":"setup"}
function begin(s,e){draft={start:s,end:e,overall:null,parts:{},idx:0,id:null,returnPage:page};go("period")}
function cancel(){const p=draft.returnPage;draft=null;go(p)}
function offer(){return recallCandidate({pointRecords:content().records,reflections:content().reflections||[],now,timeZone:zone,zoneConfirmed:true,snoozeUntil:snooze})}
function todaySaved(){return content().records.some(r=>localDate(Date.parse(r.observed_at),zone)===today)}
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
  h.append(ul);return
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
$("importTrial").onchange=async()=>{const f=$("importTrial").files[0],box=$("restorePreview");box.replaceChildren();restoreRaw=null;restoreRevision=null;if(!f)return;try{if(f.size>BACKUP_MAX_BYTES)throw Error("2MB以下にしてください");const raw=await f.text(),r=importBackupForReview(raw,{now});assertSynthetic(r.content);restoreRaw=raw;restoreRevision=snapshot.revision;box.append(el("p","時点 "+r.content.records.length+"件 ／ 振り返り "+r.content.reflections.length+"件。現在の架空記録を置き換えます。"),b("確認して復元",()=>perform(async()=>{snapshot=await store.restore(restoreRevision,restoreRaw,true);kind="v2";draft=null;snooze=null;todayAnswer=null;restoreRaw=null;restoreRevision=null;box.replaceChildren();$("importTrial").value="";page="home"},"復元しました"),true),b("取り消す",()=>{restoreRaw=null;restoreRevision=null;box.replaceChildren();$("importTrial").value=""}))}catch(e){msg(e.message);$("importTrial").value=""}};
$("clearTrial").onclick=()=>{if(confirm("評価室の架空記録を全消去しますか？"))perform(async()=>{snapshot=await store.clear(snapshot.revision,true);draft=null;todayAnswer=null;snooze=null;restoreRaw=null;restoreRevision=null;$("restorePreview").replaceChildren();$("importTrial").value="";page="setup"},"評価室を全消去しました")};
try{store=await openEvaluationStore({now:()=>now});await load();render()}catch(e){page="blocked";msg(e.message);render()}
