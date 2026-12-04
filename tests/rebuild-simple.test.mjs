import test from "node:test";
import assert from "node:assert/strict";
import {getCountries,getOptions,getScope,calculate} from "../public/rebuild/model.mjs";
test("fourteen countries, all exposed scopes execute their fictional examples",()=>{
 const countries=getCountries();assert.equal(countries.length,14);
 let count=0;
 for(const {id} of countries)for(const mode of ["income","salary","regional","corporate","indirect","gain","dividend","history"])for(const option of getOptions(mode,id)){
  const s=getScope(mode,option.id);const r=calculate({country:option.id,mode,values:s.example,confirmed:true,date:"2026-06-01",priceMode:"exclusive"});
  assert.equal(r.currency,s.currency);assert.equal(r.productionAuthorized,false);assert.equal(r.taxRulesVerified,false);
  assert.ok(Number.isFinite(r.advanced?r.amount:r.tax));count++;
 }
 assert.ok(count>=75);
});
test("invalid inputs and unsupported scopes fail closed",()=>{
 assert.throws(()=>getScope("unknown","IN"));assert.throws(()=>getScope("income","XX"));
 for(const values of [[],[""],["-1"],["1e9"],["NaN"]])assert.throws(()=>calculate({country:"IN",mode:"income",values,confirmed:true}));
 assert.throws(()=>calculate({country:"IN",mode:"income",values:["100000"],confirmed:false}));
 assert.deepEqual(getOptions("history","IN"),[]);
 assert.throws(()=>calculate({country:"GB",mode:"indirect",values:["100"],confirmed:true,date:"2027-01-01",priceMode:"exclusive"}));
});
