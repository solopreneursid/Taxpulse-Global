import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, readdirSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildPublicWorkspace} from '../scripts/build-public.mjs';
import {installReleaseGuard} from '../app/workspace-release.mjs';
import {COUNTRY_CATALOG, byRoute} from '../app/country-packs.mjs';

test('the public edition serves the real workspace, every exact local asset and no upload route',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'taxpulse-public-workspace-'));
 try {
  const {build,assetCount}=buildPublicWorkspace(dir);
  const {default:worker}=await import(new URL('file://'+join(dir,'worker.mjs')));
  const request=(path,init)=>worker.fetch(new Request('https://example.invalid'+path,init));
  for(const path of readdirSync(join(dir,'client'))){
    const resp=request('/'+path);
    assert.equal(resp.status,200,path);
    assert.deepEqual(Buffer.from(await resp.arrayBuffer()),readFileSync(join(dir,'client',path)),path);
    assert.equal(resp.headers.get('x-content-type-options'),'nosniff');
    assert.match(resp.headers.get('content-security-policy'),/connect-src 'none';.*frame-ancestors 'none'/);
    assert.equal(resp.headers.get('x-taxpulse-build'),build);
  }
  assert.equal(assetCount,readdirSync(join(dir,'client')).length);
  assert.match(await request('/').text(),/Close Rollover[\s\S]*Bulk CSV[\s\S]*Public beta · Full workspace/);
  assert.match(await request('/workspace-release.mjs').text(),/isPublicWorkspace = true/);
  assert.equal(await request('/',{method:'HEAD'}).text(),'');
  assert.deepEqual(await request('/healthz').json(),{ok:true,release:build,mode:'public-workspace-beta'});
  assert.equal(request('/api/upload').status,404);
  assert.equal(request('/api/feedback').status,404);
  assert.equal(request('/app.mjs',{method:'POST'}).status,405);
  assert.equal(request('/server/worker.mjs').status,404);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('US states have separate routes without polluting the six-country workplace filters',()=>{
 assert.deepEqual(Object.keys(COUNTRY_CATALOG).sort(),['au','fr','in','uae','uk','us']);
 assert.deepEqual(['us','us-tx','us-ny','us-fl'].map(code=>byRoute['country-'+code].deliveryState),['CA','TX','NY','FL']);
});
test('public file input is intercepted before acknowledgement and retained afterward',()=>{
 const listeners={};let focused=0,blocked=0;
 const consent={checked:false,focus(){++focused},addEventListener(){}};
 const status={textContent:''},panel={hidden:true};
 const page={getElementById:id=>({'allow-redacted-file':consent,'release-file-status':status,'release-guidance':panel})[id],addEventListener:(type,f,capture)=>{assert.equal(capture,true);listeners[type]=f;}};
 const input={value:'mock file',matches:s=>s==='input[type="file"]'};
 const event={type:'change',target:input,preventDefault(){++blocked},stopImmediatePropagation(){}};
 installReleaseGuard(page,true);assert.equal(panel.hidden,false);
 listeners.change(event);assert.equal(focused,1);assert.equal(blocked,1);assert.equal(input.value,'');
 consent.checked=true;input.value='mock file';listeners.change(event);assert.equal(focused,1);assert.equal(input.value,'mock file');
});
