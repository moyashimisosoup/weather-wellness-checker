// Serve only the staged package under the actual project subpath. No deployment.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdtemp,rm} from "node:fs/promises";
import {resolve,extname,sep,join} from "node:path";
import {tmpdir} from "node:os";
import {chromium} from "playwright";
import {stage} from "../scripts/stage-evaluation.mjs";
const temp=await mkdtemp(join(tmpdir(),"wwc-pages-")),root=join(temp,"site"),prefix="/weather-wellness-checker/";
const mime={".html":"text/html; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".js":"text/javascript; charset=utf-8",".webmanifest":"application/manifest+json",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png"};
let server,browser;
try{
 const files=await stage(".",root);const allowed=new Set(files);
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,"http://localhost").pathname;if(!path.startsWith(prefix))throw Error("scope");const rel=path.slice(prefix.length)||"index.html";if(!allowed.has(rel))throw Error("not staged");const p=resolve(root,rel);if(!p.startsWith(root+sep))throw Error("path");res.writeHead(200,{"Content-Type":mime[extname(p)]||"application/octet-stream","Cache-Control":"no-cache"});res.end(await readFile(p))}catch{res.writeHead(404);res.end("Not found")}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port,url=origin+prefix;
 browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:390,height:844},locale:"ja-JP",timezoneId:"Asia/Tokyo"});const p=await context.newPage(),errors=[],outside=[],failed=[];
 p.on("pageerror",e=>errors.push(String(e)));p.on("request",r=>{if(!r.url().startsWith(url))outside.push(r.url())});p.on("response",r=>{if(r.status()>=400)failed.push(r.url())});
 await p.goto(url);await p.locator("#overall button").first().waitFor();assert.equal(await p.title(),"気象病チェッカー");
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.ok(await p.locator("#record .datecard .chicken").evaluate(img=>img.complete&&img.naturalWidth>0));
 const manifest=await p.evaluate(async()=>{const u=new URL(document.querySelector('link[rel="manifest"]').href);const m=await (await fetch(u)).json();return {start:new URL(m.start_url,u).href,scope:new URL(m.scope,u).href,icons:m.icons.map(i=>new URL(i.src,u).href)}});
 assert.equal(manifest.start,url);assert.equal(manifest.scope,url);assert.ok(manifest.icons.every(x=>x.startsWith(url)));
 await p.locator("#settings").click();await p.locator("#storageDetail summary").click();await p.locator("#enableStorage").click();await p.waitForFunction(()=>document.getElementById("storageMode").textContent.includes("端末内保存モード"));
 await p.locator("#offlineEnable").click();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);assert.equal(await p.evaluate(async()=>(await navigator.serviceWorker.ready).scope),url);
 const cache=await p.evaluate(async()=>{const names=await caches.keys();const own=names.filter(n=>n.startsWith("wwc-shell:"+location.origin+location.pathname+":"));return (await Promise.all(own.map(async n=>(await (await caches.open(n)).keys()).map(r=>r.url)))).flat()});assert.ok(cache.includes(url+"index.html"));assert.ok(cache.every(x=>x.startsWith(url)&&!x.includes("?")));assert.equal(cache.length,files.length-1);
 await p.locator("#closeSettings").click();await p.locator("#overall").getByRole("button",{name:"普通",exact:true}).click();await p.locator("#save").click();await p.waitForFunction(()=>document.getElementById("status").textContent.includes("端末内に保存"));
 await p.locator("#aiShortcut summary").click();await p.locator("#openAI").click();const example=JSON.parse(await readFile("evaluation/example-overall-draft.synthetic.json","utf8"));example.payload.overall="good";const raw=Buffer.from(JSON.stringify(example));
 await p.locator("#aiFile").setInputFiles({name:"synthetic-draft.json",mimeType:"application/json",buffer:raw});await p.waitForFunction(()=>document.getElementById("aiRaw").value.includes("wwc.record-draft"));await p.locator("#aiPrepare").click();await p.waitForFunction(()=>!document.getElementById("aiCommit").disabled);await p.locator("#aiCommit").click();await p.waitForFunction(()=>document.getElementById("aiResult").textContent.includes("端末内保存済み"));await p.locator("#closeSettings").click();
 await context.setOffline(true);await p.reload();await p.locator("#overall button").first().waitFor();await p.locator('[data-tab="history"]').click();assert.equal(await p.locator(".recordcard").count(),2);assert.equal(await p.locator(".recordcard").filter({hasText:"AI入力補助"}).count(),1);
 await p.locator('[data-tab="analysis"]').click();assert.equal(await p.locator("#overallGood").textContent(),"1件");assert.equal(await p.locator("#overallNormal").textContent(),"1件");assert.equal(await p.locator("#count").textContent(),"0件");assert.equal(await p.locator("#overallScheduledCount").textContent(),"1件");
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(failed,[]);
 await context.close();
 // Explicit checks after browser closure: unstaged files are not served.
 for(const rel of ["docs/SPEC.md","tests/browser.mjs","evaluation/example-overall-draft.synthetic.json",".git/config"]){assert.equal((await fetch(url+rel)).status,404)}
 console.log("PASS staged Pages subpath, manifest/scope, static cache, manual and AI file save, offline readback, and distribution boundary");
}finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
