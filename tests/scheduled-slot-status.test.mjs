import test from "node:test";import assert from "node:assert/strict";import {scheduledSlotStatus} from "../src/analysis-quality.mjs";
const rec=(id,at,zone="Asia/Tokyo",entry_type="scheduled")=>({record_id:id,observed_at:at,time_zone:zone,entry_type});
test("daily rhythm uses the same recorded local day and slots; excludes event and edited record",()=>{
 const records=[rec("a","2024-01-02T02:59:00Z"),rec("b","2024-01-02T03:00:00Z"),rec("c","2024-01-02T03:01:00Z"),rec("d","2024-01-02T03:00:00Z","Asia/Tokyo","event"),rec("e","2024-01-01T14:59:00Z"),rec("f","2024-01-02T03:00:00Z","America/New_York"),rec("g","2024-01-02T03:00:00Z",null)];
 assert.deepEqual(scheduledSlotStatus(records,"2024-01-02T03:00:00Z","Asia/Tokyo"),{day:"2024-01-02",slot:"pm",counts:{am:1,pm:2}});
 assert.deepEqual(scheduledSlotStatus(records,"2024-01-02T02:59:00Z","Asia/Tokyo","a"),{day:"2024-01-02",slot:"am",counts:{am:0,pm:2}});
 assert.equal(scheduledSlotStatus(records,"bad","Asia/Tokyo"),null);assert.equal(scheduledSlotStatus(records,"2024-01-02T03:00:00Z","Bad/Zone"),null);
});
