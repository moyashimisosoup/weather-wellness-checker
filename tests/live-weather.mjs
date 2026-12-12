// Explicit network test: one public city and one fixed historical day. No app data.
import assert from "node:assert/strict";
import {fetchArchive,HOURLY,MODEL} from "../src/weather.mjs";
const place={id:"public-test-sapporo",latitude:43.06,longitude:141.35};
const date="2024-01-15";
const response=await fetchArchive(place,date,date,{signal:AbortSignal.timeout(30000),fetchImpl:async(url,options)=>{const res=await fetch(url,{...options,headers:{Origin:"https://example.org"}});console.log("Archive HTTP",res.status,"CORS",res.headers.get("access-control-allow-origin"));assert.equal(res.ok,true,"HTTP "+res.status);assert.ok(["*","https://example.org"].includes(res.headers.get("access-control-allow-origin")),"CORS header missing");return res}});
assert.equal(response.model,MODEL);assert.equal(response.rows.length,24);assert.equal(response.missingHours,0);assert.ok(response.rows.every(row=>HOURLY.every(k=>Number.isFinite(row[k]))));assert.ok(response.rows.every(row=>row.pressure_msl>800&&row.pressure_msl<1150));
console.log("PASS live archive contract: 24 complete UTC hours; ERA5; units and CORS response header verified");
