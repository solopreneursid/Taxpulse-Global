import {compare, csv, localDate, parseRecords} from './model.mjs';

const maxBytes=2_000_000;
const enc=new TextEncoder();
const decode=new TextDecoder('utf-8',{fatal:true});
export const replayTypes=Object.freeze({
  'added':'Added','removed':'Removed','amount':'Amount changed','currency':'Currency changed','ambiguous':'Ambiguous duplicate','unchanged':'Unchanged','absent':'No longer present'
});
const typeMap={'Duplicate reference':'ambiguous','Missing in A':'added','Missing in B':'removed','Currency mismatch':'currency','Amount mismatch':'amount','Match':'unchanged'};
export const dispositionLabels=Object.freeze({open:'Unreviewed',explained:'Explained',followup:'Needs follow-up'});
const allowedDispositions=new Set(Object.keys(dispositionLabels));
const typeOrder={ambiguous:0,currency:1,amount:2,removed:3,added:4,unchanged:5};
const openReview=()=>({disposition:'open',note:''});
const side=(source)=>source.map(x=>[x.amount,x.currency]).sort((a,b)=>a[1].localeCompare(b[1])||a[0].localeCompare(b[0]));
export function signature(row){
  if(!row)return '';
  return JSON.stringify([row.kind,side(row.prior),side(row.revised)]);
}
export function compareRevisions(prior,revised){
  return compare(prior,revised).map(x=>({
    reference:x.reference,kind:typeMap[x.type],prior:x.left,revised:x.right
  })).sort((a,b)=>typeOrder[a.kind]-typeOrder[b.kind]||a.reference.localeCompare(b.reference));
}
export function sameCurrencyDelta(row){
  if(!row||row.kind!=='amount'||row.prior.length!==1||row.revised.length!==1||row.prior[0].currency!==row.revised[0].currency)return '';
  const scaled=value=>{
    const minus=value.startsWith('-');
    const [whole,frac='']=(minus?value.slice(1):value).split('.');
    return BigInt(whole+frac.padEnd(6,'0'))*(minus?-1n:1n);
  };
  const delta=scaled(row.revised[0].amount)-scaled(row.prior[0].amount);
  if(delta===0n)return '';
  const magnitude=delta<0n?-delta:delta;
  const digits=magnitude.toString().padStart(7,'0');
  const frac=digits.slice(-6).replace(/0+$/,'');
  return row.prior[0].currency+' '+(delta<0n?'-':'+')+digits.slice(0,-6)+(frac?'.'+frac:'');
}
export function replayContext(organization,period){
  const org=String(organization??'').trim();
  const close=String(period??'').trim();
  if(!org||!close||org.length>90||close.length>50||/[\u0000-\u001f]/.test(org+close))throw Error('Enter an organization label and period for both revisions.');
  return {organization:org,period:close,key:JSON.stringify([org,close])};
}
export function replayReview(disposition,note){
  if(!allowedDispositions.has(disposition))throw Error('Choose a review disposition.');
  const text=String(note??'').trim();
  if(text.length>400)throw Error('Keep the review note to 400 characters.');
  if(disposition!=='open'&&!text)throw Error('Add a short note explaining your disposition.');
  return {disposition,note:text};
}
export function followRevisions(previous,context,rows){
  const active=new Map(),stale=new Map();
  if(!previous||previous.context.key!==context.key)return {active,stale};
  const nextByReference=new Map(rows.map(x=>[x.reference,x]));
  const previousByReference=new Map(previous.rows.map(x=>[x.reference,x]));
  for(const [reference,review] of previous.stale){
    stale.set(reference,review);
  }
  for(const [reference,review] of previous.active){
    const before=previousByReference.get(reference), after=nextByReference.get(reference);
    if(!before||(!review.note&&review.disposition==='open'))continue;
    if(signature(before)===signature(after)&&after.kind!=='unchanged')active.set(reference,review);
    else stale.set(reference,{...review,kind:before.kind});
  }
  return {active,stale};
}
export function applyReview(report,reference,disposition,note){
  const found=report.rows.find(row=>row.reference===reference);
  if(!found||found.kind==='unchanged')throw Error('Only current exceptions can receive a disposition.');
  const review=replayReview(disposition,note);
  if(review.disposition==='open'&&!review.note)report.active.delete(reference);
  else report.active.set(reference,review);
  if(review.disposition!=='open')report.stale.delete(reference);
  return review;
}
export function counts(report){
  const result={exceptions:0,unchanged:0,unreviewed:0,explained:0,followup:0,rereview:report.stale.size};
  for(const row of report.rows){
    if(row.kind==='unchanged'){result.unchanged++;continue;}
    result.exceptions++;
    const disposition=report.active.get(row.reference)?.disposition||'open';
    result[disposition==='open'?'unreviewed':disposition]++;
  }
  return result;
}
export async function fingerprint(bytes,subtle=globalThis.crypto?.subtle){
  if(!subtle?.digest)return '';
  try{
    const digest=await subtle.digest('SHA-256',bytes);
    return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
  }catch{return '';}
}
export async function parseReplayBytes(buffer,label='CSV',subtle=globalThis.crypto?.subtle){
  if(buffer.byteLength>maxBytes)throw Error(label+': Each file must be under 2 MB.');
  let text;
  try{text=decode.decode(buffer);}catch{throw Error(label+': Save the file as UTF-8 CSV, then try again.');}
  let records;
  try{records=parseRecords(text);}catch(e){throw Error(label+': '+e.message);}
  return {records,hash:await fingerprint(buffer,subtle)};
}
const positions=(records)=>records.map(x=>x.record).join(' | ');
const amounts=(records)=>records.map(x=>x.amount+' '+x.currency).join(' | ');
export function replayCsv(report){
  const headings=['Organization label','Period label','Source','Prior file SHA-256','Revised file SHA-256','Reference','Change','Prior record positions','Prior values','Revised record positions','Revised values','Same-currency amount change','Disposition','Review note','Previous disposition to re-review','Previous review note','Previous change'];
  const base=[report.context.organization,report.context.period,report.source,report.priorHash||'',report.revisedHash||''];
  const rows=[headings];
  const present=new Set();
  for(const r of report.rows){
    if(r.kind==='unchanged'&&!report.stale.has(r.reference))continue;
    present.add(r.reference);
    const current=report.active.get(r.reference)||openReview(),older=report.stale.get(r.reference);
    rows.push([...base,r.reference,replayTypes[r.kind],positions(r.prior),amounts(r.prior),positions(r.revised),amounts(r.revised),sameCurrencyDelta(r),
      r.kind==='unchanged'?'Not applicable':dispositionLabels[current.disposition],current.note,older?dispositionLabels[older.disposition]:'',older?.note||'',older?replayTypes[older.kind]:'']);
  }
  for(const [reference,older] of report.stale){
    if(!present.has(reference))rows.push([...base,reference,replayTypes.absent,'','','','','','Not applicable','',dispositionLabels[older.disposition],older.note,replayTypes[older.kind]]);
  }
  return csv(rows);
}
export const replayDemo=Object.freeze({
  organization:'Cedar Finch (fictional)',
  period:'November 2026 (example)',
  prior:'reference,amount,currency\nA100,10000,INR\nB201,2500,INR\nD405,400,INR\nD405,450,INR\nE501,120.50,INR\nF603,35,USD\n',
  revised:'reference,amount,currency\nA100,9500,INR\nC309,800,INR\nD405,400,INR\nE501,120.5,INR\nF603,35,EUR\n'
});

