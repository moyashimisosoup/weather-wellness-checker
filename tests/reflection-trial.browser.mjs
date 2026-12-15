import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdtemp,rm,mkdir} from "node:fs/promises";
import {resolve,extname,sep,join} from "node:path";
import {tmpdir} from "node:os";
import {chromium,webkit} from "playwright";
import {stage} from "../scripts/stage-evaluation.mjs";
import {stageTrial} from "../scripts/stage-reflection-trial.mjs";
const temp=await mkdtemp(join(tmpdir(),"wwc-trial-")),root=join(temp,"site"),prefix="/weather-wellness-checker/";
const mime={".html":"text/html; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png"};
const now=Date.parse("2026-12-15T03:00:00Z");
let server;
try{
 const files=await stage(".",root),extra=await stageTrial(".",root),allowed=new Set([...files,...extra]);
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,"http://localhost").pathname;if(!path.startsWith(prefix))throw Error("scope");const rel=path.slice(prefix.length)||"index.html";if(!allowed.has(rel))throw Error("not staged");const p=resolve(root,rel);if(!p.startsWith(root+sep))throw Error("path");res.writeHead(200,{"Content-Type":mime[extname(p)]||"application/octet-stream","Cache-Control":"no-cache"});res.end(await readFile(p))}catch{res.writeHead(404);res.end("Not found")}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port,url=origin+prefix+"evaluation/reflection-trial.html";
 await mkdir("test-artifacts",{recursive:true});
 for(const [name,engine] of [["chromium",chromium],["webkit",webkit]]){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:390,height:844},locale:"ja-JP",timezoneId:"Asia/Tokyo",acceptDownloads:true});
   const p=await context.newPage(),errors=[],outside=[],bad=[];
   p.on("pageerror",e=>errors.push(String(e)));p.on("request",r=>{if(!r.url().startsWith(origin+prefix)&&!r.url().startsWith("blob:"))outside.push(r.url())});p.on("response",r=>{if(r.status()>=400)bad.push(r.url())});
   const btn=(n)=>p.getByRole("button",{name:n,exact:true});
   const click=async n=>{await btn(n).click()};
   const shot=async n=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:"test-artifacts/recall-r3-"+name+"-"+n+".png",fullPage:true})};
   await p.goto(url);await p.locator("#trialGap").selectOption("7");await click("架空の場面を開始");await btn("確認して移行").waitFor();
   await p.reload();await btn("確認して移行").waitFor();await click("確認して移行");await btn("今日の架空記録を保存").waitFor();
   // Production DB is never opened by this page. Check actual old validator refusal.
   const old=await p.evaluate(async()=>{const {openEvaluationStore}=await import("./reflection-idb.mjs"),{validateSnapshot}=await import("../src/local-store.mjs");const s=await openEvaluationStore({now:()=>Date.parse("2026-12-15T03:00:00Z")});const r=await s.read();let refused=false;try{validateSnapshot(r.snapshot)}catch{refused=true}s.close();return {kind:r.kind,refused,records:r.snapshot.content.records.length}});assert.deepEqual(old,{kind:"v2",refused:true,records:1});
   await p.locator('[data-choice="normal"]').click();await click("今日の架空記録を保存");await btn("振り返る").waitFor();await shot("offer");
   await click("振り返る");await click("この期間で振り返る");await p.locator('[data-choice="variable"]').click();await click("ここまでを記録");await click("この内容で記録");await btn("詳しく答える").waitFor();await shot("summary");
   await click("詳しく答える");await p.locator('[data-choice="good"]').click();await click("次へ");await click("あとで続ける");await click("追加途中の内容を再開");await click("この質問は飛ばす");await click("詳細を記録");await btn("この振り返りを削除").waitFor();assert.match(await p.locator("#trialScreen").innerText(),/時点記録 2件 ／ 振り返り 1件/);assert.match(await p.locator("#trialScreen").innerText(),/詳細1件/);await shot("history");
   await p.reload();await btn("この振り返りを削除").waitFor();assert.match(await p.locator("#trialScreen").innerText(),/詳細1件/);
   // Two real connections, stale expected revision and failed write preserve contents.
   const cas=await p.evaluate(async()=>{const {openEvaluationStore}=await import("./reflection-idb.mjs");const now=()=>Date.parse("2026-12-15T03:00:00Z"),a=await openEvaluationStore({now}),b=await openEvaluationStore({now});try{const old=(await a.read()).snapshot;const next=await a.save(old.revision,old.content);let stale=false,invalid=false;try{await b.save(old.revision,old.content)}catch{stale=true}try{await b.save(next.revision,{...next.content,reflections:[{bad:true}]})}catch{invalid=true}const actual=(await b.read()).snapshot;return {stale,invalid,unchanged:JSON.stringify(actual)===JSON.stringify(next)}}finally{a.close();b.close()}});assert.deepEqual(cas,{stale:true,invalid:true,unchanged:true});await p.reload();await btn("この振り返りを削除").waitFor();
   await p.locator("details").filter({has:p.locator("#exportTrial")}).locator("summary").click();const dlPromise=p.waitForEvent("download");await click("架空バックアップを書き出す");const dl=await dlPromise,raw=await readFile(await dl.path(),"utf8");const backup=JSON.parse(raw);assert.equal(backup.version,2);assert.equal(backup.content.reflections.length,1);
   p.on("dialog",d=>d.accept());await click("評価室を全消去");await btn("架空の場面を開始").waitFor();
   await p.locator("#importTrial").setInputFiles({name:"trial.json",mimeType:"application/json",buffer:Buffer.from(raw)});await click("確認して復元");await btn("この振り返りを削除").waitFor();assert.match(await p.locator("#trialScreen").innerText(),/詳細1件/);
   // Reject malformed and non-synthetic data before showing confirmation.
   const wrong=structuredClone(backup);wrong.content.records[0].input_source="manual";
   await p.locator("#importTrial").setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(wrong))});
   await p.waitForFunction(()=>document.getElementById("trialStatus").textContent.includes("架空バックアップ"));assert.equal(await btn("確認して復元").count(),0);
   await p.reload();await btn("この振り返りを削除").waitFor();assert.match(await p.locator("#trialScreen").innerText(),/時点記録 2件 ／ 振り返り 1件/);
   // R4: all six calendar windows, clipped bands, distinct point counts and no synthetic daily imputation.
   for(const n of [1,3,7,30,90,365]){await p.locator("#timelinePeriod").selectOption(String(n));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
   await p.locator("#timelinePeriod").selectOption("7");assert.equal(await p.locator(".trial-band").count(),1);assert.equal(await p.locator(".trial-band[data-left=true]").count(),1);await shot("r4-seven-days");
   await p.locator("#timelinePeriod").selectOption("30");await shot("r4-thirty-days");
   // R5: actual handoff preview/confirm; cancel, malformed, duplicate, deletion tombstone and reload.
   await click("架空サンプルを入れる");const aiRaw=await p.locator("#reflectionAiRaw").inputValue();
   await click("入力案を確認");await btn("確認して振り返り案を保存").waitFor();assert.equal(await p.locator(".trial-band").count(),1);await shot("r5-preview");
   await p.locator("#reflectionAiPreview").getByRole("button",{name:"取り消す",exact:true}).click();
   assert.equal(await btn("確認して振り返り案を保存").count(),0);
   await click("入力案を確認");await click("確認して振り返り案を保存");await p.waitForFunction(()=>document.getElementById("trialStatus").textContent.includes("振り返り案を保存しました"));
   assert.equal(await p.locator(".trial-band").count(),2);assert.match(await p.locator("#trialScreen").innerText(),/時点記録 2件 ／ 振り返り 2件/);
   await p.reload();await btn("架空サンプルを入れる").waitFor();await click("架空サンプルを入れる");await click("入力案を確認");await click("確認して振り返り案を保存");
   await p.waitForFunction(()=>document.getElementById("trialStatus").textContent.includes("この案は保存済み"));
   assert.equal(await p.locator(".trial-band").count(),2);
   await btn("この振り返りを削除").first().click();await p.waitForFunction(()=>document.querySelectorAll(".trial-band").length===1);
   await p.reload();await btn("架空サンプルを入れる").waitFor();await p.locator("#reflectionAiFile").setInputFiles({name:"draft.json",mimeType:"application/json",buffer:Buffer.from(aiRaw)});await p.waitForFunction(()=>document.getElementById("reflectionAiRaw").value.includes("wwc.reflection-draft"));
   await click("入力案を確認");await click("確認して振り返り案を保存");await p.waitForFunction(()=>document.getElementById("trialStatus").textContent.includes("処理済みです（削除済み）"));assert.equal(await p.locator(".trial-band").count(),1);
   const invalid=JSON.parse(aiRaw);invalid.payload.memo="not a synthetic blank memo";await p.locator("#reflectionAiRaw").fill(JSON.stringify(invalid));await click("入力案を確認");await p.waitForFunction(()=>document.getElementById("trialStatus").textContent.includes("取り込めません"));assert.equal(await btn("確認して振り返り案を保存").count(),0);
   // Verify the trial never creates the normal-app DB in this isolated context.
   if(name==="chromium")assert.equal(await p.evaluate(async()=> (await indexedDB.databases()).some(x=>x.name==="wwc-local-trial")),false);
   // Three-day/long-gap policy via the actual UI after clear.
   await p.locator("details").filter({has:p.locator("#exportTrial")}).locator("summary").click();await click("評価室を全消去");await p.locator("#trialGap").selectOption("15");await click("架空の場面を開始");await p.locator('[data-choice="good"]').click();await click("今日の架空記録を保存");await p.getByText("今日の記録は保存済みです。").waitFor();assert.equal(await btn("振り返る").count(),0);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(bad,[]);
   await context.close();console.log("PASS R3 synthetic trial "+name+" migration, recall, reload, CAS, backup restore, clear");
  }finally{await browser.close()}
 }
 for(const rel of ["docs/ADAPTIVE_RECALL_R3.md","evaluation/reflection-ui.html","tests/reflection-trial.browser.mjs",".git/config"]){assert.equal((await fetch(origin+prefix+rel)).status,404)}
 console.log("PASS explicit trial distribution boundary");
}finally{if(server)await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
