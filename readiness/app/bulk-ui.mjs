import {MAX_BYTES,PAGE} from './bulk-csv.mjs';

const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Intl.NumberFormat().format(n);
const options=(a,chosen='')=>a.map(([id,label])=>'<option value="'+esc(id)+'"'+(chosen===id?' selected':'')+'>'+esc(label)+'</option>').join('');
let dispose=()=>{};
export function closeBulk(){dispose();dispose=()=>{};}
const candidates={
 reference:['reference','transaction number','transaction id','invoice number','invoice no','ledger ref','payment ref','bank ref','payout id','reference number'],
 amount:['amount','net amount','net','transaction amount','total','gross amount','value'],
 currency:['currency','ccy','iso currency','currency code']
};
const guess=(list,field)=>list.find(h=>candidates[field].includes(h.trim().toLowerCase()))||'';
const wait=()=>({headers:null,file:null,error:'',options:{separator:'comma',encoding:'utf-8'},request:0});
const filters=[['exceptions','All exceptions'],['all','All results'],['matched','Matched'],['counterpart-rejected','Counterpart rejected'],['changed','Amount differences'],['only-a','Only in A'],['only-b','Only in B'],['currency','Different currencies'],['duplicate','Ambiguous duplicates']];
const field=(name,label,headers,initial)=>'<label>'+label+'<select data-col="'+name+'">'+options([['','Choose a column'],...headers.map(h=>[h,h])],initial)+'</select></label>';
function picker(id){
 return '<section class="bulk-file" data-file="'+id+'"><header><span class="bulk-file-letter">'+id.toUpperCase()+'</span><div><h2>File '+id.toUpperCase()+'</h2><p class="note">'+(id==='a'?'For example, a purchase register.':'For example, an independent statement.')+'</p></div></header>'+
  '<label class="bulk-input">CSV or TSV file<input type="file" data-pick accept=".csv,.tsv,text/csv,text/tab-separated-values,text/plain"></label>'+
  '<div class="bulk-options"><label>Delimiter<select data-opt="separator">'+options([['comma','Comma'],['semicolon','Semicolon'],['tab','Tab']])+'</select></label><label>Encoding<select data-opt="encoding">'+options([['utf-8','UTF-8'],['windows-1252','Windows-1252']])+'</select></label></div>'+
  '<p class="bulk-file-status note" role="status" data-file-state>Select a file to see its column names.</p><div data-map></div></section>';
}
function mapFields(head){
 return '<div class="bulk-options">'+field('reference','Reference',head,guess(head,'reference'))+field('amount','Amount',head,guess(head,'amount'))+
   field('key2','Second key (optional)',head,'')+field('currency','Currency column (or use fixed)',head,guess(head,'currency'))+
   '<label>Fixed currency if no column<input data-col="fixedCurrency" type="text" maxlength="3" autocomplete="off" placeholder="e.g. GBP"></label><label>Amount format<select data-col="format">'+options([['dot','1,234.56'],['comma','1.234,56'],['india','12,34,567.89']])+'</select></label></div>';
}
const showParsed=s=>s?'<strong>'+esc(s.count===1?s.currency+' '+s.amount:s.count+' records')+'</strong><span class="cell-sub">Source lines '+esc(s.lines)+(s.count>8?' …':'')+'</span>':'';
const showSide=(s,r,partial)=>showParsed(s)+(r?'<span class="cell-sub"><strong>'+fmt(r.count)+' rejected</strong> · Source lines '+esc(r.lines)+(r.count>8?' …':'')+'</span>':
  !s?'<span class="note">'+(partial?'No parsed record':'No record')+'</span>':'');

