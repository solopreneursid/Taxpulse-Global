import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {buildReadiness} from '../scripts/build.mjs';
import {createReadinessPreview} from '../scripts/preview.mjs';

test('repository build is an isolated static preview with exact asset digests',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'taxpulse-build-'));
 try{
   const m=buildReadiness(dir);
   assert.equal(m.scope,'readiness-preview-only');
   assert.ok(m.files['index.html']&&m.files['payouts.mjs']&&m.files['replay.mjs']&&m.files['rollover.mjs']&&m.files['gst-review.mjs']&&m.files['gst-worker.mjs']);
   assert.ok(!Object.keys(m.files).some(n=>n.includes('wc')||n.endsWith('.json')));
   for(const [name,v] of Object.entries(m.files)){
     const bytes=await readFile(join(dir,name));
     assert.equal(bytes.length,v.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),v.sha256);
   }
   assert.match(await readFile(join(dir,'_headers'),'utf8'),/X-Robots-Tag: noindex/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('preview serves the new app and its modules without exposing legacy data or write methods',async()=>{
 const server=createReadinessPreview();
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
   const base='http://127.0.0.1:'+server.address().port;
   const home=await fetch(base+'/');
   assert.equal(home.status,200);
   assert.match(home.headers.get('content-security-policy'),/connect-src 'none'/);
   const html=await home.text();
   assert.match(html,/<title>TaxPulse Global \| Tax readiness workspace<\/title>/);
   assert.match(html,/data-nav="rollover"/);
   assert.match(html,/data-nav="countries"/);
   assert.match(html,/id="workspace-country"/);
   const worker=await fetch(base+'/gst-worker.mjs');
   assert.match(worker.headers.get('content-security-policy'),/connect-src 'none'/);
   assert.match(worker.headers.get('content-type'),/text\/javascript/);
   assert.equal(worker.status,200);await worker.arrayBuffer();
   for(const [,path] of html.matchAll(/(?:href|src)="\.\/([a-z.-]+)"/g)){
     const f=await fetch(base+'/'+path);assert.equal(f.status,200,path);await f.arrayBuffer();
   }
   const mod=await fetch(base+'/app.mjs',{method:'HEAD'});assert.match(mod.headers.get('content-type'),/text\/javascript/);
   assert.equal((await fetch(base+'/rebuild/')).status,404);
   assert.equal((await fetch(base+'/api/report')).status,404);
   assert.equal((await fetch(base+'/%2e%2e%2fpackage.json')).status,404);
   assert.equal((await fetch(base+'/',{method:'POST'})).status,405);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
