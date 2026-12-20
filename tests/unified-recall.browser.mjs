import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdtemp,rm,mkdir} from "node:fs/promises";
import {resolve,extname,sep,join} from "node:path";
import {tmpdir} from "node:os";
import {chromium,webkit} from "playwright";
import {stage} from "../scripts/stage-evaluation.mjs";
import {stageTrial} from "../scripts/stage-reflection-trial.mjs";
const temp=await mkdtemp(join(tmpdir(),"wwc-unified-")),root=join(temp,"site"),prefix="/weather-wellness-checker/";
const mime={".html":"text/html; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".js":"text/javascript; charset=utf-8",".webmanifest":"application/manifest+json",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png"};
let server;
try{
 const files=await stage(".",root),extra=await stageTrial(".",root),allowed=new Set([...files,...extra]);
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,"http://localhost").pathname;if(!path.startsWith(prefix))throw Error("scope");const rel=path.slice(prefix.length)||"index.html";if(!allowed.has(rel))throw Error("not staged");const p=resolve(root,rel);if(!p.startsWith(root+sep))throw Error("path");res.writeHead(200,{"Content-Type":mime[extname(p)]||"application/octet-stream","Cache-Control":"no-cache"});res.end(await readFile(p))}catch{res.writeHead(404);res.end("Not found")}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port+prefix;
 await mkdir("test-artifacts",{recursive:true});
 for(const [name,engine,width] of [["chromium",chromium,320],["webkit",webkit,390]]){
  const browser=await engine.launch({headless:true});
  try{
   const c=await browser.newContext({viewport:{width,height:844},timezoneId:"Asia/Tokyo",locale:"ja-JP",acceptDownloads:true});const p=await c.newPage(),errors=[],external=[],bad=[];
   p.on("pageerror",e=>errors.push(String(e)));p.on("request",r=>{if(!r.url().startsWith(url)&&!r.url().startsWith("blob:"))external.push(r.url())});p.on("response",r=>{if(r.status()>=400)bad.push(r.url())});
   const btn=n=>p.getByRole("button",{name:n,exact:true}),click=async n=>btn(n).click(),tab=async n=>p.locator('[data-tab="'+n+'"]').click();
   const shot=async n=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:"test-artifacts/unified-"+name+"-"+n+".png",fullPage:true})};
   await p.clock.setFixedTime(new Date("2026-12-15T03:00:00Z"));await p.goto(url);await p.locator("#overall button").first().waitFor();
   await p.locator("#settings").click();await p.locator("#storageDetail summary").click();await p.locator("#enableStorage").click();await p.waitForFunction(()=>document.getElementById("storageMode").textContent.includes("端末内保存モード"));await p.locator("#closeSettings").click();
   const record=async label=>{await p.locator("#overall").getByRole("button",{name:label,exact:true}).click();await p.locator("#save").click();await p.waitForFunction(()=>document.getElementById("status").textContent.includes("端末内に保存"))};
   await p.locator("#dateEdit").click();await p.locator("#when").fill("2026-12-07T09:00");await record("普通");await record("良い");
   await p.locator("#recallInvite").waitFor({state:"visible"});await shot("offer");
   const old=await p.evaluate(async()=>{const {openLocalStore}=await import("./src/local-store.mjs");window.oldStore=await openLocalStore();window.oldSnapshot=await window.oldStore.read();return window.oldSnapshot.content.records.length});assert.equal(old,2);
   await click("振り返る");assert.equal(await p.locator("#recall-start").inputValue(),"2026-12-08");assert.equal(await p.locator("#recall-end").inputValue(),"2026-12-14");
   await click("この期間で振り返る");await p.locator('[data-impression="variable"]').click();await click("ここまでを記録");assert.match(await p.locator("#recallBody").innerText(),/旧版では/);
   await click("この内容で記録");await btn("詳しく答える").waitFor();await shot("summary");
   const fence=await p.evaluate(async()=>{let read=false,write=false;try{await window.oldStore.read()}catch{read=true}try{await window.oldStore.write(window.oldSnapshot.revision,true,window.oldSnapshot.content)}catch{write=true}window.oldStore.close();return {read,write}});assert.deepEqual(fence,{read:true,write:true});
   await click("詳しく答える");await p.locator('[data-impression="good"]').click();await click("次へ");await click("あとで続ける");await tab("history");await click("途中の振り返りを開く");await click("この質問は飛ばす");await click("詳細を記録");await p.locator("#recallDialog").waitFor({state:"hidden"});assert.equal(await p.locator(".recordcard").count(),2);assert.equal(await p.locator(".recall-record").count(),1);await shot("history");
   await tab("analysis");assert.equal(await p.locator("#total").textContent(),"2件");await p.locator("#analysisMore > summary").click();await p.locator("#legacyBodyCharts > summary").click();assert.equal(await p.locator(".recall-band").count(),1);await shot("analysis");
   await p.reload();await p.locator("#overall button").first().waitFor();await tab("history");assert.equal(await p.locator(".recall-record").count(),1);assert.equal(await p.locator(".recordcard").count(),2);
   await p.locator("#settings").click();await p.locator("#storageDetail").evaluate(e=>e.open=true);const dlPromise=p.waitForEvent("download");await p.locator("#backupExport").click();const dl=await dlPromise,raw=await readFile(await dl.path());const backup=JSON.parse(raw);assert.equal(backup.version,2);assert.equal(backup.content.records.length,2);assert.equal(backup.content.reflections.length,1);
   p.on("dialog",d=>d.accept());await p.locator("#clearDemo").click();await p.locator("#settingsDialog").waitFor({state:"hidden"});await p.locator("#settings").click();await p.locator("#storageDetail").evaluate(e=>e.open=true);await p.locator("#enableStorage").click();await p.waitForFunction(()=>document.getElementById("storageMode").textContent.includes("端末内保存モード"));
   await p.locator("#backupFile").setInputFiles({name:"backup.json",mimeType:"application/json",buffer:raw});await p.waitForFunction(()=>!document.getElementById("backupConfirm").disabled);await p.locator("#backupConfirm").click();await p.waitForFunction(()=>document.getElementById("storageStatus").textContent.includes("復元しました"));await p.locator("#closeSettings").click();await tab("history");assert.equal(await p.locator(".recall-record").count(),1);assert.equal(await p.locator(".recordcard").count(),2);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(bad,[]);
   await c.close();console.log("PASS unified "+name+" legacy migration, stale old client, recall, graph, reload, backup clear restore");
  }finally{await browser.close()}
 }
}finally{if(server)await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
