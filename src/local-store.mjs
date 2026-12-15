import {makeRecord,symptoms,validOverall} from "./model.mjs";
import {getRegion,validateWeatherSnapshot} from "./weather-sync.mjs";
export const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
const DB="wwc-local-trial", STORE="state", KEY="snapshot", WEATHER_KEY="weather-v1";
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const allowed=(x,keys)=>object(x)&&Object.keys(x).every(k=>keys.includes(k));
const need=(ok,code)=>{if(!ok)throw Error(code)};
const stamp=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().replace(".000Z","Z")===x.replace(".000Z","Z");
const idOk=x=>typeof x==="string"&&/^[a-zA-Z0-9-]{1,80}$/.test(x);
const tags=x=>Array.isArray(x)&&x.length<=128&&new Set(x).size===x.length&&x.every(t=>typeof t==="string"&&t.trim()===t&&t.length>0&&t.length<=40);
export function validateRecord(x){
 need(allowed(x,["record_id","observed_at","recorded_at","updated_at","entry_type","region_id","time_zone","analysis_seen","condition","schema_version","input_source"]),"記録形式が不正です");
 need(idOk(x.record_id)&&[x.observed_at,x.recorded_at,x.updated_at].every(stamp)&&["event","scheduled"].includes(x.entry_type)&&["0.1","0.2","0.3"].includes(x.schema_version),"記録のID・日時・形式を確認してください");
 need(x.region_id===null||!!getRegion(x.region_id),"地域が不正です");
 need(x.time_zone===null||typeof x.time_zone==="string"&&x.time_zone.length<=64,"タイムゾーンが不正です");
 if(x.time_zone!==null)new Intl.DateTimeFormat("ja-JP",{timeZone:x.time_zone});
 need(x.analysis_seen===undefined||x.analysis_seen===null||typeof x.analysis_seen==="boolean","閲覧状態が不正です");
 need(x.input_source===undefined||["manual","synthetic","ai_assisted"].includes(x.input_source),"入力経路が不正です");
 const c=x.condition;
 need(allowed(c,["symptoms","severity","factors","factors_absent","memo","overall"])&&Array.isArray(c.symptoms)&&c.symptoms.length<=symptoms.length&&[null,1,2,3].includes(c.severity)&&tags(c.factors)&&tags(c.factors_absent??[])&&typeof c.memo==="string"&&c.memo.length<=1000,"症状・背景の形式を確認してください");
 need(x.schema_version==="0.3"?Object.hasOwn(c,"overall")&&c.overall!==null&&validOverall(c.overall):!Object.hasOwn(c,"overall"),"全体体調の形式が不正です");
 need((c.symptoms.length>0&&!c.symptoms.includes("症状なし"))||c.severity===null,"症状未回答・症状なしと強度が矛盾しています");
 return {...makeRecord({id:x.record_id,observed:x.observed_at,recorded:x.recorded_at,updated:x.updated_at,entryType:x.entry_type,regionId:x.region_id,timeZone:x.time_zone,analysisSeen:x.analysis_seen,selected:c.symptoms,severity:c.severity,overall:c.overall??null,factors:c.factors,factorsAbsent:c.factors_absent??[],memo:c.memo}),input_source:x.input_source??"manual"};
}
export function validateContent(x){
 need(allowed(x,["records","defaultRegion","receipts"])&&Array.isArray(x.records)&&x.records.length<=10000&&typeof x.defaultRegion==="string"&&(!x.defaultRegion||!!getRegion(x.defaultRegion))&&Array.isArray(x.receipts)&&x.receipts.length<=10000,"保存内容が不正です");
 const records=x.records.map(validateRecord);need(new Set(records.map(r=>r.record_id)).size===records.length,"記録IDが重複しています");
 const receipts=x.receipts.map(v=>{need(allowed(v,["key","record_id"])&&typeof v.key==="string"&&/^[0-9a-f]{64}$/.test(v.key)&&idOk(v.record_id),"受領証が不正です");return {key:v.key,record_id:v.record_id}});
 need(new Set(receipts.map(v=>v.key)).size===receipts.length,"受領証が重複しています");return {records,defaultRegion:x.defaultRegion,receipts};
}
export function validateSnapshot(x){if(x===null||x===undefined)return null;need(allowed(x,["revision","active","content"])&&typeof x.active==="boolean"&&/^[0-9a-f]{32}$/.test(x.revision),"保存状態が不正です");return {revision:x.revision,active:x.active,content:validateContent(x.content)}}
export function exportBackup(content){return JSON.stringify({format:"wwc.local-trial.backup",version:1,content:validateContent(content)},null,2)}
export function importBackup(raw){need(typeof raw==="string"&&new TextEncoder().encode(raw).length<=2000000,"バックアップは2MB以下にしてください");const x=JSON.parse(raw);need(allowed(x,["format","version","content"])&&x.format==="wwc.local-trial.backup"&&x.version===1,"バックアップ形式が違います");return validateContent(x.content)}
export function openLocalStore(){
 return new Promise((resolve,reject)=>{if(!globalThis.indexedDB){reject(Error("端末内保存を利用できません"));return}const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onerror=()=>reject(Error("端末内保存を開けません"));req.onblocked=()=>reject(Error("別のタブを閉じてください"));req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve({
 read(){return new Promise((ok,no)=>{const tx=db.transaction(STORE,"readonly"),q=tx.objectStore(STORE).get(KEY);let result;q.onsuccess=()=>{try{result=validateSnapshot(q.result)}catch(e){no(e);tx.abort()}};tx.oncomplete=()=>ok(result);tx.onabort=()=>no(Error("読込に失敗しました"));tx.onerror=()=>no(Error("読込に失敗しました"))})},
 write(expected,active,content){const next={revision:newId(),active,content:validateContent(content)};return new Promise((ok,no)=>{const tx=db.transaction(STORE,"readwrite"),s=tx.objectStore(STORE),q=s.get(KEY);let conflict=false;q.onsuccess=()=>{const current=q.result;if((current?.revision??null)!==expected){conflict=true;tx.abort();return}s.put(next,KEY);if(!active)s.delete(WEATHER_KEY)};tx.oncomplete=()=>ok(next);tx.onabort=()=>no(Error(conflict?"別の画面で更新されました。再読み込みしてください":"端末内保存に失敗しました"));tx.onerror=()=>no(Error("端末内保存に失敗しました"))})},
 // Cache is separate from the backup contract, but fenced by the same record revision.
 readWeather(expected){return weatherTx(db,expected)},
 clearWeather(expected){return weatherTx(db,expected,{clear:true,next:null})},
 writeWeather(expected,weatherRevision,snapshot){const next=snapshot===null?null:{revision:newId(),snapshot:validateWeatherSnapshot(snapshot)};return weatherTx(db,expected,{weatherRevision,next})},
 close(){db.close()}
 })}})}

