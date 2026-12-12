import {byRoute,reviewCards,countryDisplay,countryStage,columnsFor} from './country-packs.mjs';
import {isPublicWorkspace, workspaceStage} from './workspace-release.mjs';
import {LIMIT_BYTES,PAGE,labels,resultLabel,templateCSV} from './country-review.mjs';
import {countryExample} from './country-sample.mjs';

const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat();
const selectOptions=(rows)=>rows.map(([val,label])=>'<option value="'+e(val)+'">'+e(label)+'</option>').join('');
const starterOpts=(kind)=>kind==='a'?'First':'Second';
let dispose=()=>{};
export function closeCountry(){dispose();dispose=()=>{};}
const fileInput=(p,id)=>{
 const left=id==='a',name=left?p.a:p.b,workbook=p.workbookInput===id;
 return '<div class="bulk-file country-file"><label>'+e(name)+(workbook?' (CSV, TSV or supported .xlsx)':' (CSV or TSV)')+'<input type="file" data-country-file="'+id+'" accept=".csv,.tsv,text/csv,text/tab-separated-values'+(workbook?',.xlsx':'')+'"></label>'+
 '<p class="note" data-country-filename="'+id+'">No file selected.</p><p class="note">Required headers: <code>'+e(columnsFor(p,id).join(', '))+'</code>'+ (workbook?' for CSV/TSV. XLSX layout is still being qualified.':'')+'</p>'+
 '<div class="country-file-settings"><label>Delimiter<select data-country-delimiter="'+id+'">'+selectOptions([['comma','Comma'],['tab','Tab'],['semicolon','Semicolon']])+'</select></label>'+
 '<label>Encoding<select data-country-encoding="'+id+'">'+selectOptions([['utf-8','UTF-8'],['windows-1252','Windows-1252']])+'</select></label>'+
 (p.kind==='status'?'':'<label>Amount style<select data-country-format="'+id+'">'+selectOptions([['dot','1,234.56'],['comma','1.234,56']])+'</select></label>')+'</div>'+
 '<button class="btn secondary" type="button" data-country-template="'+id+'">Download '+e(starterOpts(id).toLowerCase())+' file template</button></div>';
};
export function renderCountries(root,selected){
 closeCountry();
 const cards=(packs)=>packs.map(pack=>{
   const {id,route,title,detail}=pack, highlighted=id===selected||(selected==='us'&&id==='us');
   return '<a class="country-card'+(highlighted?' country-card-selected':'')+'" href="#'+e(route)+'"><span class="country-place"><span class="country-code">'+e(pack.deliveryState||id.toUpperCase())+'</span>'+e(countryDisplay(pack))+(highlighted?' <span class="country-focus">Current view</span>':'')+'</span><strong>'+e(title)+'</strong><span>'+e(detail)+'</span><span class="country-stage">'+e(workspaceStage(countryStage(pack)))+(pack.pilotCandidate?' · Pilot candidate':'')+'</span></a>';
 }).join('');
 root.innerHTML='<div class="country"><header class="page-head"><div><p class="eyebrow">REVIEW &amp; RECONCILE</p><h1>Country review</h1><p class="subtitle">Choose a workflow for the records you’re comparing. Review one entity and period at a time.</p></div></header>'+
 '<h2 class="country-review-cluster" id="country-packs-title">Country workflows</h2><section class="country-grid" aria-labelledby="country-packs-title">'+cards(reviewCards.filter(pack=>!pack.market))+'</section>'+
 '<h2 class="country-review-cluster" id="us-packs-title">United States · state workflows</h2><section class="country-grid" aria-labelledby="us-packs-title">'+cards(reviewCards.filter(pack=>pack.market))+'</section>'+
 '<p class="notice country-boundary">These tools compare records and flag differences. They don’t determine tax or file returns. Other jurisdictions can be tracked in the workspace without a local review workflow.</p></div>';
}
export function renderCountry(root,id){
 closeCountry();
 const p=byRoute['country-'+id],fields=p.scopeFields||[];
 root.innerHTML='<div class="country bulk"><header class="page-head"><div><p class="eyebrow">'+e(countryDisplay(p))+' · '+e(workspaceStage(countryStage({status:p.status||'preview'})).toUpperCase())+'</p><h1>'+e(p.title)+'</h1><p class="subtitle">'+e(p.detail)+'</p></div><a class="btn secondary" href="#countries">All countries</a></header>'+
 '<p class="notice bulk-privacy"><strong>Local file review.</strong> Files are not uploaded. This tool compares records as supplied and does not file or determine tax. No native portal import.</p>'+
 '<section class="panel"><div class="panel-head"><div><h2>1. Choose your files</h2><p class="note">Up to 25,000 data rows and 12 MiB per file. Use the templates and enter the same entity and reporting period for both.</p></div></div>'+
 '<div class="panel-in"><fieldset class="bulk-fieldset country-setup" data-country-setup><div class="country-scope"><label>Entity label<input maxlength="60" autocomplete="off" data-country-entity placeholder="Example: Acme accounts"></label>'+
 '<label>Reporting period<input maxlength="60" autocomplete="off" data-country-period placeholder="Example: 2026-Q3"></label>'+
 fields.map(f=>'<label>'+e(f.label)+'<select data-country-extra="'+e(f.key)+'">'+selectOptions([['','Select'],...f.choices])+'</select></label>').join('')+'</div>'+
 '<div class="bulk-split">'+fileInput(p,'a')+fileInput(p,'b')+'</div><label class="country-confirm"><input type="checkbox" data-country-confirm> I checked that both files use the same entity, period, and reporting basis.</label></fieldset>'+
 '<details class="bulk-help"><summary>Prepare compatible files</summary><p>'+e(p.guide)+'</p>'+(p.workbookInput?'<p class="notice">Workbook import is a limited-layout candidate. Use one visible worksheet with nine clearly numbered return boxes and plain values. Native export versions still need local-accountant qualification. Use the CSV template if the layout is not recognized.</p>':'')+'<p>The first row must contain the template headers. Extra columns are ignored, except optional <code>entity</code>, <code>period</code> and <code>currency</code>, which must match this review if present. Currency: '+e(p.currency)+'. '+
 (fields.length?'Optional '+fields.map(f=>'<code>'+e(f.key)+'</code>').join(' and ')+' columns are also checked. ':'')+
 (p.kind==='status'?'Use <code>invoice</code> or <code>credit note</code>, and a platform status such as <code>Déposée</code>, <code>Rejetée</code> or <code>Refusée</code>. Unknown statuses are flagged. ':'')+
 (p.kind==='marketplace'?'Use <code>sale</code> or <code>refund</code>, delivery state <code>'+e(p.deliveryState)+'</code>, and <code>marketplace</code> or <code>direct</code> for seller channel. Supply separate numeric sales and tax values. ':'')+
 'Keep reference values as text in your spreadsheet. For a report workbook, copy only the required fields into the matching CSV template.</p><p>'+p.sources.map(s=>'<a href="'+e(s.url)+'" target="_blank" rel="noopener noreferrer">'+e(s.label)+'</a>').join(' · ')+'</p></details>'+
 '<div class="page-actions country-actions"><button class="btn primary" type="button" data-country-run>Compare files</button><button class="btn secondary" type="button" data-country-example>Try a synthetic example</button><button class="btn secondary" type="button" data-country-clear>Clear files and results</button></div>'+
 '<p class="note" role="status" data-country-note></p><p class="notice danger" role="alert" data-country-error hidden></p></div></section>'+
 '<section class="panel" data-country-results hidden><div class="panel-head"><div><h2>2. Review differences</h2><p class="note" data-country-scope></p></div></div><div class="panel-in">'+
 '<p class="note" data-country-accounting></p><div class="bulk-counts" data-country-counts></div>'+
 '<div class="country-controls"><label>Show<select data-country-mode>'+selectOptions([['exceptions','Exceptions'],['all','All results'],['issues','Rejected source rows']])+'</select></label>'+
 '<button class="btn primary" type="button" data-country-export>Download reviewer CSV</button></div>'+
 '<div class="table-scroll" role="region" aria-label="Country review findings" tabindex="0"><table><thead data-country-head></thead><tbody data-country-lines></tbody></table></div>'+
 '<div class="bulk-pagination"><p class="note" role="status" data-country-page></p><div class="page-actions"><button class="btn secondary" type="button" data-country-prev>Previous</button><button class="btn secondary" type="button" data-country-next>Next</button></div></div></div></section></div>';
 const q=(name)=>root.querySelector('[data-country-'+name+']'),field=(name,side)=>root.querySelector('[data-country-'+name+'="'+side+'"]');
 const result=q('results'),run=q('run'),example=q('example'),clear=q('clear'),setup=q('setup'),error=q('error'),status=q('note'),mode=q('mode');
 let worker=null,files={a:null,b:null},busy=false,offset=0,ready=false,exporting=false,isExample=false;
 const urls=new Set();
 const fail=x=>{error.textContent=x;error.hidden=!x;};
 function controls(){
   setup.disabled=busy;example.disabled=busy;
   run.disabled=busy||!files.a||!files.b||!q('confirm').checked||!q('entity').value.trim()||!q('period').value.trim()||fields.some(f=>!field('extra',f.key).value);
   q('export').disabled=!ready||exporting;
   clear.textContent=busy?'Cancel and clear':'Clear files and results';
 }
 function stop(){
   worker?.terminate();worker=null;busy=false;ready=false;exporting=false;offset=0;
   for(const url of urls)URL.revokeObjectURL(url);
   urls.clear();result.hidden=true;
   for(const name of ['scope','accounting','counts','lines','page'])q(name).replaceChildren();
   fail('');status.textContent='';controls();
 }
 function reset(){
   isExample=false;files={a:null,b:null};
   for(const side of ['a','b']){
     field('file',side).value='';field('filename',side).textContent='No file selected.';
   }
   for(const f of fields)field('extra',f.key).value='';
   q('entity').value=q('period').value='';q('confirm').checked=false;
   stop();
 }
 function download(blob,name){
   const href=URL.createObjectURL(blob);urls.add(href);
   const a=document.createElement('a');a.href=href;a.download=name;document.body.append(a);a.click();a.remove();
   setTimeout(()=>{URL.revokeObjectURL(href);urls.delete(href);},2500);
 }
 function showPage(page){
   offset=page.offset;
   const tableHead=page.issues?['File','CSV line','Reference','Problem']:['Reference','Result','First file','Second file'];
   const show=(s,n)=>{
     if(!s)return '<span class="note">No readable row</span>';
     if(n>1)return '<strong>'+fmt.format(n)+' rows</strong><span class="cell-sub">CSV export lists every line</span>';
     const parts=s.values.map((v,i)=>(p.kind==='marketplace'?(i===0?'Sales ': 'Tax '):'')+p.currency+' '+v);
     if(s.remote)parts.push(s.remote);
     if(s.channel)parts.push(s.channel);
     return '<strong>'+e(parts.join(' · ')||'Record found')+'</strong><span class="cell-sub">'+e(s.origin||('CSV line '+s.line))+'</span>';
   };
   q('head').innerHTML='<tr>'+tableHead.map(h=>'<th scope="col">'+e(h)+'</th>').join('')+'</tr>';
   q('lines').innerHTML=(page.issues?page.issues.map(r=>'<tr><td>'+e(r.file)+'</td><td>'+e(r.line)+'</td><td>'+e(r.reference)+'</td><td>'+e(r.reason)+'</td></tr>'):
    page.rows.map(r=>'<tr><td><strong>'+e(r.ref)+'</strong><span class="cell-sub">'+e(p.boxes?.[r.ref]||r.kind)+'</span></td><td>'+e(resultLabel(p,r.state))+'<span class="cell-sub">'+e(r.detail)+'</span></td><td>'+show(r.a,r.ac)+'</td><td>'+show(r.b,r.bc)+'</td></tr>')).join('')||'<tr><td colspan="4">No records in this view.</td></tr>';
   q('page').textContent=page.total?'Showing '+fmt.format(offset+1)+'–'+fmt.format(Math.min(offset+PAGE,page.total))+' of '+fmt.format(page.total):'0 results';
   q('prev').disabled=!offset;q('next').disabled=offset+PAGE>=page.total;
 }
 function showSummary(s){
   q('scope').textContent=(isExample?'Fictional example · ':'')+s.expected.entity+' · '+s.expected.period+' · '+s.expected.currency+fields.map(f=>' · '+f.label+': '+s.expected[f.key]).join('');
   q('accounting').textContent=s.files.map(f=>f.name+(f.workbook?' · worksheet '+f.workbook:'')+': '+fmt.format(f.count)+' read / '+fmt.format(f.accepted)+' accepted / '+fmt.format(f.rejected)+' rejected. Scope columns checked: '+(f.scopeChecked.join(', ')||'none; reviewer declared scope')).join(' | ')+(s.warnings?.length?' '+s.warnings.join(' '):'');
   q('counts').innerHTML=Object.entries(s.counts).filter(([k,n])=>n||k==='ok').map(([k,n])=>'<div class="bulk-count"><strong>'+fmt.format(n)+'</strong><span>'+e(resultLabel(p,k))+'</span></div>').join('');
 }
 function compare(){
   stop();
   const specs=Object.fromEntries(['a','b'].map(side=>[side,{separator:field('delimiter',side).value,encoding:field('encoding',side).value,amountFormat:field('format',side)?.value||'dot'}]));
   try{worker=new Worker(new URL('./country-worker.mjs',import.meta.url),{type:'module'});}
   catch{fail('Local processing could not start. Try a current desktop browser.');return;}
   const active=worker;
   active.onerror=()=>{if(worker===active){stop();fail('Local processing stopped. Try again with smaller files.');}};
   active.onmessage=({data:{type,data}})=>{
     if(worker!==active)return;
     if(type==='progress')status.textContent=data;
     else if(type==='error'){busy=false;exporting=false;status.textContent='';fail(data);controls();}
     else if(type==='ready'){
       busy=false;ready=true;status.textContent='Review finished.';mode.value='exceptions';
       showSummary(data.summary);showPage(data.page);result.hidden=false;controls();
     }else if(type==='page')showPage(data);
     else if(type==='export'){
       exporting=false;download(data,'taxpulse-'+id+'-review.csv');status.textContent='Reviewer CSV prepared.';controls();
     }
   };
   busy=true;status.textContent='Starting local review…';controls();
   worker.postMessage({type:'review',...files,options:{pack:id,entity:q('entity').value,period:q('period').value,...Object.fromEntries(fields.map(f=>[f.option,field('extra',f.key).value])),confirmed:q('confirm').checked,files:specs}});
 }
 for(const side of ['a','b']){
   field('file',side).addEventListener('change',()=>{
     stop();
     if(isExample){
       const other=side==='a'?'b':'a';files[other]=null;field('filename',other).textContent='No file selected.';
       q('entity').value=q('period').value='';q('confirm').checked=false;isExample=false;
     }
     const f=field('file',side).files[0];files[side]=f&&f.size&&f.size<=LIMIT_BYTES?f:null;
     field('filename',side).textContent=f?.name||'No file selected.';
     if(f&&!files[side])fail('Choose a non-empty file no larger than 12 MiB.');
     controls();
   });
   field('template',side).addEventListener('click',()=>download(new Blob([templateCSV(id,side)],{type:'text/csv;charset=utf-8'}),'taxpulse-'+id+'-'+side+'-template.csv'));
 }
 setup.addEventListener('input',(event)=>{if(event.target.type!=='file')stop();});
 setup.addEventListener('change',(event)=>{if(event.target.type!=='file')stop();});
 run.addEventListener('click',compare);
 clear.addEventListener('click',()=>{reset();status.textContent='Files and results cleared.';});
 example.addEventListener('click',()=>{
   reset();isExample=true;const s=countryExample(id);
   files={a:s.a,b:s.b};q('entity').value=s.options.entity;q('period').value=s.options.period;q('confirm').checked=true;
   for(const f of fields)field('extra',f.key).value=s.options[f.option];
   for(const side of ['a','b']){
     field('filename',side).textContent=s[side].name;field('delimiter',side).value='comma';field('encoding',side).value='utf-8';
     if(field('format',side))field('format',side).value='dot';
   }
   compare();
 });
 function page(skip){if(ready)worker.postMessage({type:'page',mode:mode.value,offset:skip});}
 mode.addEventListener('change',()=>page(0));q('prev').addEventListener('click',()=>page(Math.max(0,offset-PAGE)));q('next').addEventListener('click',()=>page(offset+PAGE));
 q('export').addEventListener('click',()=>{if(ready&&!exporting){exporting=true;controls();worker.postMessage({type:'export'});}});
 window.addEventListener('pagehide',reset);
 dispose=()=>{window.removeEventListener('pagehide',reset);reset();};
 controls();
}
