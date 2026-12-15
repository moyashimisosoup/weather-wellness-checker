"use strict";
// Original indexed proposals for the isolated Pixel Puppet trial.
// Every image is handed through the pinned upstream request/prepare/verify/compile pipeline.
module.exports=function expanded(canvas){
 function pen(c){const {dot,line}=c;return (x,y,X,Y,color=1)=>{for(let a=0;a<2;a++)for(let b=0;b<2;b++)line(x+a,y+b,X+a,Y+b,color)}}
 function polygon(c,points,color){
  // Rasterize at pixel centers; edges are integer-pixel lines.
  for(let y=0;y<24;y++)for(let x=0;x<24;x++){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i],[d,e]=points[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)inside=!inside}if(inside)c.dot(x,y,color)}
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];c.line(...a,...b,color)}
 }
 function hen(kind,receipt=false){
  const c=canvas(24),{dot,rect,oval,ring,line}=c;
  // Distinct silhouette: elevated tail feathers, neck, serrated comb, wattle and two toes.
  if(kind==="standing"){
   // Feet and legs behind the body.
   rect(9,18,2,4,9);rect(15,18,2,4,9);rect(9,19,1,3,5);rect(15,19,1,3,5);
   rect(8,21,5,1,9);rect(14,21,5,1,9);dot(11,20,5);dot(17,20,5);
   polygon(c,[[3,7],[2,5],[5,7],[5,3],[8,6],[10,11],[7,15],[3,13]],1);
   polygon(c,[[3,7],[5,8],[6,5],[8,7],[9,11],[6,13],[4,12]],2);
   line(5,9,7,12,3);line(7,7,8,10,3);
   ring(11,13,8,6.5,2);oval(10,17,5.5,1.8,3);
   // Taller neck and small head.
   polygon(c,[[12,12],[12,7],[14,4],[17,4],[20,6],[20,10],[17,13],[16,15]],1);
   polygon(c,[[13,12],[13,7],[15,5],[17,5],[19,7],[19,10],[16,13],[15,14]],2);
   polygon(c,[[13,4],[13,2],[15,3],[16,1],[17,3],[19,2],[19,5],[15,5]],4);
   polygon(c,[[19,7],[22,8],[23,9],[19,10]],9);rect(19,8,3,1,5);
   rect(18,10,2,2,4);dot(18,12,4);
   rect(16,7,2,2,1);dot(16,7,2);
   // Folded wing with a feathery scalloped tip.
   polygon(c,[[5,12],[8,10],[12,10],[14,12],[12,15],[9,16],[7,15]],3);
   polygon(c,[[6,12],[8,11],[12,11],[13,12],[11,14],[9,15],[7,14]],2);
   line(7,13,9,14,6);line(9,14,11,13,6);
  }else{
   // A squat hen, not a chick: adult comb, neck, wattle, long fan tail.
   rect(8,19,2,3,9);rect(13,19,2,3,9);rect(7,21,5,1,9);rect(12,21,5,1,9);
   polygon(c,[[2,8],[2,5],[5,7],[5,3],[8,6],[10,10],[10,14],[5,14]],1);
   polygon(c,[[3,7],[5,9],[6,5],[8,7],[9,11],[6,13],[4,12]],2);
   line(5,9,7,12,3);
   ring(11,14,9,6.5,2);oval(11,18,7,1.5,3);
   polygon(c,[[12,12],[12,8],[14,5],[18,4],[21,7],[21,11],[18,14],[17,15]],1);
   polygon(c,[[13,12],[13,8],[15,6],[18,5],[20,7],[20,11],[17,14]],2);
   polygon(c,[[13,5],[13,3],[15,4],[16,1],[18,3],[20,2],[20,5],[17,6]],4);
   polygon(c,[[20,8],[23,9],[23,10],[20,11]],9);rect(20,9,3,1,5);
   rect(19,11,2,2,4);dot(19,13,4);rect(17,8,2,2,1);dot(17,8,2);
   oval(9,14,5,3.5,3);oval(9,13.5,4,2.5,2);line(6,14,8,15,6);line(8,15,11,14,6);
  }
  if(receipt){dot(2,2,6);rect(1,3,3,1,6);dot(2,4,6);dot(22,1,5);rect(21,2,3,1,5);dot(22,3,5)}
  return c.image()
 }
 function weatherSimple(k){const c=canvas(16),{dot,rect,oval,line}=c,p=pen(c);
  const cloud=(y=0)=>{oval(6,5+y,4,3,6);oval(10,7+y,4,3,6);oval(3,7+y,3,2,6);rect(3,6+y,8,4,6)};
  if(k==="sun"){oval(7.5,7.5,3.5,3.5,9);rect(7,0,2,3,9);rect(7,13,2,3,9);rect(0,7,3,2,9);rect(13,7,3,2,9);line(2,2,3,3,9);line(12,3,13,2,9);line(2,13,3,12,9);line(12,12,13,13,9)}
  else if(k==="fog"){rect(2,3,11,2,1);rect(4,7,11,2,1);rect(1,11,11,2,1)}
  else {cloud(k==="cloud"?1:-1);
   if(k==="rain")for(const x of [3,8,12]){line(x+1,10,x,12,1);line(x,12,x-1,14,1)}
   if(k==="snow"){for(const [x,y] of [[4,11],[11,13]]){rect(x-1,y,3,1,1);rect(x,y-1,1,3,1)}}
   if(k==="thunder"){polygon(c,[[9,7],[13,7],[10,11],[13,11],[7,15],[8,11],[5,11]],9)}
  }
  return c.image()
 }
 function rating(k){const c=canvas(16),{dot,rect,oval,line}=c,p=pen(c);const ink=k==="good"?6:k==="bad"?4:1;
  if(k==="good"){oval(7.5,7.5,6,6,ink);oval(7.5,7.5,3.8,3.8,0)}
  if(k==="normal"){p(7,1,1,12);p(7,1,13,12);rect(1,12,14,2,1)}
  if(k==="bad"){p(3,3,11,11,ink);p(11,3,3,11,ink)}
  if(k==="variable"){p(1,8,4,5);p(4,5,9,10);p(9,10,13,6)}
  if(k==="unknown"){p(4,3,9,3);p(9,3,11,5);p(11,5,11,6);p(11,6,7,9);rect(7,12,2,2,1)}
  const img=c.image();img.palette=[...img.palette];img.palette[6]="#426c8cff";img.palette[4]="#a6574dff";return img
 }
 function generic(k){const c=canvas(16),{dot,rect,oval,line}=c,p=pen(c);
  const box=(x,y,w,h)=>{rect(x,y,w,2,1);rect(x,y+h-2,w,2,1);rect(x,y,2,h,1);rect(x+w-2,y,2,h,1)};
  const arrow=(d)=>{if(d==="left"){p(3,7,13,7);p(3,7,7,3);p(3,7,7,11)}else if(d==="right"){p(2,7,12,7);p(12,7,8,3);p(12,7,8,11)}else if(d==="down"){p(7,2,7,12);p(7,12,3,8);p(7,12,11,8)}else{p(7,12,7,2);p(7,2,3,6);p(7,2,11,6)}};
  switch(k){
   case "record":case "edit":p(3,11,11,3);p(4,12,12,4);rect(2,12,3,2,1);p(9,2,12,5);break;
   case "calendar":box(1,3,14,12);rect(2,6,12,2,1);rect(4,1,2,4,1);rect(10,1,2,4,1);rect(4,10,2,2,1);rect(9,10,2,2,1);break;
   case "history":case "clock":oval(7.5,7.5,6.5,6.5,1);oval(7.5,7.5,4.5,4.5,0);rect(7,4,2,5,1);rect(7,7,4,2,1);if(k==="history"){rect(1,1,6,4,0);p(1,5,1,1);p(1,5,5,5)}break;
   case "chart":rect(1,1,2,13,1);rect(1,12,14,2,1);rect(5,7,2,4,1);rect(8,4,2,7,1);rect(11,2,2,9,1);break;
   case "trend":rect(1,1,2,13,1);rect(1,12,14,2,1);p(4,9,7,6);p(7,6,9,8);p(9,8,13,3);break;
   case "settings":oval(7.5,7.5,5.5,5.5,1);rect(6,0,4,3,1);rect(6,13,4,3,1);rect(0,6,3,4,1);rect(13,6,3,4,1);rect(2,2,3,3,1);rect(11,2,3,3,1);rect(2,11,3,3,1);rect(11,11,3,3,1);oval(7.5,7.5,2.5,2.5,0);break;
   case "search":oval(6,6,5,5,1);oval(6,6,3,3,0);p(9,9,13,13);break;
   case "back":arrow("left");break;case "next":arrow("right");break;
   case "down":arrow("down");break;case "up":arrow("up");break;
   case "check":p(2,8,5,11);p(5,11,12,4);break;
   case "close":p(3,3,11,11);p(11,3,3,11);break;
   case "plus":rect(7,2,2,12,1);rect(2,7,12,2,1);break;
   case "minus":rect(2,7,12,2,1);break;
   case "info":oval(7.5,7.5,6.5,6.5,1);oval(7.5,7.5,4.5,4.5,0);rect(7,5,2,2,1);rect(7,8,2,4,1);break;
   case "help":oval(7.5,7.5,6.5,6.5,1);oval(7.5,7.5,4.5,4.5,0);rect(6,4,4,1,1);rect(9,5,2,3,1);rect(7,7,3,2,1);rect(7,10,2,2,1);break;
   case "delete":rect(2,3,12,2,1);rect(6,1,4,2,1);box(4,6,8,9);rect(7,7,2,5,1);break;
   case "download":arrow("down");rect(1,12,2,3,1);rect(13,12,2,3,1);rect(1,13,14,2,1);break;
   case "upload":arrow("up");rect(1,12,2,3,1);rect(13,12,2,3,1);rect(1,13,14,2,1);break;
   case "book":box(1,2,7,12);box(7,2,8,12);rect(3,5,3,1,1);rect(10,5,3,1,1);rect(3,8,3,1,1);rect(10,8,3,1,1);break;
   case "bookmark":box(4,1,8,11);rect(4,10,8,4,0);p(4,9,4,13);p(10,9,10,13);p(4,13,7,10);p(7,10,10,13);break;
   case "save":box(2,1,12,14);rect(5,1,7,5,1);rect(7,2,3,3,0);box(5,9,6,6);break;
   case "undo":p(2,5,5,2);p(2,5,5,8);rect(2,4,9,2,1);p(10,5,12,7);p(12,7,12,10);p(12,10,9,13);rect(5,12,5,2,1);break;
   case "filter":p(2,2,13,2);p(2,2,6,7);p(13,2,9,7);p(6,7,6,13);p(9,7,9,11);p(9,11,6,13);break;
   case "menu":for(const y of [3,7,11])rect(2,y,12,2,1);break;
   case "location":oval(7.5,6,5,5,1);polygon(c,[[3,7],[12,7],[8,14],[7,14]],1);oval(7.5,5.5,2,2,0);break;
   case "note":box(3,1,10,14);rect(5,4,6,1,1);rect(5,7,6,1,1);rect(5,10,4,1,1);break;
   case "copy":box(5,1,9,11);rect(3,4,9,11,0);box(2,4,10,11);break;
   case "refresh":oval(7.5,7.5,6,6,1);oval(7.5,7.5,4,4,0);rect(10,0,6,5,0);p(13,1,13,5);p(9,5,13,5);break;
   case "moon":oval(7.5,7.5,6,6,1);oval(10.5,4.5,5,5,0);break;
   case "home":p(1,7,7,1);p(7,1,13,7);box(3,7,10,8);rect(7,10,3,5,0);break;
   case "heart":oval(5,5,3,3,1);oval(10,5,3,3,1);polygon(c,[[2,6],[13,6],[8,13],[7,13]],1);break;
   case "more":for(const x of [2,7,12])rect(x,7,2,2,1);break;
   default:throw Error("unknown icon "+k)
  }
  return c.image()
 }
 const ws=[["sun","晴"],["cloud","曇"],["rain","雨"],["snow","雪"],["fog","霧"],["thunder","雷"]];
 const ui=[["record","記録"],["calendar","カレンダー"],["history","履歴"],["clock","時計"],["chart","集計"],["trend","推移"],["settings","設定"],["search","検索"],["back","戻る"],["next","進む"],["down","下へ"],["up","上へ"],["check","確定"],["close","閉じる"],["plus","追加"],["minus","減らす"],["info","情報"],["help","ヘルプ"],["delete","削除"],["download","書き出し"],["upload","取り込み"],["book","本・日記"],["bookmark","しおり"],["save","保存"],["undo","取り消し"],["filter","絞り込み"],["menu","メニュー"],["location","地域"],["note","メモ"],["copy","複製"],["refresh","再取得"],["moon","月"],["home","ホーム"],["heart","お気に入り"],["more","その他"]];
 return [
 ["chicken-standing","C 白い成鶏・立ち姿",24,hen("standing")],
 ["chicken-hen","D ふっくら成鶏",24,hen("hen")],
 ["chicken-standing-receipt","C 記録受領",24,hen("standing",true)],
 ["chicken-hen-receipt","D 記録受領",24,hen("hen",true)],
 ...ws.map(([k,l])=>["weather-simple-"+k,l+"・簡略",16,weatherSimple(k)]),
 ...[["good","○ 良い"],["normal","△ 普通"],["bad","× 悪い"],["variable","〜 波がある"],["unknown","？ 覚えていない"]].map(([k,l])=>["rating-"+k,l,16,rating(k)]),
 ...ui.map(([k,l])=>["ui-"+k,l,16,generic(k)])
 ]
};
