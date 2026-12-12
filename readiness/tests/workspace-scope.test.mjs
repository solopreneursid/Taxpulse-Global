import test from 'node:test';
import assert from 'node:assert/strict';
import {countryCards,countryOf,byRoute} from '../app/country-packs.mjs';
import {scopedWorkspace,cleanScope,scopeOptions,scopeLabel,checklistFor} from '../app/workspace-scope.mjs';
import {demo,summary,selectObligations,handoffRows,csv,parseBackup,validate} from '../app/model.mjs';
const d='2026-12-12';

test('one catalog powers selectors, route links and every sample market',()=>{
 assert.deepEqual(scopeOptions().slice(1,-1),countryCards.map(p=>[p.id,p.country]));
 assert.equal(scopeOptions()[0][1],'All countries');
 const fixture=demo(d);
 assert.equal(new Set(countryCards.map(p=>p.route)).size,countryCards.length);
 for(const p of countryCards){
   assert.equal(byRoute[p.route].id,p.id);
   assert.equal(countryOf({jurisdiction:p.country}).id,p.id);
   for(const alias of p.aliases)assert.equal(countryOf({jurisdiction:alias}).id,p.id,alias);
   assert.ok(scopedWorkspace(fixture,p.id).entities.length);
 }
 assert.equal(countryOf({jurisdiction:'CA'}),null); // never misclassify Canada as California
 assert.equal(cleanScope('__proto__'),'all');
 assert.equal(cleanScope('retired-pack'),'all');
});
test('scoping recomputes summaries and honors both the country and organization filters in handoff',()=>{
 const full=demo(d),u=scopedWorkspace(full,'uae'),rows=selectObligations(u);
 assert.deepEqual(rows.map(r=>r.id),['sample-i']);
 assert.deepEqual(summary(u,d),{overdue:0,due:1,ready:0,missing:2,active:1});
 const handoff=csv(handoffRows(u,rows,d));
 assert.match(handoff,/United Arab Emirates/);
 for(const foreign of ['Saffron Studio','Northline Design','Marais Workshop','Bluepine Services'])assert.doesNotMatch(handoff,new RegExp(foreign));
 assert.equal(selectObligations(u,{entity:'saffron'}).length,0);
 assert.equal(full.obligations.length,9);
 assert.equal(scopedWorkspace(full,'all'),full);
});
test('external, custom and legacy labels are preserved without applying a wrong pack',()=>{
 const w=demo(d),s=w.entities[0],legacy={...s,jurisdiction:'Singapore'},explicit={...s,jurisdiction:'France',countryCode:'fr'};
 const org={...s,jurisdiction:'Dubai business unit',countryCode:'uae'};
 const replacement=entity=>validate({...w,entities:w.entities.map(x=>x.id===entity.id?entity:x)});
 assert.equal(countryOf(legacy),null);
 assert.equal(scopeLabel('other'),'Other jurisdictions');
 assert.equal(scopedWorkspace(replacement(legacy),'other').entities[0].jurisdiction,'Singapore');
 assert.equal(scopedWorkspace(replacement(explicit),'fr').entities.length,2);
 const restored=parseBackup(JSON.stringify(replacement(org)));
 assert.equal(countryOf(restored.entities[0]).country,'United Arab Emirates');
 assert.equal(restored.entities[0].jurisdiction,'Dubai business unit');
 assert.throws(()=>replacement({...org,countryCode:'Invalid'}),/country code/);
 assert.equal(countryOf({...org,countryCode:'de',jurisdiction:'India'}),null);
});
test('templates are optional review prompts and California is never assumed from a US label',()=>{
 for(const country of ['Canada','Singapore','United States']){
   assert.deepEqual(checklistFor({jurisdiction:country}),[]);
 }
 assert.equal(checklistFor({countryCode:'us',jurisdiction:'California'})[0],'California sales and refund register');
 assert.ok(checklistFor({jurisdiction:'UAE'}).includes('Draft VAT201 figures'));
 for(const p of countryCards)for(const label of p.checklist)assert.equal(typeof label,'string');
});
