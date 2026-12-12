import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CASES, runCase, feedbackLink} from '../beta/cases.mjs';
import {COUNTRY_CATALOG} from '../app/country-packs.mjs';
import {buildBeta} from '../scripts/build-beta.mjs';

const expectations={
  replay:[6,['D405','F603','A100','B201','C309'],'INR -500'],
  payouts:[4,['PAY-101 · INR','PAY-103 · EUR','PAY-103 · USD'],'INR -5'],
  au:[3,['1A'],'AUD 844.00'],
  fr:[5,['F-102','F-104','F-103','F-900'],'Status needs follow-up'],
  in:[6,['A-9','0080','NEW','DUP'],'Ambiguous duplicate'],
  'in-revision':[6,['A-9','0080','NEW','DUP'],'Ambiguous duplicate'],
  uae:[3,['BOX13','BOX14'],'AED 391.15'],
  uk:[9,['BOX4','BOX5'],'GBP 120.06'],
  us:[4,['OR-2-L1'],'USD 4.01']
};
test('The beta has a runnable case for every existing country plus labeled cross-country examples',()=>{
  for(const id of Object.keys(COUNTRY_CATALOG))assert.ok(Object.hasOwn(CASES,id),id);
  assert.deepEqual(Object.keys(CASES).sort(),Object.keys(expectations).sort());
  assert.match(CASES.us.name,/California/);
});
for(const [id,[total,flagged,proof]] of Object.entries(expectations)){
 test('Beta fixture '+id+' shows the expected findings and generates a real report',async()=>{
  const report=await runCase(id);
  assert.equal(report.rows.length,total);
  assert.deepEqual(report.rows.filter(r=>r.check).map(r=>r.ref),flagged);
  assert.ok(JSON.stringify(report.rows).includes(proof),proof);
  assert.ok((await report.export().text()).includes(flagged[0].split(' · ')[0]));
 });
}
test('Feedback drafts contain chosen case and predefined answers only',()=>{
  const u=new URL(feedbackLink('uk',{role:'practice',outcome:'maybe',priority:'handoff',client:'never disclose me'}));
  assert.equal(u.pathname,'connect@yorphives.com');
  assert.match(u.searchParams.get('body'),/United Kingdom \/ VAT return review/);
  assert.match(u.searchParams.get('body'),/Improve the reviewer report/);
  assert.doesNotMatch(u.searchParams.get('body'),/never disclose me|120\.06/);
  assert.equal(feedbackLink('uk',{role:'practice',outcome:'maybe',priority:'invalid'}),null);
  assert.equal(feedbackLink('__proto__',{role:'practice',outcome:'maybe',priority:'handoff'}),null);
});
test('Beta artifact serves only allowed assets and does not accept data or expose the private app',async()=>{
  const folder=mkdtempSync(join(tmpdir(),'taxpulse-beta-'));
  try{
   const manifest={project_id:'beta-test'};
   const {release,files}=buildBeta(join(folder,'dist'),{manifest});
   const worker=readFileSync(join(folder,'dist/server/index.js'),'utf8');
   const {default:{fetch}}=await import('data:text/javascript;base64,'+Buffer.from(worker).toString('base64'));
   const visit=(path,init)=>fetch(new Request('https://example.invalid'+path,init));
   const health=await visit('/healthz');
   assert.deepEqual(await health.json(),{ok:true,release,mode:'example-only'});
   const opening=await visit('/');
   assert.match(opening.headers.get('content-security-policy'),/connect-src 'none'/);
   assert.match(opening.headers.get('content-security-policy'),/form-action 'none'/);
   assert.match(opening.headers.get('content-security-policy'),/frame-ancestors 'none'/);
   assert.equal(opening.headers.get('x-content-type-options'),'nosniff');
   assert.doesNotMatch(await opening.text(),/<form\b|<input[^>]*type=['"]file|https?:\/\//i);
   for(const path of files)assert.equal((await visit(path)).status,200,path);
   for(const path of ['/api/upload','/api/feedback','/app.mjs','/gst-ui.mjs','/country-ui.mjs','/uk-vat-xlsx.mjs'])
    assert.equal((await visit(path)).status,404,path);
   for(const method of ['POST','PUT','PATCH','DELETE','OPTIONS'])
    assert.equal((await visit('/',{method})).status,405,method);
   assert.equal(await (await visit('/',{method:'HEAD'})).text(),'');
  }finally{rmSync(folder,{force:true,recursive:true});}
});
