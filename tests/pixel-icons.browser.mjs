// Isolated actual-app visual pilot. No change to shipped shell, assets, SW, records or APIs.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdir,stat} from "node:fs/promises";
import {resolve,sep,extname} from "node:path";
import {chromium,webkit} from "playwright";
const [site,assets,shots]=process.argv.slice(2).map(x=>resolve(x));
assert.ok(site&&assets&&shots,"usage: node tests/pixel-icons.browser.mjs STAGED_SITE PIXEL_OUTPUT NEW_SCREEN_DIR");
await mkdir(shots);
const mime={".html":"text/html; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"};
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,"http://localhost"),pixel=u.pathname.startsWith("/pixel/"),base=pixel?assets:site;
 const f=resolve(base,"."+(pixel?u.pathname.slice(6):u.pathname==="/"?"/index.html":u.pathname));
 if(!f.startsWith(base+sep)||!(await stat(f)).isFile())throw Error("path");
 res.writeHead(200,{"Content-Type":mime[extname(f)]||"application/octet-stream","Cache-Control":"no-store"});res.end(await readFile(f))
 }catch{res.writeHead(404);res.end("Not found")}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const variants={
 original:{},
 polished:{normal:"chicken-hen-v3",done:"chicken-hen-receipt-v3",rest:"chicken-hen-v3",weather:"weather-simple-",revision:"-v3"}
};
const ui={"settings":"ui-settings-v3","record":"ui-record-v3","history":"ui-history-v3","analysis":"ui-chart","trash":"ui-delete-v3"};
const weather={"晴":"sun","曇":"cloud","雨":"rain","雪":"snow","霧":"fog","雷":"thunder"};
async function decorate(page,broken=false){
 return page.evaluate(async({ui,weather,broken})=>{
  const url=id=>"/pixel/"+id+".png",cache=new Map();
  async function valid(id){if(!cache.has(id))cache.set(id,(async()=>{const i=new Image();i.src=url(id);try{await i.decode();return i.naturalWidth>0}catch{return false}})());return cache.get(id)}
  let n=0;
  const mapping={...ui,"chicken-normal":broken?"missing-evaluation-hen":"chicken-hen-v3","chicken-done":"chicken-hen-receipt-v3","chicken-rest":"chicken-hen-v3"};
  for(const img of document.querySelectorAll("img[src]")){
   const name=img.getAttribute("src").match(/assets\/icons\/([a-z0-9-]+)\.svg$/)?.[1],id=mapping[name];
   if(id&&await valid(id)){img.src=url(id);img.dataset.pixelCandidate=id;n++}
  }
  const marks={good:"good",normal:"normal",bad:"bad",unknown:"unknown"};
  for(const e of document.querySelectorAll("#overall .hero-mark,.rating-mark")){
   const key=e.closest("[data-rating]")?.dataset.rating||Object.keys(marks).find(k=>e.classList.contains("rating-"+k));
   if(!marks[key]||e.dataset.pixelCandidate)continue;
   const id="rating-"+marks[key]+"-v3";if(!await valid(id))continue;
   const img=document.createElement("img");img.alt="";img.src=url(id);img.setAttribute("aria-hidden","true");
   const size=e.classList.contains("hero-mark")?(innerWidth<=360?32:40):24;
   Object.assign(img.style,{width:size+"px",height:size+"px",display:"block",imageRendering:"pixelated",maxWidth:"none"});
   e.replaceChildren(img);e.dataset.pixelCandidate=id;n++;
  }
  for(const g of document.querySelectorAll("#weatherPreviewChart .weather-icon")){
   if(g.dataset.pixelCandidate||!weather[g.dataset.weather])continue;
   const id="weather-simple-"+weather[g.dataset.weather]+"-v3";if(!await valid(id))continue;
   const i=document.createElementNS("http://www.w3.org/2000/svg","image");
   i.setAttribute("href",url(id));i.setAttribute("width","16");i.setAttribute("height","16");i.setAttribute("aria-hidden","true");i.setAttribute("style","image-rendering:pixelated");
   for(const p of g.querySelectorAll("path"))p.setAttribute("visibility","hidden");
   g.append(i);g.dataset.pixelCandidate=id;n++;
  }
  return n
 },{ui,weather,broken})
}
async function flow(engine,engineName,width,height,variant){
 const browser=await engine.launch();try{
 const ctx=await browser.newContext({viewport:{width,height},locale:"ja-JP",timezoneId:"Asia/Tokyo",reducedMotion:"reduce",serviceWorkers:"block"});
 const p=await ctx.newPage(),errors=[],external=[],bad=[];
 p.on("pageerror",e=>errors.push(String(e)));p.on("request",r=>{if(!r.url().startsWith(origin+"/"))external.push(r.url())});
 p.on("response",r=>{if(r.status()>=400)bad.push(r.url())});
 await p.clock.setFixedTime(new Date("2026-12-15T03:00:00Z"));
 const prefix=engineName+"-"+width+"-"+variant,paint=async()=>{if(variant==="polished")await decorate(p);await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))))};
 const fit=async()=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"horizontal overflow "+prefix);for(const b of await p.locator("#overall button:visible, nav button:visible,#save:visible").all()){const r=await b.boundingBox();assert.ok(r&&r.width>=44&&r.height>=44,"small target "+prefix)}};
 const shot=async name=>{await paint();await fit();await p.screenshot({path:resolve(shots,prefix+"-"+name+".png"),fullPage:true,animations:"disabled"})};
 await p.goto(origin+"/");await p.locator("#overall button").first().waitFor();
 assert.match(await p.locator("#storageMode").innerText(),/保存なし/);assert.equal(await p.locator("#weatherPreview").isVisible(),false);
 if(variant==="polished"){
  await decorate(p,true);assert.match(await p.locator(".checkin-hero .chicken").getAttribute("src"),/chicken-normal\.svg$/);
  assert.ok(bad.some(x=>x.endsWith("/missing-evaluation-hen.png")));bad.length=0;
 }
 await shot("record");
 if(variant==="polished"){
  assert.equal(await p.locator("#overall [data-pixel-candidate]").count(),3);
  assert.equal(await p.locator(".checkin-hero .chicken").getAttribute("data-pixel-candidate"),"chicken-hen-v3");
  assert.equal(await p.locator("#record .weather-icon").count(),0);
 }
 for(const [k,label] of [["good","良い"],["normal","普通"],["bad","悪い"]]){
  const b=p.locator("#overall").getByRole("button",{name:label,exact:true});
  await b.click();assert.equal(await b.getAttribute("aria-pressed"),"true");await paint();
  if(k==="normal")await shot("selected");
  await p.locator("#save").click();await p.locator("#feedback").waitFor({state:"visible"});
  assert.match(await p.locator("#status").innerText(),/記録しました/);if(k==="bad")await shot("receipt");
 }
 await p.locator('[data-tab="history"]').click();assert.equal(await p.locator(".recordcard").count(),3);await shot("history");
 if(variant==="polished")assert.equal(await p.locator("#list .rating-mark[data-pixel-candidate]").count(),3);
 await p.locator(".recordcard").first().getByRole("button",{name:"編集",exact:true}).click();assert.equal(await p.locator("#overall button[aria-pressed=true]").count(),1);await p.locator("#cancel").click();
 await p.locator('[data-tab="analysis"]').click();
 await p.locator("#analysisCounts summary").click();
 assert.equal(await p.locator("#total").innerText(),"3件");for(const k of ["Good","Normal","Bad"])assert.equal(await p.locator("#overall"+k).innerText(),"1件");
 await p.locator("#weatherPreviewPeriod").selectOption("7");await shot("analysis");
 assert.ok(await p.locator("#weatherPreviewChart .weather-icon").count()>0);
 if(variant==="polished"){
  const groups=await p.locator("#weatherPreviewChart .weather-icon").evaluateAll(gs=>gs.map(g=>({kind:g.dataset.weather,candidate:g.dataset.pixelCandidate||null,images:g.querySelectorAll("image").length,visiblePaths:[...g.querySelectorAll("path")].filter(p=>p.getAttribute("visibility")!=="hidden").length})));
  assert.ok(groups.some(g=>Object.hasOwn(weather,g.kind)));
  for(const g of groups){if(Object.hasOwn(weather,g.kind)){assert.equal(g.candidate,"weather-simple-"+weather[g.kind]+"-v3");assert.equal(g.images,1);assert.equal(g.visiblePaths,0)}else{assert.ok(["未取得","不明"].includes(g.kind));assert.equal(g.candidate,null);assert.equal(g.images,0);assert.ok(g.visiblePaths>0)}}
 }
 await p.locator("#weatherPreview").screenshot({path:resolve(shots,prefix+"-weather.png"),animations:"disabled"});
 await p.locator("#weatherPreviewPeriod").selectOption("30");await shot("long-range");
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(bad,[]);
 await p.reload();await p.locator("#overall button").first().waitFor();await p.locator('[data-tab="history"]').click();assert.equal(await p.locator(".recordcard").count(),0);
 await ctx.close();console.log("PASS "+prefix+" original app interactions, visual pilot and no persistent records");
 }finally{await browser.close()}
}
try{for(const [engine,name,width,height] of [[chromium,"chromium",320,640],[chromium,"chromium",390,844],[chromium,"chromium",1280,900],[webkit,"webkit",390,844]])for(const variant of Object.keys(variants))await flow(engine,name,width,height,variant)}finally{await new Promise(r=>server.close(r))}
