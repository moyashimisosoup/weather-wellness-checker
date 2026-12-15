import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdir} from "node:fs/promises";
import {resolve,sep,extname} from "node:path";
import {chromium,webkit} from "playwright";
const root=resolve("."),mime={".html":"text/html; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css",".svg":"image/svg+xml",".png":"image/png"};
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(!p.startsWith(root+sep))throw Error("path");const data=await readFile(p);res.writeHead(200,{"Content-Type":mime[extname(p)]||"application/octet-stream"});res.end(data)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
await mkdir("test-artifacts",{recursive:true});
try{for(const [name,engine,width,height] of [["chromium",chromium,320,640],["chromium",chromium,1280,900],["webkit",webkit,390,844]]){
 const browser=await engine.launch();try{
 const p=await browser.newPage({viewport:{width,height},locale:"ja-JP",timezoneId:"Asia/Tokyo",reducedMotion:"reduce"});
 const errors=[],external=[];p.on("pageerror",e=>errors.push(String(e)));p.on("request",r=>{if(!r.url().startsWith(origin+"/"))external.push(r.url())});
 const click=label=>p.getByRole("button",{name:label,exact:true}).click(),choice=k=>p.locator("#screen [data-impression='"+k+"']").click(),visible=label=>p.getByRole("button",{name:label,exact:true}).isVisible();
 const fit=async()=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));for(const b of await p.locator("#screen button").all()){const r=await b.boundingBox();assert.ok(r&&r.height>=44&&r.width>=44)}};
 const shot=async(label)=>{await fit();await p.screenshot({path:"test-artifacts/recall-"+name+"-"+width+"-"+label+".png",fullPage:true})};
 async function reset(gap){await p.goto(origin+"/evaluation/reflection-ui.html");await p.locator("details summary").click();await p.locator("#gap").selectOption(String(gap));await click("この場面を最初から試す");await p.locator("details summary").click()}
 async function today(){assert.equal(await visible("振り返る"),false);await choice("normal");await click("今日の記録をする")}
 async function start(){await click("振り返る");await click("この期間で振り返る")}
 async function summary(k){await choice(k);await click("ここまでを記録");await click("この内容で記録")}
 await reset(7);await today();await shot("offer");await start();await shot("summary");await summary("variable");await shot("optional");await click("詳しく答える");await choice("bad");await click("次へ");await choice("unknown");await click("あとで続ける");assert.match(await p.locator("#screen").innerText(),/詳細 0件/);await click("入力途中の振り返りを再開");assert.equal(await p.locator("[data-impression=unknown]").getAttribute("aria-pressed"),"true");await click("次へ");await p.locator("#reflectionMemo").fill("架空のメモ");await click("詳細を確認する");await shot("review");await click("詳細を記録");assert.match(await p.locator("#screen").innerText(),/波があった（詳細 2件）/);
 await reset(3);await today();await start();await summary("unknown");assert.equal(await visible("詳しく答える"),false);await click("ここまでにする");assert.match(await p.locator("#screen").innerText(),/覚えていない（詳細 0件）/);
 await reset(14);await today();await start();await summary("good");await click("詳しく答える");assert.ok(await p.locator("#reflectionMemo").isVisible());await click("あとで続ける");await click("入力途中の内容を破棄");await click("追加途中の内容を破棄");assert.match(await p.locator("#screen").innerText(),/良かった（詳細 0件）/);
 for(const gap of [1,15]){await reset(gap);await today();assert.equal(await visible("振り返る"),false)}
 await reset(7);await today();await click("今回は振り返らない");assert.equal(await visible("振り返る"),false);assert.equal(await visible("期間を選んで振り返る"),true);
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log("PASS recall R2 "+name+" "+width);
 }finally{await browser.close()}
}}finally{await new Promise(r=>server.close(r))}
