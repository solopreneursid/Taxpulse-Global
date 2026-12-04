import test from "node:test";
import assert from "node:assert/strict";
import {minor,career,reserve,mobility} from "../public/core.mjs";
import {validateEvent} from "../src/worker.mjs";
test("decimal input exact and rejects malformed values",()=>{assert.equal(minor("12.34"),1234);for(const x of ["-1","1e4","1.234","NaN","", "10000000000"])assert.throws(()=>minor(x))});
test("career permits negative savings",()=>assert.deepEqual(career(100,200,300,100),{current:-100,proposed:200,delta:300}));
test("reserve rounds upward and handles overfunding",()=>{assert.deepEqual(reserve(100,10,20,3),{remaining:70,monthly:24,excess:0});assert.deepEqual(reserve(100,150,0,1),{remaining:0,monthly:0,excess:50});for(const n of [0,13,1.5,NaN])assert.throws(()=>reserve(100,0,0,n))});
test("mobility includes one-off costs",()=>assert.deepEqual(mobility(500,400,700,500,1500),{current:100,target:200,firstYear:-300}));
test("event allowlist rejects financial fields and invalid market",()=>{const v={id:"12345678-1234-4234-8234-123456789abc",market:"IN",experiment:"career",event:"view"};assert.equal(validateEvent(v),true);assert.equal(validateEvent({...v,income:100}),false);assert.equal(validateEvent({...v,market:"XX"}),false);assert.equal(validateEvent({...v,event:"intent",intent:"yes"}),true);assert.equal(validateEvent({...v,event:"intent"}),false);});
