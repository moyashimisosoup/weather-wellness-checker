import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=JSON.parse(readFileSync(new URL("../evaluation/round-chicken-selected.json",import.meta.url),"utf8"));
test("round mascot SVGs match the exact selected indexed source pixels",()=>{
 const assets=new Map(source.assets.map(a=>[a[0],a[3]]));
 for(const [name,id] of [["normal","chicken-round"],["rest","chicken-round"],["done","chicken-round-receipt"]]){
  const svg=readFileSync(new URL("../assets/icons/chicken-"+name+".svg",import.meta.url),"utf8"),image=assets.get(id);
  assert.ok(svg.includes('viewBox="0 0 24 24"')&&svg.includes('shape-rendering="crispEdges"'));
  const grid=Array.from({length:24},()=>Array(24).fill("#00000000"));
  for(const m of svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="1" fill="(#[a-fA-F0-9]{6})"\/>/g)){
   const x=+m[1],y=+m[2],w=+m[3];assert.ok(x>=0&&y>=0&&y<24&&w>0&&x+w<=24);
   for(let k=x;k<x+w;k++){assert.equal(grid[y][k],"#00000000");grid[y][k]=m[4].toLowerCase()+"ff"}
  }
  assert.deepEqual(grid,image.rows.map(row=>[...row].map(c=>image.palette[parseInt(c,16)].toLowerCase())));
 }
});
