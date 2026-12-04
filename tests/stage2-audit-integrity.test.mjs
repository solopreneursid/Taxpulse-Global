import test from "node:test";
import assert from "node:assert/strict";
import {auditPassed} from "../verification/stage2-source-check.mjs";
const healthy = () => ({issues:[],matched:1,targets:1,coverage:[{status:"partial-component-evidence-matched"}]});
test("component audit passes only with complete healthy observations",()=>{
  assert.equal(auditPassed(healthy()),true);
  assert.equal(auditPassed({...healthy(),issues:[{id:"source",category:"source-unavailable"}]}),false);
  assert.equal(auditPassed({...healthy(),matched:0}),false);
  assert.equal(auditPassed({...healthy(),coverage:[{status:"unresolved-component-evidence"}]}),false);
  assert.equal(auditPassed({...healthy(),coverage:[{status:"no-structured-check"}]}),false);
});
