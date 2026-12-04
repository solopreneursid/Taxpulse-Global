import test from "node:test";
import assert from "node:assert/strict";
import {getCountries,getOptions,getScope,calculate} from "../public/rebuild/model.mjs";
test("eight country catalog and sixteen scoped fictional estimates",()=>{
 const countries=getCountries();assert.equal(countries.length,8);
 for(const {id} of countries)for(const mode of ["income","salary"]){
  const s=getScope(mode,id);const r=calculate({country:id,mode,values:s.example,confirmed:true});
  assert.equal(r.currency,s.currency);assert.equal(r.productionAuthorized,false);assert.equal(r.taxRulesVerified,false);assert.ok(Number.isFinite(r.tax)&&r.tax>=0);assert.ok(Number.isFinite(r.remainder)&&r.remainder>=0);
 }
});
test("invalid inputs and unsupported scopes fail closed",()=>{
 assert.throws(()=>getScope("unknown","IN"));
 assert.throws(()=>getScope("income","XX"));
 for(const values of [[],[""],["-1"],["1e9"],["NaN"]])assert.throws(()=>calculate({country:"IN",mode:"income",values,confirmed:true}));
 assert.throws(()=>calculate({country:"IN",mode:"income",values:["100000"],confirmed:false}));
});

test("every available regional, corporate and transaction scope can calculate a fictional example",()=>{
 for(const {id} of getCountries())for(const mode of ["regional","corporate","indirect"])for(const opt of getOptions(mode,id)){
  const s=getScope(mode,opt.id),r=calculate({country:opt.id,mode,values:s.example,confirmed:true,date:"2026-06-01",priceMode:"exclusive"});
  assert.equal(r.productionAuthorized,false);assert.equal(r.currency,s.currency);assert.ok(Number.isFinite(r.tax)&&r.tax>=0);
 }
 assert.deepEqual(getOptions("corporate","IN"),[]);
 assert.throws(()=>calculate({country:"GB",mode:"indirect",values:["100"],confirmed:true,date:"2027-01-01",priceMode:"exclusive"}));
});