const $=(s,root)=>root.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const ic=(id)=>'<svg class="icon" aria-hidden="true"><use href="#i-'+id+'"></use></svg>';
const button=(text,action,cls='secondary',icon='',params='')=>'<button type="button" class="btn '+cls+'" data-replay="'+action+'" '+params+'>'+ (icon?ic(icon):'')+esc(text)+'</button>';
let session={report:null,filter:'exceptions',query:'',selection:'',organization:'',period:''};
function blobDownload(text, filename){
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;a.download=filename;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function options(dict,selected){
  return Object.entries(dict).map(([value,label])=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>').join('');
}
function tagged(r){
  return '<span class="replay-tag replay-tag-'+r.kind+'">'+esc(replayTypes[r.kind])+'</span>';
}
function deltaMarkup(row){
  const delta=sameCurrencyDelta(row);
  return delta?'<span class="replay-delta">'+esc(delta.replace(' -',' −'))+'</span>':'';
}
function detailValues(list,max=4){
  if(!list.length)return '<span class="replay-empty-value">No record</span>';
  return '<div class="replay-values">'+list.slice(0,max).map(x=>'<span>'+esc(x.amount)+' <small>'+esc(x.currency)+'</small><small class="replay-record">record '+x.record+'</small></span>').join('')+
    (list.length>max?'<span class="replay-record">+'+(list.length-max)+' more in CSV</span>':'')+'</div>';
}
function filterRows(report){
  const q=session.query.trim().toLowerCase(),f=session.filter;
  return report.rows.filter(row=>{
    if(q&&!row.reference.toLowerCase().includes(q))return false;
    if(f==='all')return true;
    if(f==='exceptions')return row.kind!=='unchanged';
    if(f==='unreviewed')return row.kind!=='unchanged'&&(!report.active.has(row.reference)||report.active.get(row.reference).disposition==='open');
    if(f==='followup')return report.active.get(row.reference)?.disposition==='followup';
    if(f==='rereview')return report.stale.has(row.reference);
    return f===row.kind;
  });
}
function replayQueue(root){
  const out=$('#replay-queue',root),report=session.report;
  if(!out||!report)return;
  const rows=filterRows(report);
  const limit=150;
  $('#replay-filter-count',root).textContent=rows.length+' reference'+(rows.length===1?'':'s')+' shown'+(rows.length>limit?' (first '+limit+' in table; full review exports)':'');
  if(!rows.length){out.innerHTML='<div class="replay-result-empty"><strong>No records in this view</strong><p class="note">Choose another filter to see more records. Prior review notes for now-absent references appear separately.</p></div>';return;}
  out.innerHTML='<div class="table-scroll" role="region" aria-label="Revision differences table" tabindex="0"><table class="replay-table"><thead><tr><th scope="col">Reference</th><th scope="col">Change</th><th scope="col">Prior revision</th><th scope="col">Revised file</th><th scope="col">Disposition</th></tr></thead><tbody>'+
    rows.slice(0,limit).map(r=>{
      const review=report.active.get(r.reference)||openReview(),stale=report.stale.has(r.reference);
      return '<tr><td><button type="button" class="row-title" data-replay="review" data-reference="'+esc(r.reference)+'">'+esc(r.reference)+'</button></td><td>'+tagged(r)+deltaMarkup(r)+'</td><td>'+detailValues(r.prior,2)+'</td><td>'+detailValues(r.revised,2)+'</td><td>'+
        (stale?'<span class="replay-tag replay-tag-ambiguous">Re-review</span>':r.kind==='unchanged'?'<span class="replay-empty-value">Not needed</span>':'<span class="replay-tag replay-dis-'+review.disposition+'">'+esc(dispositionLabels[review.disposition])+'</span>')+'</td></tr>';
    }).join('')+'</tbody></table></div>';
}
function detailsMarkup(report,r){
  const current=report.active.get(r.reference)||openReview(),stale=report.stale.get(r.reference);
  return '<section class="replay-details panel" aria-labelledby="replay-detail-title"><div class="panel-head"><div><h2 id="replay-detail-title" tabindex="-1">Review '+esc(r.reference)+'</h2><p class="note">'+esc(report.context.organization)+' · '+esc(report.context.period)+'</p></div>'+button('Close','close-review','ghost')+'</div><div class="panel-in"><div class="action-group replay-detail-tag">'+tagged(r)+deltaMarkup(r)+'</div>'+
    '<div class="split replay-revision-pair"><div><h3>Prior revision</h3>'+detailValues(r.prior)+'</div><div><h3>Revised file</h3>'+detailValues(r.revised)+'</div></div>'+
    (stale?'<div class="replay-warning"><strong>Re-review required.</strong> The data changed since the previous note. Previous disposition: '+esc(dispositionLabels[stale.disposition])+'.'+(stale.note?'<p>'+esc(stale.note)+'</p>':'')+'</div>':'')+
    (r.kind==='unchanged'?'<p class="note">This reference is unchanged between the files now shown. Active dispositions are only available for current exceptions.</p>':
    '<form id="replay-review-form"><label>Disposition<select name="disposition">'+options(dispositionLabels,current.disposition)+'</select></label><label>Review note<textarea name="note" maxlength="400" placeholder="Add a short, non-sensitive explanation or next step.">'+esc(current.note)+'</textarea></label><p class="note">A note is required to explain an exception or request follow-up.</p><div class="action-group"><button type="submit" class="btn primary">'+ic('check')+'Save review</button></div><p role="alert" id="replay-review-error" class="note"></p></form>')+
    '</div></section>';
}
function renderReview(root,focus=false){
  const out=$('#replay-detail',root),report=session.report;
  if(!out||!report)return;
  const r=report.rows.find(row=>row.reference===session.selection);
  out.innerHTML=r?detailsMarkup(report,r):'';
  if(r&&focus)$('#replay-detail-title',out)?.focus();
}
function summaryStat(label,n,tone,icon){
  return '<div class="replay-stat replay-stat-'+tone+'"><span>'+ic(icon)+esc(label)+'</span><strong>'+n+'</strong></div>';
}
function recoveryNotes(report){
  const current=report.rows.filter(x=>report.stale.has(x.reference));
  const currentRefs=new Set(current.map(x=>x.reference));
  const removed=[...report.stale].filter(([reference])=>!currentRefs.has(reference));
  if(!report.stale.size)return '';
  return '<aside class="replay-warning" aria-label="Re-review warning">'+ic('alert')+'<div><strong>'+report.stale.size+' prior review note'+(report.stale.size===1?' needs':'s need')+' re-review.</strong><p>Changed or now-absent references did not inherit their previous disposition. Inspect the Re-review filter and the export.</p>'+
    (removed.length?'<details><summary>'+removed.length+' previously reviewed reference'+(removed.length===1?' is':'s are')+' absent from both current inputs</summary><ul>'+removed.slice(0,30).map(([ref,r])=>'<li><strong>'+esc(ref)+'</strong> · '+esc(dispositionLabels[r.disposition])+': '+esc(r.note||'No note')+'</li>').join('')+'</ul>'+(removed.length>30?'<p>Showing the first 30. All are in the export.</p>':'')+'</details>':'')+'</div></aside>';
}
function hashes(report){
  if(!report.priorHash&&!report.revisedHash)return '<p class="note">File fingerprints are not available in this browser context.</p>';
  return '<details class="replay-fingerprints"><summary>Inspect file fingerprints</summary><p class="note">A SHA-256 digest identifies exact file bytes, not who issued the file, its accuracy, or regulatory authenticity. Exported with the review.</p><dl><dt>Prior</dt><dd>'+esc(report.priorHash||'Unavailable')+'</dd><dt>Revised</dt><dd>'+esc(report.revisedHash||'Unavailable')+'</dd></dl></details>';
}
function results(root){
  const node=$('#replay-results',root),report=session.report;
  if(!report){
    node.innerHTML='<section class="panel"><div class="replay-result-empty">'+ic('compare')+'<strong>No revision compared yet</strong><p class="note">Try the fictional case to see how a corrected report creates a review queue.</p></div></section>';
    return;
  }
  const n=counts(report);
  node.innerHTML='<section class="panel replay-case"><div class="panel-head"><div><div class="eyebrow">REVISION REPORT</div><h2>'+esc(report.context.organization)+'</h2><p class="note">'+esc(report.context.period)+' · '+esc(report.source)+' · '+report.rows.length+' distinct references</p></div><div class="page-actions">'+button('Export review CSV','export','secondary','download')+'</div></div>'+
    '<div class="panel-in"><div class="replay-stats">'+summaryStat('Exceptions',n.exceptions,'exception','alert')+summaryStat('Unreviewed',n.unreviewed,'open','list')+summaryStat('Follow-up',n.followup,'follow','missing')+summaryStat('Unchanged',n.unchanged,'same','check')+'</div>'+
    recoveryNotes(report)+hashes(report)+'</div></section>'+
    '<div class="replay-work"><section class="panel"><div class="panel-head"><div><h2>Review queue</h2><p class="note" id="replay-filter-count" aria-live="polite"></p></div></div><div class="filters replay-filter"><label>Find reference<div class="input-icon">'+ic('search')+'<input type="search" id="replay-query" placeholder="Reference" value="'+esc(session.query)+'"></div></label><label>Show<select id="replay-filter">'+
    options({exceptions:'All exceptions',unreviewed:'Unreviewed',followup:'Needs follow-up',rereview:'Re-review',added:'Added',removed:'Removed',amount:'Amount changed',currency:'Currency changed',ambiguous:'Ambiguous duplicate',unchanged:'Unchanged',all:'All references'},session.filter)+
    '</select></label></div><div id="replay-queue"></div></section>'+
    '<div id="replay-detail"></div></div>';
  replayQueue(root);renderReview(root);
}
export function renderReplay(container){
  container.innerHTML='<div class="replay" data-replay-root>'+
    '<header class="page-head"><div><div class="eyebrow">REVISION CONTROL</div><h1>Review Replay</h1><p class="subtitle">A report changed after you reviewed it. Find exactly which references moved, reopen the right work, and export what the reviewer needs to see.</p></div><div class="page-actions">'+button('Run fictional case','demo','primary','compare')+'</div></header>'+
    '<div class="replay-sequence" aria-label="Review steps"><span><b>1</b> Label the same close</span><span><b>2</b> Compare both versions</span><span><b>3</b> Review the changes</span></div>'+
    '<section class="panel"><div class="panel-head"><div><h2>Compare two revisions</h2><p class="note">Use the same organization, period and report scope for both files. TaxPulse cannot verify they belong together.</p></div></div>'+
    '<form id="replay-inputs" class="panel-in"><div class="form-grid replay-context"><label>Organization label<input name="organization" required maxlength="90" placeholder="Example: Cedar Finch" value="'+esc(session.organization)+'"></label><label>Period label<input name="period" required maxlength="50" placeholder="Example: November 2026" value="'+esc(session.period)+'"></label></div>'+
    '<div class="split replay-file-pair"><div class="compare-input"><label for="replay-prior">Prior revision · already reviewed</label><input type="file" id="replay-prior" accept=".csv,text/csv" required></div><div class="compare-input"><label for="replay-revised">Revised file · corrected version</label><input type="file" id="replay-revised" accept=".csv,text/csv" required></div></div>'+
    '<div class="action-group"><button class="btn primary" type="submit">'+ic('compare')+'Compare revisions</button></div><p class="note" id="replay-progress" role="status"></p><p id="replay-error" role="alert" class="note"></p><div id="replay-replace"></div></form>'+
    '<details class="panel-in replay-help"><summary>CSV format and fictional files</summary><p class="note">Use UTF-8 CSV with the columns <span class="code">reference,amount,currency</span> in that order. References match exactly, with case preserved. Record numbers count data records after the header, not lines. Each file can contain up to 10,000 data records, at most 2 MB. Currency labels are compared but not converted.</p><div class="action-group">'+button('Download prior example','sample-prior','secondary','download')+button('Download revised example','sample-revised','secondary','download')+'</div></details></section>'+
    '<div id="replay-feedback" class="note" role="status" aria-live="polite"></div><div id="replay-results"></div>'+
    '<p class="note replay-local">'+ic('lock')+' Use fictional or non-sensitive references only. Files and notes are processed in this page, not uploaded or written to browser storage. Export before reloading. Nothing here verifies eligibility, authorizes adjustments, calculates tax, or files anything.</p></div>';
  const root=$('[data-replay-root]',container);
  const inputs=$('#replay-inputs',root),progress=$('#replay-progress',root),error=$('#replay-error',root),feedback=$('#replay-feedback',root),replace=$('#replay-replace',root);
  let operation=0,pending=null;
  const closePending=()=>{pending=null;replace.innerHTML='';};
  const reallyRun=(args)=>{
    const {context,a,b,source}=args;
    const rows=compareRevisions(a.records,b.records);
    const {active,stale}=followRevisions(session.report,context,rows);
    session.report={context,source,rows,active,stale,priorHash:a.hash,revisedHash:b.hash};
    session.organization=context.organization;session.period=context.period;
    inputs.elements.organization.value=context.organization;inputs.elements.period.value=context.period;
    if(source==='Fictional case'){
      $('#replay-prior',root).value='';
      $('#replay-revised',root).value='';
    }
    session.filter='exceptions';session.query='';session.selection='';
    results(root);
    const n=counts(session.report);
    const description=rows.length?n.exceptions+' exceptions and '+n.unchanged+' unchanged.':'Neither input contains data records.';
    feedback.textContent=description+(n.rereview?' '+n.rereview+' previous reviews need re-review.':'');
    closePending();
  };
  const compareInputs=async ({context,prior,revised,source})=>{
    const cursor=++operation;
    error.textContent='';feedback.textContent='';closePending();
    progress.textContent='Reading and comparing files…';
    inputs.setAttribute('aria-busy','true');
    try{
      const [p,r]=await Promise.all([
        typeof prior==='string'?enc.encode(prior):prior.arrayBuffer(),
        typeof revised==='string'?enc.encode(revised):revised.arrayBuffer()
      ]);
      const [a,b]=await Promise.all([parseReplayBytes(p,'Prior revision'),parseReplayBytes(r,'Revised file')]);
      if(cursor!==operation||!root.isConnected)return;
      const old=session.report;
      if(old&&old.context.key!==context.key&&(old.active.size||old.stale.size)){
        pending={context,a,b,source};
        replace.innerHTML='<div class="replay-warning"><div><strong>Switch this review to a different organization or period?</strong><p>The current case has notes. Export the current review before replacing it.</p><div class="action-group">'+button('Replace and compare','confirm','primary')+button('Keep current review','cancel','secondary')+'</div></div></div>';
      }else reallyRun({context,a,b,source});
    }catch(e){
      if(cursor===operation&&root.isConnected)error.textContent=e.message||'Could not compare these files.';
    }finally{
      if(cursor===operation&&root.isConnected){
        progress.textContent='';
        inputs.removeAttribute('aria-busy');
      }
    }
  };
  root.addEventListener('submit',event=>{
    if(event.target.id==='replay-inputs'){
      event.preventDefault();
      const prior=$('#replay-prior',root).files[0],revised=$('#replay-revised',root).files[0];
      if(!prior||!revised)return;
      if(prior.size>maxBytes||revised.size>maxBytes){error.textContent='Each file must be at most 2 MB.';return;}
      try{
        const context=replayContext(inputs.elements.organization.value,inputs.elements.period.value);
        compareInputs({context,prior,revised,source:'Local files'});
      }catch(e){error.textContent=e.message;}
    }else if(event.target.id==='replay-review-form'){
      event.preventDefault();
      const fields=event.target.elements;
      try{
        applyReview(session.report,session.selection,fields.disposition.value,fields.note.value);
        feedback.textContent='Saved a session note for '+session.selection+'. Export it before reloading.';
        results(root);$('#replay-detail-title',root)?.focus();
      }catch(e){$('#replay-review-error',root).textContent=e.message;}
    }
  });
  root.addEventListener('input',event=>{
    const t=event.target;
    if(t.id==='replay-query'){session.query=t.value;replayQueue(root);}
    if(t.name==='organization'||t.name==='period'){
      session.organization=inputs.elements.organization.value;
      session.period=inputs.elements.period.value;
      closePending();
      if(progress.textContent){operation++;progress.textContent='';inputs.removeAttribute('aria-busy');}
    }
  });
  root.addEventListener('change',event=>{
    const t=event.target;
    if(t.id==='replay-filter'){session.filter=t.value;replayQueue(root);}
    if(t.id==='replay-prior'||t.id==='replay-revised'){
      operation++;closePending();error.textContent='';progress.textContent='';
      inputs.removeAttribute('aria-busy');
      if(session.report)feedback.textContent='Files changed. The review below still describes the previous comparison until you run Compare revisions.';
    }
  });
  root.addEventListener('click',event=>{
    const el=event.target.closest('[data-replay]');
    if(!el)return;
    const action=el.dataset.replay;
    if(action==='demo'){
      compareInputs({context:replayContext(replayDemo.organization,replayDemo.period),prior:replayDemo.prior,revised:replayDemo.revised,source:'Fictional case'});
    }else if(action==='sample-prior'||action==='sample-revised'){
      const side=action==='sample-prior'?'prior':'revised';
      blobDownload(replayDemo[side],'taxpulse-replay-'+side+'-example.csv');
    }else if(action==='confirm'&&pending){
      reallyRun(pending);
    }else if(action==='cancel'){
      closePending();feedback.textContent='Kept the current review.';$('#replay-feedback',root).scrollIntoView({block:'nearest'});
    }else if(action==='review'&&session.report){
      session.selection=el.dataset.reference;renderReview(root,true);
    }else if(action==='close-review'){
      const previous=session.selection;
      session.selection='';renderReview(root);
      const matching=[...root.querySelectorAll('[data-reference]')].find(e=>e.dataset.reference===previous);
      (matching||$('#replay-filter',root))?.focus();
    }else if(action==='export'&&session.report){
      blobDownload(replayCsv(session.report),'taxpulse-review-replay-'+localDate()+'.csv');
    }
  });
  results(root);
}
