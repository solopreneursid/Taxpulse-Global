import test from "node:test";import assert from "node:assert/strict";import {validatePilot,summarizePilot} from "../public/pilot.mjs";
const r={schema:1,id:"12345678-1234-4234-8234-123456789abc",market:"IN",experiment:"reserve",price:299,intent:"yes",usefulness:"useful",frequency:"monthly"};
test("valid responses aggregate and deduplicate",()=>{assert.equal(validatePilot(r),r);const x=summarizePilot([r,r]).find(x=>x.market==="IN"&&x.experiment==="reserve");assert.equal(x.responses,1);assert.equal(x.yes,1);assert.equal(x.repeat,1)});
test("reject private fields, price mismatch, conflicts",()=>{for(const x of [{...r,income:100},{...r,price:0},{...r,market:"ZZ"}])assert.throws(()=>validatePilot(x));assert.throws(()=>summarizePilot([r,{...r,intent:"no"}]))});
test("empty pilot never invents observations",()=>{assert.equal(summarizePilot([]).length,9);assert.ok(summarizePilot([]).every(x=>x.responses===0))});
