// Ordinary app recall controller. Synthetic evaluation only; no weather or network.
import {IMPRESSIONS,localDate,shiftDay,periodDays,detailPlan,recallCandidate,validateReflection,samePeriodIds,snoozeUntilDate} from "../evaluation/reflection-model.mjs";
import {reflectionTimeline,WINDOWS} from "../evaluation/reflection-timeline.mjs";
import {newId} from "./local-store.mjs";
const $=id=>document.getElementById(id),marks={good:"○",normal:"△",bad:"×",variable:"〜",unknown:"？"};
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone;
const range=(s,e)=>s===e?s:s+"〜"+e;
export function createRecallUI({getState,commit,now=()=>Date.now()}){
 const dlg=$("recallDialog"),body=$("recallBody"),invite=$("recallInvite"),history=$("recallHistory"),chart=$("recallChart");
 const prefKey="wwc-recall-pref:"+new URL(".",location.href).pathname;
 let pref={zone:null,snooze:null,invite:true},draft=null,step="period",working=false,offered=false,chartDays=30,chartEnd=null;
 try{const p=JSON.parse(localStorage.getItem(prefKey)||"null");if(p&&(p.zone===null||typeof p.zone==="string")&&(p.snooze===null||/^\d{4}-\d{2}-\d{2}$/.test(p.snooze)))pref={zone:p.zone,snooze:p.snooze,invite:p.invite!==false}}catch{}
 function setPref(p){pref=p;try{localStorage.setItem(prefKey,JSON.stringify(pref))}catch{}}
 function clearPrefs(){pref={zone:null,snooze:null,invite:true};try{localStorage.removeItem(prefKey)}catch{}draft=null;offered=false;chartEnd=null;if(dlg.open)dlg.close();refresh()}
 const today=()=>localDate(now(),zone()),state=()=>getState();
 function btn(label,fn,{primary=false,disabled=false}={}){const b=node("button",label,primary?"primary":"");b.type="button";b.disabled=working||disabled;b.onclick=fn;return b}
 function actions(...items){const a=node("div",undefined,"recall-actions");a.append(...items);body.append(a)}
 function title(t){const h=node("h2",t);h.tabIndex=-1;body.append(h)}
 function say(t){$("recallStatus").textContent=t}
 function show(s){step=s;renderDialog();body.querySelector("h2")?.focus()}
 function choices(value,fn){const a=node("div",undefined,"recall-choices");a.setAttribute("role","group");a.setAttribute("aria-label","期間の印象");for(const k of Object.keys(IMPRESSIONS)){const b=btn("",()=>{fn(k);renderDialog();body.querySelector('[data-impression="'+k+'"]')?.focus()});b.dataset.impression=k;b.setAttribute("aria-pressed",String(k===value));b.append(node("strong",marks[k]),node("span",IMPRESSIONS[k]));a.append(b)}body.append(a)}
 function canOpen(){return !state().blocked&&!state().busy&&!working}
 function begin(start,end,old=null){
  if(!canOpen())return;
  if(draft&&!confirm("途中の入力を破棄しますか？ 保存済みの記録は残ります。")){if(!dlg.open)dlg.showModal();renderDialog();return}
  const z=old?.time_zone||zone();draft={start,end,z,overall:old?.overall_impression??null,parts:old?Object.fromEntries(old.parts.map(p=>[p.start_date,p.impression])):{},memo:old?.memo??"",id:old?.reflection_id??null,old,idx:0,saved:false};
  say("");if(!dlg.open)dlg.showModal();show(old?"summary":"period")
 }
 function openManual(){if(draft){if(!dlg.open)dlg.showModal();renderDialog();return}const d=shiftDay(today(),-1);begin(d,d)}
 function finish(){draft=null;say("");dlg.close();refresh()}
 function pause(){dlg.close();refresh()}
 async function save(fn,nextStep,message){if(working||!canOpen())return;working=true;renderDialog();try{await fn();say(message);if(nextStep==="finish")finish();else show(nextStep)}catch(e){say(e.message||"保存できませんでした。入力は残しています。")}finally{working=false;refresh();if(dlg.open)renderDialog()}}
 function makeRow(parts=[]){const old=draft.old,at=new Date(now()).toISOString();return validateReflection({reflection_id:draft.id||newId(),created_at:old?.created_at||at,updated_at:at,period_start_date:draft.start,period_end_date:draft.end,time_zone:draft.z,overall_impression:draft.overall,parts,memo:draft.memo,schema_version:"0.1",input_source:old?.input_source||"manual",weather_viewed:null},{now:now()})}
 function chosenParts(){return detailPlan(draft.start,draft.end).filter(p=>draft.parts[p.start_date]).map(p=>({...p,impression:draft.parts[p.start_date]}))}
 function writeRow(row){const rs=state().content.reflections;if(draft.id&&!rs.some(r=>r.reflection_id===draft.id))throw Error("保存済みの記録がありません。再読み込みしてください");return commit([...rs.filter(r=>r.reflection_id!==row.reflection_id),row])}
 function renderDialog(){
  if(!draft)return;body.replaceChildren();
  if(step==="period"){
   title("いつのことを振り返る？");body.append(node("p","昨日までの1〜14日間。覚えている範囲で大丈夫です。","fieldnote"));
   for(const [k,label] of [["start","はじめの日"],["end","おわりの日"]]){const l=node("label",label),i=node("input");i.type="date";i.id="recall-"+k;l.htmlFor=i.id;i.value=draft[k];i.max=shiftDay(localDate(now(),draft.z),-1);i.onchange=()=>{draft[k]=i.value};body.append(l,i)}
   body.append(node("p","日付の基準："+draft.z,"fieldnote"));
   actions(btn("この期間で振り返る",()=>{try{periodDays(draft.start,draft.end);if(draft.end>=localDate(now(),draft.z))throw Error("昨日までの期間を選んでください");setPref({zone:draft.z,snooze:pref.zone===draft.z?pref.snooze:null});show("summary")}catch(e){say(e.message)}},{primary:true}),btn("今回はやめる",finish));return
  }
  if(step==="summary"){
   title("この期間、どんな感じだった？");body.append(node("p",range(draft.start,draft.end),"fieldnote"));choices(draft.overall,k=>draft.overall=k);
   actions(btn("ここまでを記録",()=>show("confirm"),{primary:true,disabled:!draft.overall}),...(draft.old?[]:[btn("期間を変える",()=>show("period"))]),btn("今回はやめる",finish));return
  }
  if(step==="confirm"){
   title("この内容を記録する？");body.append(node("p",range(draft.start,draft.end)+"　"+marks[draft.overall]+" "+IMPRESSIONS[draft.overall]),node("p","日ごとの体調に置き換えません。","fieldnote"));
   if(samePeriodIds(state().content.reflections,{period_start_date:draft.start,period_end_date:draft.end,time_zone:draft.z},{excludeId:draft.id}).length)body.append(node("p","同じ期間の別の振り返りがあります。上書きしません。"));
   if(state().persistent&&state().version!==2)body.append(node("p","確認すると保存形式を更新します。旧版では新しい保存形式を読めません。事前にバックアップできます。","fieldnote"));
   actions(btn("この内容で記録",()=>save(async()=>{const row=makeRow(draft.old?chosenParts():[]);await writeRow(row);draft.id=row.reflection_id;draft.old=row;draft.saved=true},"optional","振り返りを記録しました"),{primary:true}),btn("戻る",()=>show("summary")),btn("今回はやめる",finish));return
  }
  if(step==="optional"){
   title("振り返りを記録しました");body.append(node("p","大まかな記録はできています。追加は任意です。"));const plan=detailPlan(draft.start,draft.end),memo=periodDays(draft.start,draft.end)>=8;
   actions(btn("ここまでにする",finish,{primary:true}),...(draft.overall!=="unknown"&&(plan.length||memo)?[btn("詳しく答える",()=>{draft.idx=0;show(plan.length?"part":"memo")})]:[]));return
  }
  if(step==="part"){
   const plan=detailPlan(draft.start,draft.end),p=plan[draft.idx];title("この期間はどうだった？");body.append(node("p",range(p.start_date,p.end_date)+"　"+(draft.idx+1)+"/"+plan.length,"fieldnote"));choices(draft.parts[p.start_date],k=>draft.parts[p.start_date]=k);
   const next=()=>draft.idx+1===plan.length?show("detail-confirm"):(draft.idx++,show("part"));
   actions(btn("次へ",next,{primary:true,disabled:!draft.parts[p.start_date]}),btn("この質問は飛ばす",()=>{delete draft.parts[p.start_date];next()}),btn("戻る",()=>draft.idx>0?(draft.idx--,show("part")):show("optional")),btn("あとで続ける",pause));return
  }
  if(step==="memo"){
   title("覚えていることがあれば");body.append(node("p","任意・架空の内容だけ。","fieldnote"));const t=node("textarea");t.maxLength=1000;t.rows=3;t.value=draft.memo;t.setAttribute("aria-label","架空の振り返りメモ");t.oninput=()=>draft.memo=t.value;body.append(t);actions(btn("確認へ",()=>show("detail-confirm"),{primary:true}),btn("あとで続ける",pause),btn("戻る",()=>show("optional")));return
  }
  if(step==="detail-confirm"){
   title("追加した内容を記録する？");for(const p of chosenParts())body.append(node("p",range(p.start_date,p.end_date)+"："+IMPRESSIONS[p.impression]));if(draft.memo)body.append(node("p",draft.memo));body.append(node("p","最初の印象はそのまま残ります。","fieldnote"));actions(btn("詳細を記録",()=>save(()=>writeRow(makeRow(chosenParts())),"finish","詳細を記録しました"),{primary:true}),btn("戻る",()=>show(detailPlan(draft.start,draft.end).length?"part":"memo")),btn("あとで続ける",pause));return
  }
 }
 function candidate(){const c=state().content;return recallCandidate({pointRecords:c.records,reflections:c.reflections,now:now(),timeZone:zone(),zoneConfirmed:true,snoozeUntil:pref.zone===zone()?pref.snooze:null})}
 function offerAfterSave(){offered=true;refresh()}
 function refresh(){
  const s=state(),c=s.content;invite.replaceChildren();invite.hidden=true;
  if(offered&&pref.invite!==false&&!s.blocked&&!s.busy&&!working&&!draft){try{const o=candidate();if(o.kind==="offer"){invite.hidden=false;invite.append(node("p","少し振り返ってみる？","fieldnote"),btn("振り返る",()=>begin(o.period_start_date,o.period_end_date)),btn("今回は振り返らない",()=>{setPref({...pref,zone:zone(),snooze:snoozeUntilDate(today())});offered=false;refresh()}))}}catch{}}
  $("openRecall").disabled=s.blocked||s.busy||working;$("openRecall").textContent=draft?"途中の振り返りを開く":"期間を選んで振り返る";
  history.replaceChildren();history.hidden=!c.reflections.length;
  if(c.reflections.length){history.append(node("h3","振り返り "+c.reflections.length+"件"));for(const r of [...c.reflections].sort((a,b)=>b.period_end_date.localeCompare(a.period_end_date))){const a=node("article",undefined,"recall-record");a.append(node("strong",range(r.period_start_date,r.period_end_date)),node("p",marks[r.overall_impression]+" "+IMPRESSIONS[r.overall_impression]+"（期間の印象）"),node("small","記録した日："+localDate(Date.parse(r.created_at),r.time_zone)));for(const p of r.parts)a.append(node("p",range(p.start_date,p.end_date)+"："+IMPRESSIONS[p.impression],"fieldnote"));if(r.memo)a.append(node("p",r.memo));const row=node("div",undefined,"recall-actions");row.append(btn("振り返りを編集",()=>begin(r.period_start_date,r.period_end_date,r),{disabled:s.blocked||s.busy}),btn("振り返りを削除",async()=>{if(!canOpen()||!confirm("この振り返りを削除しますか？"))return;try{await commit(c.reflections.filter(x=>x.reflection_id!==r.reflection_id));if(draft?.id===r.reflection_id)draft=null;refresh()}catch(e){alert(e.message)}},{disabled:s.blocked||s.busy}));a.append(row);history.append(a)}}
  chart.replaceChildren();chart.hidden=!c.reflections.length;
  if(c.reflections.length){try{
   const end=chartEnd||today(),t=reflectionTimeline(c.records,c.reflections,{end,days:chartDays,zone:zone(),now:now()});
   chart.append(node("h2","期間の振り返り"),node("p","点の記録とは別の帯。日々の体調を補完しません。","fieldnote"));
   const sel=node("select");sel.setAttribute("aria-label","振り返り表示期間");for(const n of WINDOWS){const o=node("option",n+"日");o.value=n;o.selected=n===chartDays;sel.append(o)}sel.onchange=()=>{chartDays=+sel.value;refresh()};const date=node("input");date.type="date";date.value=end;date.max=today();date.setAttribute("aria-label","振り返り表示終了日");date.onchange=()=>{if(date.value&&date.value<=today()){chartEnd=date.value;refresh()}else date.value=end};const ctr=node("div",undefined,"recall-actions");ctr.append(sel,date);chart.append(ctr,node("p",range(t.start,t.end)+"　振り返り "+t.bands.length+"件／時点 "+t.dots.length+"件","fieldnote"));
   const rows=node("div",undefined,"recall-lanes");for(let i=0;i<Math.min(t.lanes,12);i++){const line=node("div",undefined,"recall-lane");for(const b of t.bands.filter(x=>x.lane===i)){const span=node("span",marks[b.impression],"recall-band recall-"+b.impression);span.style.left=b.offset/t.days*100+"%";span.style.width=b.length/t.days*100+"%";span.title=range(b.start,b.end);span.setAttribute("aria-hidden","true");line.append(span);for(const p of b.parts){const n=node("span",undefined,"recall-part recall-"+p.impression);n.style.left=p.offset/t.days*100+"%";n.style.width=p.length/t.days*100+"%";n.setAttribute("aria-hidden","true");line.append(n)}}rows.append(line)}chart.append(rows);for(const b of t.bands)chart.append(node("p",range(b.start,b.end)+"："+IMPRESSIONS[b.impression],"fieldnote"));if(t.outsideZone)chart.append(node("p","異なるタイムゾーンの振り返りは履歴から確認してください。","fieldnote"));
  }catch(e){chart.append(node("p","期間を表示できません："+e.message))}}
 }
 $("openRecall").onclick=openManual;$("closeRecall").onclick=()=>{if(!working)pause()};dlg.addEventListener("cancel",e=>{e.preventDefault();if(!working)pause()});
 const toggle=$("recallInviteToggle");if(toggle){toggle.checked=pref.invite!==false;toggle.onchange=()=>{setPref({...pref,invite:toggle.checked});if(!toggle.checked)offered=false;refresh()}}
 return {refresh,offerAfterSave,clearPrefs};
}
