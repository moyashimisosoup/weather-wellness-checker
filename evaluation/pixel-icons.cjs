"use strict";
// APP-040 isolated artwork evaluation, pinned Pixel Puppet API. No app runtime integration.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const [upstream,out]=process.argv.slice(2).map(x=>path.resolve(x));
if(!upstream||!out)throw Error("usage: node evaluation/pixel-icons.cjs PIXEL_CHECKOUT NEW_OUTPUT");
const E=require(path.join(upstream,"src/core.js")),I=require(path.join(upstream,"src/image-request.js")),cli=require(path.join(upstream,"tools/puppet.cjs"));
const palette=["#00000000","#34495bff","#fffaf0ff","#dfdfd3ff","#e6877bff","#e9b86aff","#8caec3ff","#bed3deff","#f5c9b5ff","#b58048ff"];
function canvas(n){
 const rows=Array.from({length:n},()=>Array(n).fill(0));
 function dot(x,y,c){if(x>=0&&y>=0&&x<n&&y<n)rows[y][x]=c}
 function rect(x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)dot(i,j,c)}
 function oval(x,y,rx,ry,c){for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(((i-x)/rx)**2+((j-y)/ry)**2<=1)dot(i,j,c)}
 function ring(x,y,rx,ry,c){oval(x,y,rx,ry,1);oval(x,y,rx-1,ry-1,c)}
 function line(x,y,xx,yy,c){const dx=Math.abs(xx-x),dy=-Math.abs(yy-y),sx=x<xx?1:-1,sy=y<yy?1:-1;let e=dx+dy;for(;;){dot(x,y,c);if(x===xx&&y===yy)break;let e2=e*2;if(e2>=dy){e+=dy;x+=sx}if(e2<=dx){e+=dx;y+=sy}}}
 return {dot,rect,oval,ring,line,image(){return {palette,rows:rows.map(r=>r.map(x=>x.toString(16)).join(""))}}}
}
function chicken(style,done=false){
 const c=canvas(24),{dot,rect,oval,ring,line}=c;
 // All candidates are neutral/receiving, independent of recorded health and weather.
 if(style==="round"){
  oval(11.5,21.5,7,1,3);
  rect(8,19,2,3,9);rect(14,19,2,3,9);rect(7,21,4,1,5);rect(13,21,4,1,5);
  oval(9,4,2,3,4);oval(12,3,2,3,4);oval(15,4,2,2,4);
  ring(11.5,12.5,9.5,8.5,2);oval(11.5,17,7,3,3);oval(11.5,13,7.5,6.5,2);
  oval(4,15,2,3,3);oval(19,15,2,3,3);
  rect(7,10,2,3,1);rect(15,10,2,3,1);dot(7,10,2);dot(15,10,2);
  rect(5,14,3,1,8);rect(16,14,3,1,8);
  rect(10,13,4,2,5);rect(11,15,2,1,9);
 }else{
  oval(11,21.5,7,1,3);rect(8,19,2,3,9);rect(13,19,2,3,9);rect(7,21,4,1,5);rect(12,21,4,1,5);
  ring(5,12,3,4,2);ring(10,14,8,7,2);oval(10,18,6,2,3);
  oval(13,4,2,3,4);oval(16,3.5,2,3,4);oval(18,5,2,2,4);
  ring(15,9.5,6.5,6.5,2);
  oval(10,14,4,3,3);line(7,13,8,15,6);line(8,15,12,15,6);
  rect(16,8,2,3,1);dot(16,8,2);rect(17,12,3,1,8);rect(20,10,3,2,5);dot(22,11,9);
 }
 if(done){dot(3,3,6);rect(2,4,3,1,6);dot(3,5,6);dot(21,1,5);rect(20,2,3,1,5);dot(21,3,5)}
 return c.image();
}
function weather(kind){
 const c=canvas(16),{dot,rect,oval,line}=c;
 function cloud(y){oval(6,y,4,4,6);oval(10,y+2,4,3,6);oval(3,y+2,3,3,6);rect(3,y+1,9,5,6);oval(6,y,3,3,2);oval(10,y+2,3,2,2);oval(3,y+2,2,2,2);rect(3,y+1,9,3,2);rect(4,y+4,8,1,7)}
 if(kind==="sun"){oval(7.5,7.5,4.5,4.5,9);oval(7.5,7.5,3.5,3.5,5);dot(6,6,2);dot(7,5,2);for(const [x,y,xx,yy] of [[7,0,7,2],[8,0,8,2],[7,13,7,15],[8,13,8,15],[0,7,2,7],[13,7,15,7],[2,2,3,3],[12,2,13,3],[2,13,3,12],[12,12,13,13]])line(x,y,xx,yy,5)}
 else if(kind==="fog"){for(let i=0;i<3;i++){const y=3+i*4,x=i%2?4:1;rect(x,y,11,2,6);rect(x+1,y,8,1,7)}}
 else {cloud(kind==="cloud"?6:4);if(kind==="rain")for(const [x,y] of [[3,11],[8,12],[12,10]]){dot(x,y,6);rect(x-1,y+1,2,2,6);dot(x-1,y+3,6)}
 if(kind==="snow")for(const [x,y] of [[3,12],[8,14],[12,11]]){dot(x,y-1,6);rect(x-1,y,3,1,6);dot(x,y+1,6)}
 if(kind==="thunder"){rect(8,8,4,2,5);rect(6,10,5,2,5);rect(8,12,2,2,5);dot(7,14,5);dot(6,15,5)}
 }
 return c.image();
}
const specs=[
 ["chicken-round","丸いニワトリ A",24,chicken("round")],
 ["chicken-side","横向きニワトリ B",24,chicken("side")],
 ["chicken-round-receipt","A 記録受領",24,chicken("round",true)],
 ["chicken-side-receipt","B 記録受領",24,chicken("side",true)],
 ...[["sun","晴"],["cloud","曇"],["rain","雨"],["snow","雪"],["fog","霧"],["thunder","雷"]].map(([k,label])=>["weather-"+k,label,16,weather(k)])
];
specs.push(...require("./pixel-icon-expansion.cjs")(canvas));
specs.push(...require("./pixel-icon-polish.cjs")());
async function main(){
 fs.mkdirSync(out);const manifest=[];
 for(const [id,label,n,image] of specs){
  const request=I.makeRequest({requestId:"wwc-"+id+"-v1",caller:"weather-wellness-checker",width:n,height:n,maxColors:9,kind:"custom",brief:label+"。Quiet notebookの紙色・青灰・珊瑚色。透過背景、整数画素、既存素材を変更しない。"});
  const proposal=await I.proposal(request,image),result=await I.prepare(request,JSON.stringify(proposal)),project=await I.verifyResult(request,JSON.stringify(result));
  const c=E.compile(project);assert.equal(c.width,n);assert.equal(c.height,n);assert.ok(c.original.some(Boolean));assert.ok(c.original.some(v=>v===0));
  await assert.rejects(()=>I.verifyResult(request,JSON.stringify({...result,outputHash:"sha256:wrong"})));
  for(const [suffix,value] of [["request",request],["proposal",proposal],["result",result],["asset",project]])fs.writeFileSync(path.join(out,id+"."+suffix+".json"),JSON.stringify(value,null,2)+"\n",{flag:"wx"});
  fs.writeFileSync(path.join(out,id+".png"),cli.encodePNG(c.original,c.width,c.height,c.palette),{flag:"wx"});
  manifest.push({id,label,category:id.endsWith("-v3")?"polished":id.startsWith("chicken-")?"character":id.startsWith("weather-simple-")?"weather-simple":id.startsWith("weather-")?"weather":id.startsWith("rating-")?"rating":"ui",width:n,height:n,outputHash:result.outputHash});
 }
 fs.copyFileSync(path.join(__dirname,"../assets/icons/chicken-normal.svg"),path.join(out,"original-chicken.svg"));
 fs.writeFileSync(path.join(out,"manifest.json"),JSON.stringify({pixelCommit:"327c737ec1d21744eb18541e1c07abaeaa0916f1",purpose:"evaluation only; no human approval or production adoption",assets:manifest},null,2));
 const card=(x,big,small)=>'<figure><img src="'+x.id+'.png" alt="" width="'+big+'" height="'+big+'"><figcaption>'+x.label+'</figcaption><img src="'+x.id+'.png" alt="" width="'+small+'" height="'+small+'"><small> 実寸相当</small></figure>';
 const group=(title,cat,big,small)=>'<h2>'+title+'</h2><section>'+manifest.filter(x=>x.category===cat).map(x=>card(x,big,small)).join("")+'</section>';
 const weatherPairs=manifest.filter(x=>x.category==="weather").map(x=>{const simple=manifest.find(y=>y.id===x.id.replace("weather-","weather-simple-"));return '<figure><figcaption>'+x.label+'</figcaption><div class="pair"><div><img src="'+x.id+'.png" alt="" width="48" height="48"><br><img src="'+x.id+'.png" alt="" width="20" height="20"><small> 詳細</small></div><div><img src="'+simple.id+'.png" alt="" width="48" height="48"><br><img src="'+simple.id+'.png" alt="" width="20" height="20"><small> 簡略</small></div></div></figure>'}).join("");
 fs.writeFileSync(path.join(out,"index.html"),'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pixel Puppet 素材見本 v2</title><style>*{box-sizing:border-box}body{font:16px system-ui;background:#f7f6f1;color:#34495b;padding:20px;max-width:960px;margin:auto}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}figure{margin:0;padding:12px;text-align:center;background:#fffefa;border:1px solid #becdd5;border-radius:14px}img{image-rendering:pixelated;vertical-align:middle}figcaption{margin:8px 0;font-size:14px}small{color:#526775;font-size:11px}.pair{display:flex;justify-content:center;gap:8px}.pair>div{min-width:0}h2{font-size:18px;margin-top:32px}p{font-size:14px}</style><h1>Quiet notebook · ピクセル素材集</h1><p>Pixel Puppet 経由の評価用素材。既存画像は未変更。色や記号は体調の評価・診断を意味しません。</p><h2>ニワトリ</h2><section><figure><img src="original-chicken.svg" alt="" width="96" height="96"><figcaption>現行 G</figcaption><img src="original-chicken.svg" alt="" width="48" height="48"><small> 実寸相当</small></figure>'+manifest.filter(x=>x.category==="character").map(x=>card(x,96,48)).join("")+'</section><h2>天気：詳細と簡略の比較</h2><section>'+weatherPairs+'</section>'+group("体調・期間の印象","rating",64,24)+group("汎用UIアイコン","ui",48,24)+'<p>実際のUIではアイコンに操作名・読み上げラベルを併用します。配布・採用・権利の確認は別工程です。</p></html>');
 const polished=manifest.filter(x=>x.category==="polished");
 assert.equal(polished.length,27);assert.equal(manifest.length,87);
 const compare=polished.map(x=>{const old=manifest.find(y=>y.id===x.id.slice(0,-3));assert.ok(old&&old.width===x.width);assert.notEqual(old.outputHash,x.outputHash);const big=x.width===24?96:64,small=x.width===24?48:24;return '<figure><figcaption>'+x.label+'</figcaption><div class="pair">'+[old,x].map((v,i)=>'<div><img src="'+v.id+'.png" alt="" width="'+big+'" height="'+big+'"><br><img src="'+v.id+'.png" alt="" width="'+small+'" height="'+small+'"><br><small>'+(i?"v3 校正版":"v2 原案")+'</small></div>').join("")+'</div></figure>'}).join("");
 fs.writeFileSync(path.join(out,"polish.html"),'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pixel Puppet v2→v3 校正比較</title><style>*{box-sizing:border-box}body{font:16px system-ui;background:#f7f6f1;color:#34495b;padding:20px;max-width:1000px;margin:auto}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:12px}figure{margin:0;padding:12px;background:#fffefa;border:1px solid #becdd5;border-radius:14px;text-align:center}img{image-rendering:pixelated}figcaption{margin:8px 0}.pair{display:flex;justify-content:center;gap:16px}small{font-size:12px}</style><h1>v2 → v3 校正比較</h1><p>元の60点は保持。手置き27点は別原画・評価専用。</p><section>'+compare+'</section></html>');
 console.log("PASS Pixel Puppet request/proposal/result/compile/render: "+manifest.length+" assets");
}
main().catch(e=>{console.error(e);process.exitCode=1});