export function renderBulk(root){
 closeBulk();
 root.innerHTML='<div class="bulk"><header class="page-head"><div><p class="eyebrow">LARGE FILE WORKFLOW</p><h1>Bulk CSV reconciliation</h1><p class="subtitle">Compare original exports without rebuilding the spreadsheet. Map the columns, inspect exceptions, and download a reviewer-ready file.</p></div></header>'+
  '<div class="notice bulk-privacy"><strong>Files are processed on this device.</strong> Nothing is uploaded or saved in the workspace. Use an authorized device and handle exported results as sensitive.</div>'+
  '<section class="panel"><div class="panel-head"><div><h2>1. Add files and map the fields</h2><p class="note">Up to 50 MiB and 250,000 data rows per file. Select the same period and entity in both exports. Use a current desktop browser for the largest files.</p></div></div>'+
  '<div class="panel-in"><fieldset class="bulk-fieldset"><div class="bulk-split">'+picker('a')+picker('b')+'</div>'+
  '<details class="bulk-help"><summary>Matching rules and supported file formats</summary><p>Use UTF-8 or Windows-1252 CSV/TSV with one header row. Delimiters are comma, semicolon or tab. A second key helps distinguish references reused across suppliers or accounts; map it in both files. References are exact and case-sensitive after trimming. Currency must match before amounts are compared. Duplicates and known rejected counterparts stay unresolved; no tax rules, fuzzy matching or currency conversion are applied.</p></details></fieldset>'+
  '<div class="page-actions bulk-actions"><button type="button" class="btn primary" data-bulk-run>Compare files</button><button type="button" class="btn secondary" data-bulk-sample>Run 100k per file benchmark</button><button type="button" class="btn secondary" data-bulk-stop>Clear files and results</button></div>'+
  '<div class="bulk-progress" hidden><progress max="100" value="0" aria-label="Comparison progress"></progress><p class="note" role="status"></p></div><p class="notice danger" role="alert" data-bulk-error hidden></p></div></section>'+
  '<section class="panel"><div class="panel-head"><div><h2>2. Review exceptions</h2><p class="note" data-bulk-summary role="status">Results appear here after a comparison.</p></div></div>'+
  '<div class="panel-in" data-bulk-results hidden><p class="note bulk-file-status" data-bulk-files></p><div class="bulk-counts"></div><p class="notice danger" data-bulk-partial hidden>Some rows were rejected. Known counterpart rejections are flagged separately. Rows without a readable key cannot be linked: fix rejected lines before relying on these partial results.</p>'+
  '<form class="bulk-filters"><label>Result type<select data-bulk-filter>'+options(filters)+'</select></label><label>Find a reference or second key<input type="search" data-bulk-search maxlength="160" placeholder="Search records"></label><button class="btn secondary" type="submit">Apply filters</button></form>'+
  '<div class="table-scroll" role="region" aria-label="Bulk results table" tabindex="0"><table><thead><tr><th scope="col">Reference</th><th scope="col">Result</th><th scope="col">File A</th><th scope="col">File B</th><th scope="col">B minus A</th></tr></thead><tbody data-bulk-rows></tbody></table></div>'+
  '<div class="bulk-pagination"><p class="note" data-bulk-page role="status"></p><div class="page-actions"><button class="btn secondary" type="button" data-bulk-prev>Previous</button><button class="btn secondary" type="button" data-bulk-next>Next</button></div></div>'+
  '<div class="page-actions bulk-export"><button class="btn primary" type="button" data-bulk-export="exceptions">Export exceptions</button><button class="btn secondary" type="button" data-bulk-export="all">Export all results</button><button class="btn secondary" type="button" data-bulk-export="rejects">Export rejected lines</button></div><p class="note">Exports use the original source line numbers. For duplicate or rejected groups counts are complete; up to eight source lines per file are shown. The rejected-lines export lists every rejected line. If a spreadsheet converts reference IDs, import those columns as text.</p></div></section></div>';
 const q=(x,r=root)=>r.querySelector(x);
 const locker=q('.bulk-fieldset'), runButton=q('[data-bulk-run]'), sample=q('[data-bulk-sample]'),stop=q('[data-bulk-stop]');
 const summary=q('[data-bulk-summary]'), error=q('[data-bulk-error]'), progress=q('.bulk-progress'), results=q('[data-bulk-results]');
 const work={a:wait(),b:wait()};
 let worker,busy=false,closed=false,pageRequest=0,lastOffset=0,resultSet=null,exporting=false;
 const blobUrls=new Set();
 const note=x=>{error.textContent=x;error.hidden=!x;};
 const group=k=>q('[data-file="'+k+'"]');
 const controls=()=>{
   locker.disabled=busy;
   runButton.disabled=busy||!(work.a.headers&&work.b.headers);
   sample.disabled=busy;stop.textContent=busy?'Cancel and clear':'Clear files and results';
 };
 const send=(m)=>worker.postMessage(m);
 const invalidate=()=>{
   if(!resultSet)return;
   resultSet=null;pageRequest++;results.hidden=true;
   summary.textContent='Inputs changed. Run a new comparison for the current settings.';
 };
 function source(k,blob){
   const s=work[k], request=++s.request, g=group(k), map=q('[data-map]',g), state=q('[data-file-state]',g);
   s.options={separator:q('[data-opt="separator"]',g).value,encoding:q('[data-opt="encoding"]',g).value};
   if(blob!==undefined)s.file=blob;
   invalidate();
   map.replaceChildren();s.headers=null;
   controls();
   if(!s.file){state.textContent='Select a file to see its column names.';return;}
   if(!s.file.size||s.file.size>MAX_BYTES){state.textContent='Choose a non-empty file no larger than 50 MiB.';return;}
   state.textContent='Reading column names…';
   send({type:'inspect',file:s.file,side:k,request,opts:s.options});
 }
 function activate(){
   try{worker=new Worker(new URL('./bulk-worker.mjs',import.meta.url),{type:'module'});}
   catch{note('This browser could not start local processing. Use a current desktop browser.');runButton.disabled=true;sample.disabled=true;return false;}
   worker.onmessage=({data:m})=>{
     if(closed)return;
     if(m.type==='header'||m.type==='header-error'){
       const s=work[m.side];if(!s||m.request!==s.request)return;
       const g=group(m.side), state=q('[data-file-state]',g);
       if(m.type==='header'){
         s.headers=m.headers;q('[data-map]',g).innerHTML=mapFields(m.headers);
         state.textContent=fmt(m.headers.length)+' columns read. Confirm your mapping.';
       }else state.textContent=m.message;
       controls();
     }else if(m.type==='progress'){
       const p=q('progress',progress);p.value=m.total?Math.min(100,Math.round(100*m.bytes/m.total)):0;
       q('p',progress).textContent=m.side==='Sample'?'Generating the synthetic benchmark…':'Reading file '+m.side+': '+p.value+'%.';
     }else if(m.type==='completed'){
       busy=false;controls();progress.hidden=true;resultSet=m.summary;results.hidden=false;
       const s=m.summary;summary.textContent=(m.sample?'Synthetic benchmark · ':'')+'A: '+fmt(s.a.total)+' rows, '+fmt(s.a.rejected)+' rejected · B: '+fmt(s.b.total)+' rows, '+fmt(s.b.rejected)+' rejected · '+fmt(s.milliseconds)+' ms';
       q('[data-bulk-files]').textContent=m.sample?'Generated synthetic files; no customer records.':'A: '+s.a.name+' · B: '+s.b.name;
       q('.bulk-counts').innerHTML=[
         ['Matched',s.counts.matched],['Exceptions',s.exceptions],['Ambiguous',s.counts.duplicate],['Counterpart rejected',s.counts['counterpart-rejected']],['Rejected rows',s.a.rejected+s.b.rejected]
       ].map(([k,v])=>'<div><span>'+k+'</span><strong>'+fmt(v)+'</strong></div>').join('');
       q('[data-bulk-partial]').hidden=!s.partial;
       q('[data-bulk-export="rejects"]').disabled=!s.partial;
       q('[data-bulk-filter]').value='exceptions';q('[data-bulk-search]').value='';requestPage(0);
     }else if(m.type==='page'&&m.request===pageRequest){
       lastOffset=m.offset;
       q('[data-bulk-rows]').innerHTML=m.rows.length?m.rows.map(r=>'<tr><td><strong>'+esc(r.reference)+'</strong>'+(r.key2?'<span class="cell-sub">'+esc(r.key2)+'</span>':'')+'</td><td>'+esc(r.status)+'</td><td>'+showSide(r.a,r.rejectedA,resultSet?.partial)+'</td><td>'+showSide(r.b,r.rejectedB,resultSet?.partial)+'</td><td>'+esc(r.delta||'—')+'</td></tr>').join(''):'<tr><td colspan="5">No rows match these filters.</td></tr>';
       q('[data-bulk-page]').textContent=m.total?'Showing '+fmt(m.offset+1)+'–'+fmt(m.offset+m.rows.length)+' of '+fmt(m.total):'No matching rows';
       q('[data-bulk-prev]').disabled=m.offset<=0;q('[data-bulk-next]').disabled=m.offset+m.rows.length>=m.total;
     }else if(m.type==='download'){
       const url=URL.createObjectURL(m.blob);blobUrls.add(url);
       const a=document.createElement('a');a.href=url;a.download='taxpulse-bulk-'+m.kind+'.csv';document.body.append(a);a.click();a.remove();
       setTimeout(()=>{URL.revokeObjectURL(url);blobUrls.delete(url);},15000);setExport(false);
     }else if(m.type==='error'){
       const failedRun=busy;busy=false;progress.hidden=true;controls();setExport(false);note(m.message);
       if(failedRun)summary.textContent='Comparison did not complete.';
     }
   };
   worker.onerror=()=>{
      busy=false;controls();progress.hidden=true;setExport(false);
      note('Local processing could not continue. Try a smaller pair in a current desktop browser.');
   };
   return true;
 }
 function requestPage(offset){
   if(!resultSet)return;
   send({type:'page',request:++pageRequest,options:{offset,filter:q('[data-bulk-filter]').value,query:q('[data-bulk-search]').value}});
 }
 function setExport(running){
   exporting=running;
   for(const b of root.querySelectorAll('[data-bulk-export]'))b.disabled=running||(b.dataset.bulkExport==='rejects'&&!resultSet?.partial);
 }
 function config(k){
   const s=work[k], g=group(k), map={headers:s.headers};
   for(const x of g.querySelectorAll('[data-col]'))map[x.dataset.col]=x.value;
   if(!map.reference||!map.amount)throw Error('Map the reference and amount for file '+k.toUpperCase()+'.');
   if(!map.currency&&!/^[A-Za-z]{3}$/.test(map.fixedCurrency))throw Error('Choose a currency column or enter a fixed three-letter currency for file '+k.toUpperCase()+'.');
   return {...s.options,map};
 }
 function start(m){
   if(exporting)return;
   note('');busy=true;controls();results.hidden=true;resultSet=null;setExport(false);progress.hidden=false;
   q('progress',progress).value=0;q('p',progress).textContent='Preparing this comparison…';summary.textContent='Comparison running.';
   try{send(m);}catch(e){busy=false;controls();progress.hidden=true;note(e.message);}
 }
 for(const k of ['a','b']){
  const g=group(k);
  q('[data-pick]',g).addEventListener('change',e=>source(k,e.target.files?.[0]??null));
  for(const s of g.querySelectorAll('[data-opt]'))s.addEventListener('change',()=>source(k));
  q('[data-map]',g).addEventListener('input',invalidate);
 }
 runButton.addEventListener('click',()=>{try{start({type:'run',a:work.a.file,b:work.b.file,setup:{a:config('a'),b:config('b')}});}catch(e){note(e.message);}});
 sample.addEventListener('click',()=>start({type:'benchmark'}));
 stop.addEventListener('click',()=>renderBulk(root));
 q('.bulk-filters').addEventListener('submit',e=>{e.preventDefault();requestPage(0);});
 q('[data-bulk-prev]').addEventListener('click',()=>requestPage(lastOffset-PAGE));
 q('[data-bulk-next]').addEventListener('click',()=>requestPage(lastOffset+PAGE));
 for(const b of root.querySelectorAll('[data-bulk-export]'))b.addEventListener('click',()=>{if(!resultSet||exporting)return;setExport(true);send({type:'export',kind:b.dataset.bulkExport});});
 controls();activate();
 dispose=()=>{closed=true;worker?.terminate();for(const url of blobUrls)URL.revokeObjectURL(url);blobUrls.clear();};
}
