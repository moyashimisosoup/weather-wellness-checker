// R5a: bounded synthetic-only reflection handoff. No endpoint or auto-save.
import {strictParse} from "./ai-bridge.mjs";
import {validateReflection,samePeriodIds,detailPlan,periodDays,localDate} from "./reflection-model.mjs";
const envelope=Object.freeze({contract_version:"0.1",app_id:"weather-wellness-checker",schema_id:"wwc.reflection-draft",schema_version:"0.1",operation:"create_draft"});
const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
export function syntheticExample(){return {...envelope,payload:{period_start_date:"2026-12-08",period_end_date:"2026-12-14",time_zone:"Asia/Tokyo",overall_impression:"variable",parts:[{start_date:"2026-12-08",end_date:"2026-12-11",impression:"normal"}],memo:""}}}
export async function prepareReflectionDraft(raw,{now,revision,clock=Date.now()}={}){
 const env=strictParse(raw);
 need(exact(env,[...Object.keys(envelope),"payload"])&&Object.entries(envelope).every(([k,v])=>env[k]===v),"振り返り案の形式が違います");
 const p=env.payload;need(exact(p,["period_start_date","period_end_date","time_zone","overall_impression","parts","memo"]),"振り返り案の項目が違います");
 need(p.memo==="","架空評価室では自由メモを取り込みません");
 if([p.period_start_date,p.period_end_date,p.time_zone,p.overall_impression].includes(null))return {status:"needs_review"};
 need(p.time_zone==="Asia/Tokyo","評価室の試験タイムゾーンだけ使用できます");
 const at=new Date(now).toISOString(),clean=validateReflection({...p,reflection_id:"synthetic-preview",created_at:at,updated_at:at,schema_version:"0.1",input_source:"synthetic",weather_viewed:null},{now});
 const canonical={period_start_date:clean.period_start_date,period_end_date:clean.period_end_date,time_zone:clean.time_zone,overall_impression:clean.overall_impression,parts:clean.parts,memo:""};
 const key=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([envelope,canonical])))),x=>x.toString(16).padStart(2,"0")).join("");
 return {status:"ready_for_review",preview:canonical,key,revision,expires:clock+300000};
}
export function confirmReflectionDraft(draft,content,{revision,now,clock=Date.now(),receiptKeys=[]}={}){
 need(draft?.status==="ready_for_review"&&draft.revision===revision&&clock<draft.expires,"確認期限切れ、または記録が変更されました。もう一度確認してください");
 need(/^[a-f0-9]{64}$/.test(draft.key),"受領キーが不正です");
 const id="ai-ref-"+draft.key,exists=content.reflections.some(r=>r.reflection_id===id);
 if(exists||receiptKeys.includes(draft.key))return {duplicate:true,exists,id,content};
 const at=new Date(now).toISOString(),row=validateReflection({...draft.preview,reflection_id:id,created_at:at,updated_at:at,schema_version:"0.1",input_source:"synthetic",weather_viewed:null},{now});
 return {duplicate:false,id,content:{...content,reflections:[...content.reflections,row]},samePeriod:samePeriodIds(content.reflections,row).length>0};
}
