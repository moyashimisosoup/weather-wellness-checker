import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
import {chromium,webkit} from "playwright";
const html=await readFile("evaluation/analysis-explorer.html","utf8");
await mkdir("test-artifacts",{recursive:true});
for(const [name,engine,width,height] of [["chromium",chromium,320,740],["chromium",chromium,1280,900],["webkit",webkit,390,844]]){
 const browser=await engine.launch();try{
 const p=await browser.newPage({viewport:{width,height},locale:"ja-JP",timezoneId:"Asia/Tokyo",hasTouch:width<500});
 const errors=[],requests=[];p.on("pageerror",e=>errors.push(String(e)));p.on("request",r=>requests.push(r.url()));await p.setContent(html);
 const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const span=()=>p.evaluate(()=>view.end-view.start),hour=3600000,day=24*hour;
 const shot=async n=>{await wait();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:"test-artifacts/explorer-"+name+"-"+width+"-"+n+".png",fullPage:true})};
 assert.equal(await span(),7*day);await shot("week");for(const b of await p.locator(".periods button").all()){const rect=await b.boundingBox();assert.ok(rect.width>=44&&rect.height>=44,"period touch target") }
 for(const d of [1,3,7,30,90,365]){await p.locator('[data-days="'+d+'"]').click();await wait();assert.equal(await span(),d*day);assert.equal(await p.locator('[data-days="'+d+'"]').getAttribute("aria-pressed"),"true")}
 await shot("year");await p.locator("#weatherMode").click();await shot("year-weather");
 // Set continuous range and verify not snapped to a preset.
 await p.locator("#zoom").evaluate(e=>{e.value="420";e.dispatchEvent(new Event("input",{bubbles:true}))});await wait();assert.ok((await span())>day&&(await span())<365*day);assert.equal(await p.locator("[data-days][aria-pressed=true]").count(),0);
 await p.locator('[data-days="7"]').click();await p.locator("#latest").click();await wait();
 const box=await p.locator("#plot").boundingBox(),x=f=>box.x+box.width*f,y=box.y+55;
 // Synthetic two-pointer pinch exercises the actual handlers. Actual touch-device feel remains unverified.
 await p.locator("#plot").evaluate((e,{x1,x2,y})=>{const fire=(type,id,x)=>e.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:"touch",clientX:x,clientY:y,bubbles:true,button:0}));fire("pointerdown",11,x1);fire("pointerdown",12,x2);fire("pointermove",11,x1-25);fire("pointermove",12,x2+25);fire("pointerup",12,x2+25);fire("pointerup",11,x1-25)},{x1:x(.4),x2:x(.6),y});await wait();assert.ok((await span())<7*day&&(await span())>=day);
 await p.locator('[data-days="7"]').click();await p.locator("#latest").click();await wait();
 await p.locator("#plot").focus();await p.keyboard.press("ArrowRight");await wait();assert.equal(await p.locator("#clear").isEnabled(),true);assert.match(await p.locator("#selectionText").innerText(),/選択中/);await shot("cursor");await p.keyboard.press("Escape");await wait();assert.equal(await p.locator("#clear").isEnabled(),false);
 await p.locator('[data-days="30"]').click();await wait();await p.locator("#plot").focus();await p.keyboard.press("ArrowRight");await wait();assert.ok(await p.locator("#drill").isVisible());await p.locator("#drill").click();await wait();assert.ok((await span())<=7*day);
 await p.locator('[data-days="7"]').click();await p.locator("#latest").click();await wait();let before=await p.evaluate(()=>view.start);
 await p.mouse.move(x(.4),y);await p.mouse.down();await p.mouse.move(x(.72),y,{steps:5});await p.mouse.up();await wait();assert.ok(await p.evaluate(()=>view.start)<before);
 await p.locator("#latest").click();await wait();assert.equal(await p.evaluate(()=>view.end),await p.evaluate(()=>END));
 // Missing pressure is not interpolated; no point is fabricated for an empty hour.
 await p.evaluate(()=>{setView(END-7*D,END);const gap=weather.find(w=>w.at>=view.start&&w.pressure===null&&!records.some(r=>r.at>=w.at&&r.at<w.at+H));selected=gap.at+1;pinned=true;schedule()});await wait();assert.match(await p.locator("#selectionStats").innerText(),/未取得/);assert.match(await p.locator("#selectionText").innerText(),/時点記録はありません/);await shot("missing");
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log("PASS "+name+" "+width+" presets, continuous zoom, pinch, drag, cursor, missing values and responsive layout");
 }finally{await browser.close()}
}
