// QA only, never copied into a delivered app. Loads the real GST tab and
// exercises its File inputs, production Worker, results table and export.
import {ledgerFixture,capacityFixture,recipient,period} from './gst-fixtures.mjs';
const root=document.createElement('section');
root.setAttribute('aria-label','Week 2 local checks');
const title=document.createElement('h2');title.textContent='Week 2 browser acceptance';
const go=document.createElement('button');go.type='button';go.textContent='Run Week 2 browser checks';
const report=document.createElement('pre');report.setAttribute('role','status');
root.append(title,go,report);document.body.prepend(root);
const write=text=>{report.textContent+=(report.textContent?'\n':'')+text;};
const q=s=>document.querySelector(s);
const check=(condition,message)=>{if(!condition)throw Error(message);};
function waitFor(predicate){
 return new Promise((resolve,reject)=>{
   const test=()=>{if(predicate()){observer.disconnect();clearTimeout(timer);resolve();}};
   const observer=new MutationObserver(test);
   const timer=setTimeout(()=>{observer.disconnect();reject(Error('Page did not reach expected state: '+(q('[data-status]')?.textContent||q('[data-error]')?.textContent||'no status')));},45_000);
   observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true});
   test();
 });
}
function change(node){node.dispatchEvent(new Event('change',{bubbles:true}));}
function setFile(side,file){
 const node=q('[data-'+side+']'),data=new DataTransfer();
 data.items.add(file);node.files=data.files;change(node);
}
function select(name,value){const field=q('[data-'+name+']');field.value=value;change(field);}
function review(){
 const start=performance.now();
 q('[data-run]').click();
 return waitFor(()=>q('[data-status]').textContent==='Review finished.'||!q('[data-error]').hidden)
   .then(()=>{check(q('[data-error]').hidden,q('[data-error]').textContent);return Math.round(performance.now()-start);});
}
async function setup(a,b){
 setFile('a',a);setFile('b',b);q('[data-recipient]').value=recipient;q('[data-period]').value=period;
 await waitFor(()=>!q('[data-run]').disabled||!q('[data-error]').hidden);
 check(q('[data-error]').hidden,q('[data-error]').textContent);
}
async function storageSnapshot(){
 const entries=store=>Object.keys(store).sort().map(k=>[k,store.getItem(k)]);
 return JSON.stringify({local:entries(localStorage),session:entries(sessionStorage),cookies:document.cookie,
   db:(await indexedDB.databases()).map(d=>d.name).sort(),cache:(await caches.keys()).sort(),
   serviceWorkers:(await navigator.serviceWorker.getRegistrations()).map(r=>r.scope).sort()});
}
go.addEventListener('click',async()=>{
 go.disabled=true;report.textContent='';history.replaceState(null,'','#gst');
 // app.mjs registers hashchange listeners before this button is used.
 window.dispatchEvent(new HashChangeEvent('hashchange'));
 const methods=['log','debug','info','warn','error'],old={},seenLogs=[];
 for(const method of methods){
   old[method]=console[method];
   console[method]=(...args)=>{seenLogs.push(args.map(String).join(' '));old[method].apply(console,args);};
 }
 const seenErrors=[],errors=()=>seenErrors.push('Browser error'),denials=()=>seenErrors.push('CSP violation');
 window.addEventListener('error',errors);window.addEventListener('unhandledrejection',errors);
 window.addEventListener('securitypolicyviolation',denials);
 try{
   await waitFor(()=>!!q('[data-gst-ready], [data-setup]')&&!!q('[data-recipient]'));
   const before=await storageSnapshot(),start=performance.now();
   const sample=ledgerFixture();
   await setup(sample.a,sample.b);await review();
   const totals=q('[data-totals]').textContent;
   check(totals.includes('277.370003')&&totals.includes('249.050003'),'Control totals do not agree');
   check(!q('[data-partial]').hidden&&q('[data-rows]').textContent.includes('Related row could not be read'),'Unreadable related row was not visible');
   check(q('[data-rows]').textContent.includes('4.50')&&q('[data-rows]').textContent.includes('9.00'),'Before/after check failed');
   q('[data-export]').click();await waitFor(()=>q('[data-status]').textContent==='Review CSV prepared.');
   q('[data-clear]').click();
   check(!q('[data-a]').files.length&&!q('[data-b]').files.length&&q('[data-results]').hidden&&!q('[data-sources]').textContent,'Clear did not remove inputs and results');
   select('mode','revision');await setup(sample.a,sample.c);await review();
   check(q('[data-rows]').textContent.includes('SEP-7')&&q('[data-rows]').textContent.includes('SEP-8'),'Revision control did not show original references');
   q('[data-clear]').click();select('mode','books');
   write('PASS hand-calculated controls, revision, CSV export and clear');
   const {a,b}=capacityFixture();
   await setup(a,b);const ms=await review();
   const text=q('[data-counts]').textContent.replace(/[^\d]/g,'');
   check(text.startsWith('5000000049500'),'Capacity result counts differ');
   check(q('[data-totals]').textContent.includes('5900000.00')&&q('[data-totals]').textContent.includes('5899500.00'),'Capacity control totals differ');
   q('[data-next]').click();await waitFor(()=>q('[data-page]').textContent.startsWith('Showing 31'));
   const startExport=performance.now();
   q('[data-export]').click();await waitFor(()=>q('[data-status]').textContent==='Review CSV prepared.');
   write('PASS 50,000 records per input; '+a.size+' / '+b.size+' bytes; worker review '+ms+' ms; CSV ready '+Math.round(performance.now()-startExport)+' ms');
   q('[data-clear]').click();
   const rejectFile=new File([new Uint8Array(24*1024*1024+1)],'QA-over-cap.json');
   setFile('a',rejectFile);
   check(q('[data-run]').disabled&&q('[data-error]').textContent.includes('24 MiB'),'Oversize file was not blocked');
   q('[data-clear]').click();
   write('PASS cap exceeded by one byte blocked');
   const resources=performance.getEntriesByType('resource').filter(x=>x.startTime>=start);
   check(resources.every(({name})=>{
     const url=new URL(name);return url.origin===location.origin&&!url.search&&/\.(?:mjs|css|svg)$/.test(url.pathname);
   }),'Unexpected browser resource destination or URL');
   check(before===await storageSnapshot(),'Browser persisted data during GST Review');
   check(!seenLogs.length&&!seenErrors.length,'GST Review emitted browser logs or errors');
   write('PASS no non-asset resource requests, page logs, or browser storage changes');
   write(navigator.userAgent+'; desktop viewport '+innerWidth+' × '+innerHeight);
   write('COMPLETE');
 }catch(e){write('FAILED: '+e.message);}
 finally{
   for(const method of methods)console[method]=old[method];
   window.removeEventListener('error',errors);window.removeEventListener('unhandledrejection',errors);
   window.removeEventListener('securitypolicyviolation',denials);go.disabled=false;
 }
});
