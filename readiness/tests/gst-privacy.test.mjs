import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {contentSecurityPolicy,headers} from '../scripts/static.mjs';

const src=name=>readFile(new URL('../app/'+name,import.meta.url),'utf8');
const expected=['bulk-csv.mjs','gst-example.mjs','gst-preset.mjs','gst-review.mjs','gst-ui.mjs','gst-worker.mjs','workspace-release.mjs'];
test('GST module graph uses only local known code, with no upload, telemetry or storage APIs',async()=>{
 // Regression tripwire for the deliberately small, dependency-free graph. This
 // source check is not a general-purpose JavaScript vulnerability scanner.
 const queue=['gst-ui.mjs','gst-worker.mjs'],seen=new Set();
 while(queue.length){
   const name=queue.pop();
   if(seen.has(name))continue;
   seen.add(name);
   const source=await src(name);
   assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|caches|cookieStore|serviceWorker|BroadcastChannel|RTCPeerConnection|importScripts)\b|\bconsole\s*(?:\.|\[)|\bimport\s*\(/,name);
   for(const [,target] of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)){
     assert.match(target,/^\.\/[a-z-]+\.mjs$/);
     queue.push(target.slice(2));
   }
 }
 assert.deepEqual([...seen].sort(),expected);
});
test('document policy stays in sync with response headers and blocks form/network sinks',async()=>{
 const index=await src('index.html');
 assert.ok(index.indexOf('Content-Security-Policy')<index.indexOf('<script'));
 assert.equal(index.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1],contentSecurityPolicy);
 for(const d of ["default-src 'none'","connect-src 'none'","script-src 'self'","worker-src 'self'","base-uri 'none'","form-action 'none'","object-src 'none'"])assert.ok(contentSecurityPolicy.split('; ').includes(d),d);
 assert.match(index,/name="referrer" content="no-referrer"/);
 assert.equal(headers['X-Content-Type-Options'],'nosniff');
 assert.match(headers['Permissions-Policy'],/camera=\(\)/);
});
