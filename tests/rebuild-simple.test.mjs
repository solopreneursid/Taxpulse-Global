import test from "node:test";
import assert from "node:assert/strict";
import {getCountries,getOptions,getScope,calculate} from "../public/rebuild/model.mjs";
test("fourteen countries, all exposed scopes execute their fictional examples",()=>{
 const countries=getCountries();assert.equal(countries.length,14);
 let count=0;
 for(const {id} of countries)for(const mode of ["income","salary","regional","corporate","indirect","gain","dividend","history","self","compare","partnership","credit"])for(const option of getOptions(mode,id)){
  const s=getScope(mode,option.id);const r=calculate({country:option.id,mode,values:s.example,confirmed:true,date:"2026-06-01",priceMode:"exclusive"});
  assert.equal(r.currency,s.currency);assert.equal(r.productionAuthorized,false);assert.equal(r.taxRulesVerified,false);
  assert.ok(Number.isFinite(r.advanced?r.amount:r.tax));count++;
 }
 assert.ok(count>=92);
});
test("invalid inputs and unsupported scopes fail closed",()=>{
 assert.throws(()=>getScope("unknown","IN"));assert.throws(()=>getScope("income","XX"));
 for(const values of [[],[""],["-1"],["1e9"],["NaN"]])assert.throws(()=>calculate({country:"IN",mode:"income",values,confirmed:true}));
 assert.throws(()=>calculate({country:"IN",mode:"income",values:["100000"],confirmed:false}));
 assert.deepEqual(getOptions("history","IN"),[]);
 assert.throws(()=>calculate({country:"GB",mode:"indirect",values:["100"],confirmed:true,date:"2027-01-01",priceMode:"exclusive"}));
});

test("existing scoped self-employment and regime comparison are exposed",()=>{for(const [mode,id,expected] of [["self","self-us",14129.55],["self","self-gb",13888.6],["compare","regime-in",159900]]){const s=getScope(mode,id);assert.equal(calculate({mode,country:id,values:s.example,confirmed:true}).amount,expected);}const r=calculate({mode:"income",country:"IN",values:["1200000"],confirmed:true});assert.equal(r.tax,0);assert.ok(r.detail.some(x=>x.label==="Rebate"&&x.amount>0));assert.ok(r.sources.length>0);});

test("scoped historical partnership and GST credit reconciliation",()=>{for(const [mode,id,values,expected] of [["partnership","partnership-in",["1000000"],312000],["partnership","partnership-in",["10000000"],3120000],["partnership","partnership-in",["10"],0],["credit","gst-credit-au",["1000","400"],600],["credit","gst-credit-sg",["900","300"],600],["credit","gst-credit-au",["100","200"],0]])assert.equal(calculate({mode,country:id,values,confirmed:true}).amount,expected);for(const amount of ["10000010","1","-1"])assert.throws(()=>calculate({mode:"partnership",country:"partnership-in",values:[amount],confirmed:true}));});

test("new scope navigation",()=>{assert.ok(getOptions("credit","AU").some(s=>s.id==="gst-credit-au"));assert.ok(getOptions("credit","SG").some(s=>s.id==="gst-credit-sg"));assert.ok(getOptions("partnership","IN").some(s=>s.id==="partnership-in"));assert.deepEqual(getOptions("partnership","GB"),[]);});

test("India GST arithmetic requires an explicitly supplied rate",()=>{for(const [id,values,expected] of [["vat-in-gst-exclusive",["1000","18"],180],["vat-in-gst-inclusive",["1180","18"],180],["vat-in-gst-inclusive",["100","0"],0],["vat-in-gst-inclusive",["0.03","18"],0]])assert.equal(calculate({mode:"indirect",country:id,values,confirmed:true}).amount,expected);assert.throws(()=>calculate({mode:"indirect",country:"vat-in-gst-exclusive",values:["100","101"],confirmed:true}));assert.ok(getOptions("indirect","IN").some(s=>s.id==="vat-in-gst-inclusive"));});
