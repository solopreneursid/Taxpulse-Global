// QA only. Build on a separate loopback preview; never ship this harness.
import {makeUKVATFixture} from './uk-vat-xlsx-fixture.mjs';
import {countryExample} from './country-sample.mjs';
const root=document.createElement('section'),button=document.createElement('button'),report=document.createElement('pre');
root.setAttribute('aria-label','Pilot synthetic browser QA');
button.type='button';button.textContent='Run synthetic UK workbook check';
report.setAttribute('role','status');root.append(button,report);document.body.prepend(root);
const q=n=>document.querySelector('[data-country-'+n+']');
const input=side=>document.querySelector('[data-country-file="'+side+'"]');
const put=(side,file)=>{const d=new DataTransfer();d.items.add(file);input(side).files=d.files;input(side).dispatchEvent(new Event('change',{bubbles:true}));};
const storage=store=>Object.fromEntries(Object.entries(store));
function waitUntil(test){
 return new Promise((resolve,reject)=>{
  const check=()=>{if(test()){observer.disconnect();clearTimeout(timer);resolve();}};
  const observer=new MutationObserver(check),timer=setTimeout(()=>{observer.disconnect();reject(Error('Review did not finish'));},12000);
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true});
  check();
 });
}
button.addEventListener('click',async()=>{
 button.disabled=true;report.textContent='Preparing invented workpapers…';
 try{
   if(!q('run'))throw Error('Open the UK VAT review first.');
   const before=JSON.stringify([storage(localStorage),storage(sessionStorage),document.cookie]),
     started=performance.now(), {a}=countryExample('uk'),b=await makeUKVATFixture();
   put('a',a);put('b',b);
   q('entity').value='Fictional pilot practice';q('period').value='2026-Q3';q('confirm').click();
   if(q('run').disabled)throw Error('Review did not accept the selected inputs');
   q('run').click();
   await waitUntil(()=>q('note').textContent==='Review finished.'||!q('error').hidden);
   if(!q('error').hidden)throw Error(q('error').textContent);
   if(!q('accounting').textContent.includes('9 read / 9 accepted / 0 rejected')||!q('accounting').textContent.includes('worksheet'))throw Error('Workbook accounting is missing');
   q('mode').value='all';q('mode').dispatchEvent(new Event('change',{bubbles:true}));
   await waitUntil(()=>q('page').textContent.includes('of 9'));
   if(!q('lines').textContent.includes('!'))throw Error('Workbook cell lineage is missing');
   if(before!==JSON.stringify([storage(localStorage),storage(sessionStorage),document.cookie]))throw Error('The review wrote browser storage.');
   const unexpected=performance.getEntriesByType('resource').filter(x=>x.startTime>started).some(x=>{const u=new URL(x.name);return u.origin!==location.origin||u.search;});
   if(unexpected)throw Error('The page connected to an unexpected resource.');
   report.textContent='PASS: nine worksheet boxes, original cell lineage, local files and unchanged browser storage.';
 }catch(e){report.textContent='FAILED: '+e.message;}
 finally{button.disabled=false;}
});
