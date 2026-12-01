import test from "node:test";import assert from "node:assert/strict";import {evaluateReport} from "../public/decision-gate.mjs";
const r={market:"IN",experiment:"reserve",visitors:100,completions:30,eligible_7d:80,returned_7d:10,yes_intent:10,maybe_intent:5,no_intent:5};
test("empty evidence never passes",()=>{const rows=evaluateReport({rows:[]});assert.equal(rows.length,9);assert.equal(rows.some(x=>x.ready),false)});
test("sample gate and ratios",()=>{const x=evaluateReport({rows:[r]}).find(x=>x.market==="IN"&&x.experiment==="reserve");assert.equal(x.ready,true);assert.equal(x.returnRate,0.125);assert.equal(x.yesRate,0.5)});
test("invalid cohorts rejected",()=>{for(const rows of [[r,r],[{...r,completions:101}],[{...r,visitors:-1}],[{...r,yes_intent:31}],[{...r,market:"XX"}]])assert.throws(()=>evaluateReport({rows}))});
