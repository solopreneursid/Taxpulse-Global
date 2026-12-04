import test from "node:test";
import assert from "node:assert/strict";
import {parseIncome,calculateIncomeTax,rule} from "../public/platform/tax-calculator.mjs";
const run=(s,period="annual",jurisdiction="GB-ENG",year="2026-27")=>calculateIncomeTax({income:parseIncome(s),period,jurisdiction,year});
test("draft scope and source are explicit",()=>{assert.equal(rule.status,"draft");assert.equal(rule.effectiveFrom,"2026-04-06");assert.equal(rule.effectiveThrough,"2027-04-05");assert.throws(()=>run("50000","annual","IN"));assert.throws(()=>run("50000","annual","GB-ENG","2027-28"));});
test("income tax bands and taper boundaries",()=>{for(const [income,tax] of [["0",0n],["12570",0n],["12571",20n],["50000",748600n],["50270",754000n],["50271",754040n],["100000",2743200n],["100002",2743320n],["125140",4251600n],["125141",4251645n],["150000",5370300n]])assert.equal(run(income).tax,tax,income);});
test("monthly inputs annualize and maintain totals",()=>{const r=run("5000","monthly");assert.equal(r.gross,6000000n);assert.equal(r.tax,1143200n);assert.equal(r.afterTax+r.tax,r.gross);assert.equal(r.monthlyAfterTax,404733n);});
test("amount validation rejects unsupported and ambiguous values",()=>{assert.equal(parseIncome("12,345.67"),1234567n);for(const s of ["","-1","1e3","NaN","12,34","1.234","1,000,00","1000000001"])assert.throws(()=>parseIncome(s));assert.throws(()=>run("1000000000","monthly"));assert.throws(()=>run("100","weekly"));});
test("non-negative tax and monotonic progression",()=>{let prev=0n;for(let v=0;v<=200000;v+=137){const r=run(String(v));assert.ok(r.tax>=prev&&r.tax<=r.gross);assert.equal(r.afterTax+r.tax,r.gross);prev=r.tax;}});

test("ordinary monthly category A NI and salary estimate",()=>{const r=run("5000","monthly");assert.equal(r.employeeNI,321000n);assert.equal(r.net,4535800n);assert.equal(r.monthlyNet,377983n);assert.equal(r.net+r.employeeNI+r.tax,r.gross);});

import {incomeTaxCandidate} from "../src/statutory/gb-england-2026.mjs";
test("public-facing draft and private annual income tax agree",()=>{for(const salary of ["0","12570","12571","50270","100001","125140","150000","999999999"]){const a=run(salary);const b=incomeTaxCandidate({date:"2026-04-06",region:"England",salary,tradeProfit:"0",confirmScope:true});assert.equal(a.tax.toString(),b.incomeTax.minor);assert.equal(a.taxable.toString(),b.taxable.minor);}});
