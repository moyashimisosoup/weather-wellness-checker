/* Static shell only. Bump CACHE_VERSION on every shell release. */
const CACHE_VERSION="20";
const scope=new URL(self.registration.scope);
const prefix="wwc-shell:"+scope.href+":";
const CACHE=prefix+CACHE_VERSION;
const FILES=[
  "index.html",
  "manifest.webmanifest",
  "assets/icon-g.png",
  "assets/icon-g-192.png",
  "assets/icon-g-512.png",
  "assets/icons/add.svg",
  "assets/icons/analysis.svg",
  "assets/icons/bell.svg",
  "assets/icons/calendar.svg",
  "assets/icons/check.svg",
  "assets/icons/chevron-down.svg",
  "assets/icons/chevron-right.svg",
  "assets/icons/chicken-done.svg",
  "assets/icons/chicken-normal.svg",
  "assets/icons/chicken-rest.svg",
  "assets/icons/clock.svg",
  "assets/icons/close.svg",
  "assets/icons/download.svg",
  "assets/icons/eye-off.svg",
  "assets/icons/factor-cold.svg",
  "assets/icons/factor-sleep.svg",
  "assets/icons/factor-stress.svg",
  "assets/icons/history.svg",
  "assets/icons/info.svg",
  "assets/icons/location.svg",
  "assets/icons/memo.svg",
  "assets/icons/pressure.svg",
  "assets/icons/record.svg",
  "assets/icons/settings.svg",
  "assets/icons/symptom-dizzy.svg",
  "assets/icons/symptom-ear.svg",
  "assets/icons/symptom-headache.svg",
  "assets/icons/symptom-malaise.svg",
  "assets/icons/symptom-nausea.svg",
  "assets/icons/symptom-neck.svg",
  "assets/icons/symptom-none.svg",
  "assets/icons/symptom-sleepy.svg",
  "assets/icons/trash.svg",
  "assets/icons/upload.svg",
  "src/ai-local.mjs",
  "src/alignment.mjs",
  "src/analysis-quality.mjs",
  "src/analysis-validation.mjs",
  "src/app.mjs",
  "src/local-store.mjs",
  "src/unified-store.mjs",
  "src/recall-ui.mjs",
  "src/analysis-explorer.mjs",
  "src/explorer-inputs.mjs",
  "evaluation/reflection-model.mjs",
  "evaluation/reflection-storage-contract.mjs",
  "evaluation/reflection-timeline.mjs",
  "src/model.mjs",
  "src/style.css",
  "src/timeline.mjs",
  "src/timeline-view.mjs",
  "src/weather-sync.mjs",
  "src/weather.mjs",
  "evaluation/ai-bridge.mjs",
  "evaluation/reflection-draft.mjs"
];
const urls=new Set(FILES.map(p=>new URL(p,scope).href));
const index=new URL("index.html",scope).href;
self.addEventListener("install",event=>{event.waitUntil((async()=>{const cache=await caches.open(CACHE);try{await cache.addAll([...urls].map(url=>new Request(url,{cache:"reload",credentials:"omit"})))}catch(e){await caches.delete(CACHE);throw e}})())});
self.addEventListener("activate",event=>{event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==CACHE)await caches.delete(name);await self.clients.claim()})())});
self.addEventListener("fetch",event=>{const request=event.request;if(request.method!=="GET")return;const url=new URL(request.url);if(url.origin!==scope.origin)return;
 const key=request.mode==="navigate"&&(url.href===scope.href||url.href===index)?index:urls.has(url.href)?url.href:null;
 if(!key)return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE),response=await cache.match(key);return response||new Response("Offline shell unavailable. Reconnect and reinstall.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}})})());
});
