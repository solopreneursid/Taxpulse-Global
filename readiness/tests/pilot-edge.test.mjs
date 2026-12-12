import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildPilot} from '../scripts/build-pilot.mjs';
import {headers,loadStatic,BUILD_VERSION} from '../scripts/static.mjs';

test('generated edge returns exact assets and security policy, including both module workers',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'taxpulse-pilot-'));
 try{
  const files=loadStatic(),spec=buildPilot(dir,{project_id:'fixture'});
  assert.equal(spec.assets,files.size);
  assert.equal(JSON.parse(await readFile(join(dir,'.openai/hosting.json'),'utf8')).project_id,'fixture');
  const code=await readFile(join(dir,'server/index.js'),'utf8');
  const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  const origin='https://pilot.test',req=(path,opts)=>new Request(origin+path,opts);
  for(const [path,asset] of files){
   const r=await worker.fetch(req(path==='/index.html'?'/':path));
   assert.equal(r.status,200,path);
   assert.equal(r.headers.get('content-type'),asset.type,path);
   for(const [k,v] of Object.entries(headers))assert.equal(r.headers.get(k),v,path+' '+k);
   assert.equal(r.headers.get('cache-control'),'private, no-store');
   assert.equal(r.headers.get('x-taxpulse-build'),BUILD_VERSION);
   assert.deepEqual(Buffer.from(await r.arrayBuffer()),asset.data,path);
  }
  const head=await worker.fetch(req('/gst-worker.mjs',{method:'HEAD'}));
  assert.equal(head.status,200);assert.equal(await head.text(),'');
  const bad=await worker.fetch(req('/country-worker.mjs',{method:'POST',body:'Fictional request marker'}));
  assert.equal(bad.status,405);assert.equal(bad.headers.get('allow'),'GET, HEAD');
  assert.doesNotMatch(await bad.text(),/Fictional request marker/);
  for(const path of ['/api/upload','/build-manifest.json','/server/index.js','/.openai/hosting.json','/constructor'])assert.equal((await worker.fetch(req(path))).status,404,path);
  assert.deepEqual(await (await worker.fetch(req('/healthz'))).json(),{ok:true,release:BUILD_VERSION,mode:'private-pilot'});
 }finally{await rm(dir,{recursive:true,force:true});}
});
