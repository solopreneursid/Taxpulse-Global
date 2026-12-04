import test from "node:test";
import assert from "node:assert/strict";
import {getCountries,getScope,calculate} from "../public/rebuild/model.mjs";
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
