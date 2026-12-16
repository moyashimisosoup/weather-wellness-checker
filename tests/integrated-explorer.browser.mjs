import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdtemp,rm,mkdir} from "node:fs/promises";
import {resolve,extname,sep,join} from "node:path";
import {tmpdir} from "node:os";
import {chromium,webkit} from "playwright";
import {stage} from "../scripts/stage-evaluation.mjs";
import {stageTrial} from "../scripts/stage-reflection-trial.mjs";
const temp=await mkdtemp(join(tmpdir(),"wwc-explorer-")),root=join(temp,"site"),prefix="/weather-wellness-checker/",D=86400000;
const mime={".html":"text/html; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".js":"text/javascript",".webmanifest":"application/manifest+json",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png"};
let server;
try{
 const files=await stage(".",root),extra=await stageTrial(".",root),allowed=new Set([...files,...extra]);
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,"http://localhost").pathname;if(!path.startsWith(prefix))throw Error("scope");const rel=path.slice(prefix.length)||"index.html";if(!allowed.has(rel))throw Error("not staged");const p=resolve(root,rel);if(!p.startsWith(root+sep))throw Error("path");res.writeHead(200,{"Content-Type":mime[extname(p)]||"application/octet-stream","Cache-Control":"no-cache"});res.end(await readFile(p))}catch{res.writeHead(404);res.end("Not found")}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port+prefix;await mkdir("test-artifacts",{recursive:true});
 for(const [name,engine,width] of [["chromium",chromium,320],["webkit",webkit,390],["chromium",chromium,1280]]){
 const browser=await engine.launch();try{
 const context=await browser.newContext({viewport:{width,height:844},locale:"ja-JP",timezoneId:"Asia/Tokyo",hasTouch:width<500});
 const p=await context.newPage(),errors=[],outside=[],bad=[];
 p.on("pageerror",e=>errors.push(String(e)));p.on("request",r=>{if(!r.url().startsWith(url)&&!r.url().startsWith("blob:"))outside.push(r.url())});p.on("response",r=>{if(r.status()>=400)bad.push(r.url())});
 const root=p.locator("#analysisExplorer"),plot=root.locator("#plot"),tab=n=>p.locator('[data-tab="'+n+'"]').click(),wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const state=()=>plot.evaluate(e=>({...e.dataset})),span=async()=>{const s=await state();return +s.end-+s.start};
 const shot=async n=>{await wait();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.locator("#analysisExplorerCard").screenshot({path:"test-artifacts/integrated-explorer-"+name+"-"+width+"-"+n+".png"})};
 await p.clock.setFixedTime(new Date("2026-12-16T02:00:00Z"));await p.goto(url);await p.locator("#overall button").first().waitFor();await tab("analysis");await wait();
 assert.equal((await state()).pointCount,"0");assert.equal(await span(),7*D);assert.ok(await root.locator("#emptyNote").isVisible());assert.equal(await plot.locator("[data-pressure]").count(),0);
 assert.ok(!(await p.locator("#legacyBodyCharts").evaluate(e=>e.open)));assert.ok(!(await p.locator("#legacyWeatherCharts").evaluate(e=>e.open)));
 for(const b of await root.locator(".periods button").all()){const rect=await b.boundingBox();assert.ok(rect.width>=44&&rect.height>=44,"44px targets")}
 await shot("empty");await tab("record");
 const record=async(date,label,memo)=>{await p.locator("#dateEdit").click();await p.locator("#when").fill(date);if(memo)await p.locator("#memo").fill(memo);await p.locator("#overall").getByRole("button",{name:label,exact:true}).click();assert.ok(await p.locator("#save").isEnabled(),"first rating tap after editing memo/date must enable save");await p.locator("#save").click();await p.waitForFunction(()=>document.getElementById("status").textContent.includes("記録しました"))};
 await record("2024-01-02T09:00","普通","架空旧記録");await record("2026-12-15T09:00","悪い","架空確認専用メモ");await record("2026-12-16T10:00","良い","");
 await tab("history");await p.locator("#openRecall").click();await p.locator("#recall-start").fill("2026-12-10");await p.locator("#recall-end").fill("2026-12-13");await p.getByRole("button",{name:"この期間で振り返る",exact:true}).click();await p.locator('[data-impression="variable"]').click();await p.getByRole("button",{name:"ここまでを記録",exact:true}).click();await p.getByRole("button",{name:"この内容で記録",exact:true}).click();await p.getByRole("button",{name:"ここまでにする",exact:true}).click();
 await tab("analysis");await wait();assert.equal((await state()).pointCount,"2");assert.equal((await state()).reflectionCount,"1");assert.equal(await plot.locator("[data-period-band]").count(),1);assert.equal(await p.locator("#total").textContent(),"3件");await shot("week");
 for(const d of [1,3,7,30,90,365]){await root.locator('[data-days="'+d+'"]').click();await wait();assert.equal(await span(),d*D)}
 await root.locator("#zoom").evaluate(e=>{e.value="420";e.dispatchEvent(new Event("input",{bubbles:true}))});await wait();assert.ok(await span()>D&&await span()<365*D);assert.equal(await root.locator("[data-days][aria-pressed=true]").count(),0);
 await root.locator('[data-days="7"]').click();await root.locator("#latest").click();await wait();const box=await plot.boundingBox(),x=f=>box.x+box.width*f,y=box.y+50;
 await plot.evaluate((e,{x1,x2,y})=>{const fire=(type,id,x)=>e.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:"touch",clientX:x,clientY:y,bubbles:true,button:0}));fire("pointerdown",11,x1);fire("pointerdown",12,x2);fire("pointermove",11,x1-25);fire("pointermove",12,x2+25);fire("pointerup",12,x2+25);fire("pointerup",11,x1-25)},{x1:x(.4),x2:x(.6),y});await wait();assert.ok(await span()<7*D&&await span()>=D);
 await root.locator('[data-days="1"]').click();await root.locator("#latest").click();await wait();
 await root.locator(".jump summary").click();await root.locator("#jumpDate").fill("2026-12-15");await root.locator("#jumpDate").dispatchEvent("change");await wait();
 assert.equal((await state()).pointCount,"1");
 // Select exact 09:00 observation in the short-window body lane (the bad row).
 await plot.evaluate((e)=>{const box=e.getBoundingClientRect(),vb=e.viewBox.baseVal,px=39+9/24*(vb.width-51),py=94;const fire=(type)=>e.dispatchEvent(new PointerEvent(type,{pointerId:21,pointerType:"touch",clientX:box.left+px/vb.width*box.width,clientY:box.top+py/vb.height*box.height,bubbles:true,button:0}));fire("pointerdown");fire("pointerup")});await wait();
 assert.ok(await root.locator("#recordsDetail").isVisible());assert.match(await root.locator("#selectionList").textContent(),/架空確認専用メモ/);await root.locator("#recordsDetail summary").click();await shot("detail");
 await root.locator("#weatherMode").click();await wait();assert.equal((await state()).mode,"weather");assert.ok(await plot.locator("[data-pressure]").count());assert.match(await root.locator("#sourceNote").textContent(),/無関係/);assert.ok(!(await root.locator(".card").innerText()).includes("架空確認専用メモ"));assert.equal(await root.locator("#selectionList li").count(),0);
 await root.locator('[data-days="365"]').click();await wait();await plot.focus();await p.keyboard.press("ArrowRight");await wait();assert.ok(await root.locator("#drill").isVisible());await shot("sample-year");await root.locator("#drill").click();await wait();assert.ok(await span()<=7*D);
 await root.locator("#bodyMode").click();await wait();assert.equal((await state()).mode,"body");assert.equal(await plot.locator("[data-pressure]").count(),0);assert.equal((await state()).pointCount,"1");assert.equal(await span(),D);
 await root.locator("#jumpDate").fill("2024-01-02");await root.locator("#jumpDate").dispatchEvent("change");await wait();assert.equal((await state()).pointCount,"1");await root.locator("#latest").click();await wait();assert.equal((await state()).pointCount,"1");await root.locator('[data-days="7"]').click();await wait();await root.locator("#weatherMode").click();await wait();await tab("record");assert.equal(await root.isVisible(),false);await tab("analysis");await wait();assert.equal((await state()).mode,"body");assert.equal((await state()).pointCount,"2");assert.equal(await p.locator("#total").textContent(),"3件");
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(bad,[]);await context.close();console.log("PASS integrated explorer "+name+" "+width+" read-only source split, periods, pinch, detail, old history and return to own records");
 }finally{await browser.close()}
 }
}finally{if(server)await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
