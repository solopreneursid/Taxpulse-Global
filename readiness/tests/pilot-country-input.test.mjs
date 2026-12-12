import test from 'node:test';
import assert from 'node:assert/strict';
import {countryCards,countryStage} from '../app/country-packs.mjs';
import {reviewCountryFiles} from '../app/country-input.mjs';
import {countryExample} from '../app/country-sample.mjs';
import {exportCountry} from '../app/country-review.mjs';
import {makeUKVATFixture} from '../qa/uk-vat-xlsx-fixture.mjs';

test('country stages distinguish private candidates from actual pilots and verification',()=>{
 assert.equal(countryStage(), 'Workspace only');
 assert.deepEqual(countryCards.filter(x=>x.pilotCandidate).map(x=>x.id).sort(),['in','uk']);
 assert.ok(countryCards.every(x=>countryStage(x)==='Private preview'));
});
test('UK workbook stays on second input and normalized data retains workbook source positions',async()=>{
 const s=countryExample('uk'),workbook=await makeUKVATFixture();
 const result=await reviewCountryFiles(s.a,workbook,{...s.options,files:{b:{separator:'tab',encoding:'windows-1252',amountFormat:'comma'}}});
 assert.equal(result.summary.files[1].name,workbook.name);
 assert.ok(result.summary.files[1].workbook);
 assert.equal(result.summary.files[1].count,9);
 assert.ok(Object.values(result.entries).filter(e=>e.b.length).every(e=>e.b.every(x=>x.origin?.includes('!'))));
 const exported=await exportCountry(result).text();
 assert.match(exported,/Workbook source cell/);
 assert.match(exported,/!\$?[A-Z]+\$?\d+/);
 await assert.rejects(reviewCountryFiles(workbook,s.b,s.options),/second file/);
 await assert.rejects(reviewCountryFiles(s.a,workbook,{...s.options,pack:'uae'}),/UK VAT/);
 await assert.rejects(reviewCountryFiles(s.a,new File(['not an Excel workbook'],'broken.xlsx'),s.options));
});
