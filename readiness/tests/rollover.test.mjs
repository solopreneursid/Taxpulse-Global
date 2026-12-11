import test from 'node:test';
import assert from 'node:assert/strict';
import {demo} from '../app/model.mjs';
import {createRollover} from '../app/rollover.mjs';
const sample=()=>demo('2026-12-11');
const newId=()=>{let i=0;return ()=> 'new-roll-'+(++i);};
const input={entityId:'saffron',sourcePeriod:'Sample month',targetPeriod:'January 2027',copyOwners:true,rows:[{id:'sample-a',due:'2027-01-25'}]};
test('rollover copies structure only and leaves the old obligation untouched',()=>{
  const old=sample(), before=structuredClone(old);
  const out=createRollover(old,input,newId());
  const fresh=out.obligations.at(-1), origin=old.obligations.find(o=>o.id==='sample-a');
  assert.deepEqual(old,before);
  assert.equal(fresh.title,origin.title);
  assert.equal(fresh.owner,origin.owner);
  assert.equal(fresh.status,'open');
  assert.equal(fresh.period,'January 2027');
  assert.equal(fresh.due,'2027-01-25');
  assert.equal(fresh.notes,''); assert.equal(fresh.source,'');
  assert.equal(fresh.evidence.length,3);
  for(const [i,e] of fresh.evidence.entries()){
    assert.equal(e.label,origin.evidence[i].label);
    assert.equal(e.required,origin.evidence[i].required);
    assert.notEqual(e.id,origin.evidence[i].id);
    assert.equal(e.reference,'');assert.equal(e.checked,false);
  }
});
test('rollover refuses invalid dates, unchanged periods and mismatched organizations atomically',()=>{
  const old=sample(),before=structuredClone(old);
  assert.throws(()=>createRollover(old,{...input,targetPeriod:' sample MONTH '},newId()),/different period/);
  assert.throws(()=>createRollover(old,{...input,rows:[{id:'sample-a',due:'2027-02-30'}]},newId()),/valid new due date/);
  assert.throws(()=>createRollover(old,{...input,rows:[{id:'sample-c',due:'2027-02-15'}]},newId()),/outside/);
  assert.throws(()=>createRollover(old,{...input,rows:[...input.rows,...input.rows]},newId()),/duplicated/);
  assert.deepEqual(old,before);
});
test('rollover refuses a repeated target and can leave owner labels blank',()=>{
  const old=sample();
  const carried=createRollover(old,{...input,copyOwners:false},newId());
  assert.equal(carried.obligations.at(-1).owner,'');
  assert.throws(()=>createRollover(carried,input,()=> 'other-id'),/already exists/);
});