export function weatherTx(db,expected,write){return new Promise((ok,no)=>{
 const tx=db.transaction(STORE,write?"readwrite":"readonly"),s=tx.objectStore(STORE),r=s.get(KEY);let result,reason="気象キャッシュの処理に失敗しました";
 r.onsuccess=()=>{if(!r.result?.active||r.result.revision!==expected){reason="別の画面で記録が更新されました。再読み込みしてください";tx.abort();return}
  const q=s.get(WEATHER_KEY);q.onsuccess=()=>{try{
   const old=q.result??null;
   if(write){if(!write.clear&&(old?.revision??null)!==write.weatherRevision){reason="別の画面で気象キャッシュが更新されました。再試行してください";tx.abort();return}
    if(write.next===null)s.delete(WEATHER_KEY);else s.put(write.next,WEATHER_KEY);result=write.next;
   }else if(old){if(!/^[0-9a-f]{32}$/.test(old.revision))throw Error("気象キャッシュの形式が不正です");result={revision:old.revision,snapshot:validateWeatherSnapshot(old.snapshot)}}else result=null;
  }catch(e){reason=e.message;tx.abort()}};
 };
 tx.oncomplete=()=>ok(result);tx.onabort=()=>no(Error(reason));tx.onerror=()=>no(Error(reason));
})}
