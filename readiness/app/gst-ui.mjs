import {isPublicWorkspace} from './workspace-release.mjs';
import {D365,D365_LABEL,D365_FIELDS} from './gst-preset.mjs';
import {GST_BYTES,COLUMN_TITLES,MONEY,REQUIRED,OPTIONAL,STATUSES} from './gst-review.mjs';
import {gstExample} from './gst-example.mjs';

const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>new Intl.NumberFormat().format(x);
const options=(rows,val='')=>rows.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===val?' selected':'')+'>'+esc(l)+'</option>').join('');
const tidy=v=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases={supplier:['supplier gstin','vendor gstin','seller gstin','supplier gst number','ctin'],type:['document type','doc type','invoice type','voucher type'],number:['document number','invoice number','invoice no','document no','voucher number'],date:['document date','invoice date','doc date'],gross:['document value','invoice value','invoice total','gross amount','gross value','total amount'],taxable:['taxable value','taxable amount','txval'],igst:['igst','igst amount','integrated tax'],cgst:['cgst','cgst amount','central tax'],sgst:['sgst','utgst','sgst amount','sgst utgst','state tax'],cess:['cess','cess amount'],recipient:['recipient gstin','buyer gstin'],period:['reporting period','return period','rtnprd']};
function suggested(headers,k){
 const hits=headers.filter(h=>aliases[k].some(x=>tidy(x)===tidy(h)));
 return hits.length===1?hits[0]:'';
}
const states=[['exceptions','Exceptions'],['all','All compared records'],...Object.entries(STATUSES),['issues','Import and coverage issues']];
let cleanup=()=>{};
export function closeGST(){cleanup();cleanup=()=>{};}
export function renderGST(root){
 closeGST();
 root.innerHTML='<div class="gst bulk"><header class="page-head"><div><p class="eyebrow">INDIA · '+(isPublicWorkspace?'PUBLIC BETA':'PRIVATE PREVIEW')+' · PILOT CANDIDATE</p><h1>GST Review</h1><p class="subtitle">Compare GSTR-2B with your purchase register, or see what changed in a revised statement.</p></div></header>'+
  '<p class="notice bulk-privacy"><strong>Files and results stay in this browser tab.</strong> TaxPulse does not upload them. Leaving GST Review or clearing it discards them from the tool. CSVs you download remain on your device and can contain sensitive data. This tool does not determine tax credit eligibility or submit filings.</p>'+
  '<section class="panel"><div class="panel-head"><div><h2>1. Choose what to review</h2><p class="note">Use one recipient GSTIN and reporting period. Up to 24 MiB and 50,000 records per file, whichever limit comes first. Use a current desktop browser. Compare one complete statement at a time.</p></div></div>'+
  '<div class="panel-in"><fieldset class="bulk-fieldset" data-setup><div class="gst-scope"><label>Review type<select data-mode>'+options([['books','GSTR-2B vs purchase register'],['revision','Earlier vs revised GSTR-2B']],'books')+'</select></label>'+
  '<label>Recipient GSTIN<input data-recipient type="text" maxlength="15" autocomplete="off" spellcheck="false" placeholder="15-character GSTIN"></label><label>Reporting period<input data-period type="text" maxlength="7" autocomplete="off" placeholder="YYYY-MM"></label></div>'+
  '<div class="bulk-split"><div class="bulk-file"><label>First GSTR-2B statement (JSON)<input type="file" data-a accept=".json,application/json"></label><p class="note" data-a-name>No file selected.</p></div>'+
  '<div class="bulk-file"><label><span data-b-label>Purchase register (CSV or TSV)</span><input type="file" data-b accept=".csv,.tsv,text/csv,text/tab-separated-values"></label><p class="note" data-b-name>No file selected.</p></div></div>'+
  '<div data-book-options><div class="gst-scope"><label>Purchase register format<select data-preset>'+options([['','Manual column mapping'],[D365,D365_LABEL]])+'</select></label></div><div class="gst-scope"><label>Delimiter<select data-separator>'+options([['comma','Comma'],['tab','Tab'],['semicolon','Semicolon']],'comma')+'</select></label>'+
  '<label>Encoding<select data-encoding>'+options([['utf-8','UTF-8'],['windows-1252','Windows-1252']],'utf-8')+'</select></label>'+
  '<label>Amount format<select data-format>'+options([['india','12,34,567.89'],['dot','1,234,567.89'],['comma','1.234.567,89']],'india')+'</select></label></div>'+
  '<p class="note" data-preset-note hidden>Choose the India Purchase Register table as CSV. If supplied as Excel, save the register sheet as UTF‑8 CSV without changing invoice IDs. This preset compares B2B invoices only; it does not check invoice gross because this layout does not supply it.</p><p class="note" role="status" data-mapping-note>Choose a CSV or TSV to map its columns. Use one row per document. Enter zero explicitly for unused tax columns.</p><div class="gst-map" data-map></div></div>'+
  '<details class="bulk-help"><summary>Supported documents and how matches work</summary><p>Supports B2B invoices, credit and debit notes, plus their amendments in the revision comparison. Amendments stay in manual review when comparing with books. Use invoice or note numbers exactly as exported, including leading zeroes. Source totals are as supplied, not eligible credit. Unsupported or rejected records are flagged. When a rejected row has a readable document reference, any related records are held for review rather than matched. An identical result only covers the fields being compared.</p><p>Dates: DD-MM-YYYY or YYYY-MM-DD. Register type: INV, CRN or DBN. If you do not map a recipient or period column, you certify the register scope yourself.</p></details></fieldset>'+
  '<div class="page-actions gst-actions"><button class="btn primary" type="button" data-run>Compare files</button><button class="btn secondary" type="button" data-example>Try a synthetic example</button><button class="btn secondary" type="button" data-clear>Clear files and results</button></div>'+
  '<p class="note" role="status" data-status></p><p class="notice danger" role="alert" hidden data-error></p></div></section>'+
  '<section class="panel" hidden data-results><div class="panel-head"><div><h2>2. Review the findings</h2><p class="note" data-coverage></p></div></div><div class="panel-in">'+
  '<p class="notice" hidden data-limited>Dynamics 365 provides taxable value and tax components, but no invoice gross. Results cover the supplied fields only.</p><p class="notice danger" hidden data-partial>Partial results. Resolve import or coverage issues before relying on matches or missing records.</p><div class="bulk-counts" data-counts></div>'+
  '<details class="gst-totals"><summary>Source counts, totals and file fingerprints</summary><div class="table-scroll" role="region" tabindex="0" aria-label="Source totals"><table><thead><tr><th scope="col">Accepted source values (INR)</th><th scope="col">First file</th><th scope="col">Second file</th></tr></thead><tbody data-totals></tbody></table></div><div data-sources></div></details>'+
  '<div class="gst-table-control"><label>Show<select data-filter>'+options(states)+'</select></label></div>'+
  '<div class="table-scroll" tabindex="0" role="region" aria-label="GST review results"><table><thead data-result-head></thead><tbody data-rows></tbody></table></div>'+
  '<div class="bulk-pagination"><p class="note" role="status" data-page></p><div class="page-actions"><button class="btn secondary" type="button" data-prev>Previous</button><button class="btn secondary" type="button" data-next>Next</button></div></div>'+
  '<div class="page-actions"><button class="btn primary" type="button" data-export>Download review CSV</button></div><p class="note">The export includes each checked record, all duplicate source positions, and any rejected rows or excluded sections. Keep it on an authorized device.</p></div></section></div>';
 const q=x=>root.querySelector(x);
 const setup=q('[data-setup]'),aIn=q('[data-a]'),bIn=q('[data-b]'),mode=q('[data-mode]'),rIn=q('[data-recipient]'),pIn=q('[data-period]'),preset=q('[data-preset]');
 const book=q('[data-book-options]'),result=q('[data-results]'),error=q('[data-error]'),status=q('[data-status]'),clear=q('[data-clear]');
 const run=q('[data-run]'),sample=q('[data-example]'),filter=q('[data-filter]'),dl=q('[data-export]');
 let a=null,b=null,headers=null,worker=null,busy=false,runId=0,inspection=0,viewId=0,exportId=0,sequence=0,offset=0,closed=false,exporting=false,pendingExample=false;
 const urls=new Set();
 const setError=x=>{error.textContent=x;error.hidden=!x;};
 function control(){
   setup.disabled=busy;
   const mapped=preset.value===D365||REQUIRED.every(k=>q('[data-column="'+k+'"]')?.value);
   run.disabled=busy||!a||!b||(mode.value==='books'&&(!headers||!mapped));
   sample.disabled=busy;dl.disabled=exporting;clear.textContent=busy?'Cancel and clear':'Clear files and results';
 }
 function invalidate(){
   pendingExample=false;runId=0;viewId=0;exportId=0;exporting=false;result.hidden=true;
   worker?.postMessage({type:'drop'});
   for(const href of urls)URL.revokeObjectURL(href);
   urls.clear();
   for(const name of ['rows','sources','totals','coverage','counts','page'])q('[data-'+name+']').replaceChildren();
   setError('');status.textContent='';
 }
 function reset(){
   worker?.terminate();worker=null;a=b=headers=null;busy=false;inspection=0;
   aIn.value=bIn.value=rIn.value=pIn.value='';
   q('[data-a-name]').textContent=q('[data-b-name]').textContent='No file selected.';
   q('[data-map]').replaceChildren();
   q('[data-mapping-note]').textContent='Choose a CSV or TSV to map its columns. Use one row per document. Enter zero explicitly for unused tax columns.';
   invalidate();control();
 }
 function optionsBooks(){return {separator:q('[data-separator]').value,encoding:q('[data-encoding]').value,format:q('[data-format]').value,preset:preset.value};}
 function mapping(data){
   if(data.preset!==preset.value)return;
   const h=data.headers;
   headers=h;
   if(data.preset===D365){
     const fields=Object.entries(D365_FIELDS).map(([k,v])=>'<dt>'+esc(v)+'</dt><dd>'+esc(h[data.map[k]])+'</dd>').join('');
     q('[data-map]').innerHTML='<details class="gst-preset-columns"><summary>View the recognized Dynamics 365 columns</summary><dl>'+fields+'</dl></details>';
     q('[data-mapping-note]').textContent='Dynamics 365 header found on line '+data.line+'. Scope printed in the file will be checked against the GSTIN and period you enter.';
   }else{
     q('[data-map]').innerHTML=[...REQUIRED,...OPTIONAL].map(k=>'<label>'+esc(COLUMN_TITLES[k])+'<select data-column="'+k+'">'+options([['',OPTIONAL.includes(k)?'Not in register':'Choose a column'],...h.map(x=>[x,x])],suggested(h,k))+'</select></label>').join('');
     q('[data-mapping-note]').textContent='Confirm the column mapping. Optional scope columns, when mapped, are checked for each row.';
   }
   control();
 }
 function connect(){
   if(worker)return true;
   try{worker=new Worker(new URL('./gst-worker.mjs',import.meta.url),{type:'module'});}
   catch{setError('Local processing could not start. Use a current desktop browser.');return false;}
   worker.onerror=()=>{worker?.terminate();worker=null;busy=false;invalidate();setError('Local processing stopped. Try a smaller file or a current desktop browser.');control();};
   worker.onmessage=({data:m})=>{
     if(closed)return;
     if(m.type==='headers'&&m.id===inspection){
       mapping(m.data);
       if(pendingExample){pendingExample=false;compare();}
     }
     else if(m.type==='progress'&&m.id===runId)status.textContent=m.message;
     else if(m.type==='summary'&&m.id===runId){
       busy=false;status.textContent='Review finished.';filter.value='exceptions';
       showSummary(m.summary);showPage(m.page);result.hidden=false;control();
     }else if(m.type==='page'&&m.id===viewId)showPage(m.page);
     else if(m.type==='export'&&m.id===exportId){
       exporting=false;control();
       const href=URL.createObjectURL(m.blob);urls.add(href);
       const link=document.createElement('a');link.href=href;link.download='taxpulse-gst-review.csv';link.click();
       setTimeout(()=>{URL.revokeObjectURL(href);urls.delete(href);},2000);
       status.textContent='Review CSV prepared.';
     }else if(m.type==='error'){
       if(m.operation==='inspect'&&m.id===inspection){
         q('[data-mapping-note]').textContent='Could not read the register columns.';
         setError(m.message);
       }else if(m.operation==='run'&&m.id===runId){busy=false;status.textContent='';setError(m.message);}
       else if(m.id===exportId){exporting=false;setError(m.message);}
       control();
     }
   };
   return true;
 }
 function inspect(){
   inspection=0;headers=null;q('[data-map]').replaceChildren();control();
   if(!b||mode.value!=='books')return;
   q('[data-mapping-note]').textContent='Reading register headers…';
   if(connect())worker.postMessage({type:'inspect',id:inspection=++sequence,file:b,options:optionsBooks()});
 }
 function switchMode(){
   bIn.value='';b=null;inspection=0;headers=null;q('[data-map]').replaceChildren();
   q('[data-mapping-note]').textContent='Choose a CSV or TSV to map its columns.';
   q('[data-b-name]').textContent='No file selected.';
   const rev=mode.value==='revision';book.hidden=rev;
   q('[data-b-label]').textContent=rev?'Revised GSTR-2B statement (JSON)':'Purchase register (CSV or TSV)';
   bIn.accept=rev?'.json,application/json':'.csv,.tsv,text/csv,text/tab-separated-values';
   invalidate();control();
 }
 function setFile(side,input){
   const f=input.files?.[0]??null,cap=!!f&&(!f.size||f.size>GST_BYTES);
   if(side==='a')a=cap?null:f;else b=cap?null:f;
   q('[data-'+side+'-name]').textContent=f?.name||'No file selected.';
   invalidate();
   if(side==='b')inspect();
   if(cap)setError('Choose a non-empty file no larger than 24 MiB.');
   control();
 }
 function compare(){
   if(!a||!b)return;
   if(!rIn.value.trim()||!pIn.value.trim()){setError('Enter the recipient GSTIN and reporting period.');(!rIn.value.trim()?rIn:pIn).focus();return;}
   invalidate();if(!connect())return;
   const map=Object.fromEntries([...root.querySelectorAll('[data-column]')].map(x=>[x.dataset.column,x.value]));
   busy=true;status.textContent='Starting a local review…';control();
   worker.postMessage({type:'run',id:runId=++sequence,a,b,options:{mode:mode.value,recipient:rIn.value,period:pIn.value,books:{...optionsBooks(),headers,map}}});
 }
 function showSummary(s){
   q('[data-coverage]').textContent=s.recipient+' · '+s.period.slice(0,2)+'/'+s.period.slice(2)+' · '+(s.partial?'Partial coverage':'Supported scope only');
   q('[data-partial]').hidden=!s.partial;q('[data-limited]').hidden=s.grossCompared;
   q('[data-counts]').innerHTML=[...Object.entries(s.counts).filter(([k])=>k!=='limited'||!s.grossCompared),['issues',s.files.reduce((n,f)=>n+f.rejected+f.excluded+f.excludedRows,0)]].map(([k,n])=>'<div class="bulk-count"><strong>'+num(n)+'</strong><span>'+esc(STATUSES[k]||'Import issues')+'</span></div>').join('');
   q('[data-totals]').innerHTML=[['Records read',...s.files.map(f=>num(f.records))],['Accepted',...s.files.map(f=>num(f.accepted))],['Rejected',...s.files.map(f=>num(f.rejected))],['Excluded records',...s.files.map(f=>num(f.excludedRows))],['Excluded sections / markers',...s.files.map(f=>num(f.excluded))],...MONEY.map(k=>[COLUMN_TITLES[k],...s.files.map(f=>f.totals[k]??'Not supplied')])].map(([h,a,b])=>'<tr><th scope="row">'+esc(h)+'</th><td>'+esc(a)+'</td><td>'+esc(b)+'</td></tr>').join('');
   q('[data-sources]').innerHTML=s.files.map((f,i)=>'<p class="note"><strong>File '+(i+1)+': '+esc(f.source.name)+'</strong><br>SHA-256 <code>'+esc(f.sha256)+'</code>'+(f.scope?'<br>Register scope: GSTIN '+esc(f.scope.recipient)+'; reporting period '+esc(f.scope.period)+'.':'')+'</p>').join('');
 }
 function showPage(p){
   offset=p.offset;
   const side=x=>x?'<strong>'+esc(x.count===1?(x.gross===null?'Gross not supplied':'INR '+x.gross)+' · '+x.date:x.count+' records')+'</strong><span class="cell-sub">'+esc(x.source)+'</span>'+(x.original?'<span class="cell-sub">Original: '+esc(x.original)+'</span>':'')+(x.amounts?'<details class="gst-amounts"><summary>Amount breakdown</summary>'+MONEY.filter(k=>k!=='gross').map(k=>'<span class="cell-sub">'+esc(COLUMN_TITLES[k])+': '+esc(x.amounts[k])+'</span>').join('')+'</details>':''):'<span class="note">No record</span>';
   const issue=Object.hasOwn(p,'issues');
   const changes=x=>x.details.length?'<details class="gst-change"><summary>Before and after</summary><dl>'+x.details.map(([name,a,b])=>'<dt>'+esc(name)+'</dt><dd>First: '+esc(a||'Not supplied')+'<br>Second: '+esc(b||'Not supplied')+'</dd>').join('')+'</dl></details>':'';
   q('[data-result-head]').innerHTML='<tr>'+(issue?['Issue','Source','Explanation']:['Document','Result','First file','Second file']).map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr>';
   q('[data-rows]').innerHTML=(issue?p.issues.map(x=>'<tr><td>'+esc(x.kind)+'</td><td>File '+esc(x.file)+'<span class="cell-sub">'+esc(x.source)+'</span></td><td>'+esc(x.reason)+'</td></tr>'):p.rows.map(x=>'<tr><td><strong>'+esc(x.number)+'</strong><span class="cell-sub">'+esc(x.type)+' · '+esc(x.supplier)+'</span></td><td>'+esc(STATUSES[x.status])+'<span class="cell-sub">'+esc(x.changes.join(', '))+'</span>'+changes(x)+'</td><td>'+side(x.a)+'</td><td>'+side(x.b)+'</td></tr>')).join('')||'<tr><td colspan="'+(issue?3:4)+'">No records in this view.</td></tr>';
   q('[data-page]').textContent=p.total?'Showing '+num(offset+1)+'–'+num(Math.min(offset+30,p.total))+' of '+num(p.total):'0 results';
   q('[data-prev]').disabled=!offset;q('[data-next]').disabled=offset+30>=p.total;
 }
 function page(to){if(worker&&runId)worker.postMessage({type:'page',id:viewId=++sequence,run:runId,options:{offset:to,filter:filter.value}});}
 aIn.addEventListener('change',()=>setFile('a',aIn));bIn.addEventListener('change',()=>setFile('b',bIn));
 mode.addEventListener('change',switchMode);
 for(const node of [rIn,pIn])node.addEventListener('input',()=>{invalidate();control();});
 preset.addEventListener('change',()=>{q('[data-preset-note]').hidden=preset.value!==D365;invalidate();inspect();control();});
 q('[data-map]').addEventListener('change',()=>{invalidate();control();});
 for(const x of ['separator','encoding','format'])q('[data-'+x+']').addEventListener('change',()=>{invalidate();if(x!=='format')inspect();control();});
 run.addEventListener('click',compare);clear.addEventListener('click',()=>{reset();status.textContent='Files and results cleared.';});
 sample.addEventListener('click',()=>{
   reset();
   const ex=gstExample(mode.value,preset.value);a=ex.a;b=ex.b;rIn.value=ex.recipient;pIn.value=ex.period;
   q('[data-a-name]').textContent=a.name;q('[data-b-name]').textContent=b.name;
   if(mode.value==='books'){
     q('[data-separator]').value='comma';q('[data-encoding]').value='utf-8';q('[data-format]').value='india';
     if(preset.value===D365){inspect();pendingExample=true;return;}
     mapping({headers:ex.headers,preset:''});
   }
   compare();
 });
 filter.addEventListener('change',()=>page(0));
 q('[data-prev]').addEventListener('click',()=>page(Math.max(0,offset-30)));
 q('[data-next]').addEventListener('click',()=>page(offset+30));
 dl.addEventListener('click',()=>{if(worker&&runId&&!exporting){exporting=true;control();worker.postMessage({type:'export',id:exportId=++sequence,run:runId});}});
 const pagehide=()=>reset();
 window.addEventListener('pagehide',pagehide);
 cleanup=()=>{closed=true;window.removeEventListener('pagehide',pagehide);reset();};
 control();
}
