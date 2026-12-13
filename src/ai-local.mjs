// Local user-confirmed import; no network or AI endpoint.
import {preparePreview,readinessPreview} from "../evaluation/ai-bridge.mjs";
import {makeRecord} from "./model.mjs";
import {getRegion} from "./weather-sync.mjs";
import {newId} from "./local-store.mjs";
export {preparePreview,readinessPreview};
export async function prepareLocalDraft(raw,regionId,revision,now=Date.now()){
 const p=preparePreview(raw);
 if(p.status!=="ready_for_review")return p;
 if(regionId!==null&&!getRegion(regionId))throw Error("地域が不正です");
 if(Date.parse(p.preview.observed_at)>now)throw Error("観察日時が未来です");
 const preview=structuredClone(p.preview),canonical={...preview,symptoms:[...preview.symptoms].sort(),factors:[...preview.factors].sort(),factors_absent:[...preview.factors_absent].sort()},bytes=new TextEncoder().encode(JSON.stringify([canonical,regionId]));
 const key=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
 return {status:"ready_for_review",preview,regionId,revision,key,expires:now+300000};
}
export function confirmLocalDraft(draft,content,revision,now=Date.now()){
 if(!draft||draft.status!=="ready_for_review"||draft.revision!==revision||now>=draft.expires)throw Error("確認期限切れ、または記録が変更されました。再確認してください");
 const old=content.receipts.find(x=>x.key===draft.key);
 if(old)return {duplicate:true,recordId:old.record_id,exists:content.records.some(r=>r.record_id===old.record_id),content};
 const p=draft.preview,at=new Date(now).toISOString(),record={...makeRecord({id:newId(),observed:p.observed_at,recorded:at,updated:at,entryType:p.entry_type,regionId:draft.regionId,timeZone:p.time_zone,analysisSeen:false,selected:p.symptoms,severity:p.severity,overall:p.overall??null,factors:p.factors,factorsAbsent:p.factors_absent,memo:p.memo}),input_source:"ai_assisted"};
 return {duplicate:false,recordId:record.record_id,content:{...content,records:[...content.records,record],receipts:[...content.receipts,{key:draft.key,record_id:record.record_id}]}};
}
