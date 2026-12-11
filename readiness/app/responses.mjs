import {readCsv} from './payouts.mjs';
import {csv,localDate} from './model.mjs';
const columns=['reference','status','reason'];
const names=new Map([['accepted','Accepted'],['rejected','Rejected'],['query','Query'],['conditional','Conditional'],['pending','Pending']]);
const order={Duplicate:0,Rejected:1,Unmapped:2,Query:3,Conditional:4,Pending:5,Accepted:6};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const responseExample=columns.join(',')+'\nIR-101,rejected,Reference already used in source system\nIR-102,accepted,Fictional receipt\nIR-103,query,Please check purchase order\nIR-104,conditional,Confirm reference with billing\nIR-105,accepted,Fictional receipt one\nIR-105,rejected,Later response supplied without sequence\nIR-106,R42,Example raw code with no mapping\nIR-107,pending,Waiting for source response\n';
export function parseResponses(text){
 const rows=readCsv(text,columns).map(({fields,line})=>{
   const [reference,status,reason]=fields.map(x=>x.trim());
   if(!reference||reference.length>100||/[\u0000-\u001f]/.test(reference))throw Error('Line '+line+': enter a one-line reference of 1–100 characters.');
   if(!status||status.length>60||/[\u0000-\u001f]/.test(status))throw Error('Line '+line+': enter the source status.');
   return {reference,status,reason,line,outcome:names.get(status.toLowerCase())??'Unmapped'};
 });
 const counts=new Map();
 for(const row of rows)counts.set(row.reference,(counts.get(row.reference)||0)+1);
 return rows.map(r=>({...r,queue:counts.get(r.reference)>1?'Duplicate':r.outcome})).sort((a,b)=>order[a.queue]-order[b.queue]||a.reference.localeCompare(b.reference)||a.line-b.line);
}
export function responseExport(rows,notes=new Map()){
 return csv([['Reference','Status as supplied','Normalized status','Review queue','Supplied reason','Source CSV line','Review note'],
   ...rows.map(r=>[r.reference,r.status,r.outcome,r.queue,r.reason,r.line,notes.get(r.line)||''])]);
}
let state={rows:null,label:'',notes:new Map(),query:'',filter:'attention'}, generation=0;
function download(text,name){
 const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function renderResponses(root){
 root.innerHTML='<header class="page-head"><div><p class="eyebrow">EXCEPTION TRIAGE</p><h1>Invoice Response Inbox</h1><p class="subtitle">Sort a supplied invoice response list by what needs attention. A response in your file is not proof of current authority status.</p></div></header>'+
 '<section class="panel"><div class="panel-head"><div><h2>Open a normalized CSV</h2><p class="note">No portal access. Working files and notes stay in this page; export before reloading.</p></div></div>'+
 '<div class="panel-in"><div class="page-actions"><label>Response CSV <input id="response-file" type="file" accept=".csv,text/csv"></label><button class="btn secondary" type="button" id="response-example">Try fictional example</button><button class="btn secondary" type="button" id="response-template">Download CSV example</button></div>'+
 '<details><summary>CSV fields and status labels</summary><p class="note"><code>reference,status,reason</code>. Known labels: accepted, rejected, query, conditional, pending. Unmapped raw statuses and duplicate references always require review. No status ordering is assumed.</p></details>'+
 '<p class="notice danger" id="response-error" role="alert" hidden></p></div></section>'+
 '<section class="panel"><div class="panel-head"><div><h2>Response queue</h2><p class="note" id="response-summary" aria-live="polite"></p></div><button class="btn secondary" type="button" id="response-export">Export review CSV</button></div>'+
 '<div class="filters"><label>Search<input type="search" id="response-search" placeholder="Reference or reason"></label><label>View<select id="response-filter"><option value="attention">Needs attention</option><option value="all">All responses</option><option value="accepted">Accepted in supplied file</option></select></label></div><div id="response-results"></div></section>';
 const q=s=>root.querySelector(s);
 const file=q('#response-file'),search=q('#response-search'),filter=q('#response-filter'),out=q('#response-results'),error=q('#response-error');
 search.value=state.query;filter.value=state.filter;
 function show(){
   const rows=state.rows||[];
   q('#response-export').disabled=!rows.length;
   const n=rows.filter(r=>r.queue!=='Accepted').length;
   q('#response-summary').textContent=state.rows?state.label+' · '+n+' need attention · '+(rows.length-n)+' accepted in file':'No response file opened.';
   const query=state.query.trim().toLowerCase();
   const filtered=rows.filter(r=>(state.filter==='all'||(state.filter==='accepted')===(r.queue==='Accepted'))&&(!query||[r.reference,r.reason,r.status].join(' ').toLowerCase().includes(query)));
   out.innerHTML=filtered.length?'<div class="table-scroll" role="region" aria-label="Invoice response queue" tabindex="0"><table><thead><tr><th scope="col">Reference</th><th scope="col">Queue</th><th scope="col">Supplied status / reason</th><th scope="col">Review note</th></tr></thead><tbody>'+
    filtered.slice(0,150).map(r=>'<tr><td><strong>'+esc(r.reference)+'</strong><small class="cell-sub">Source line '+r.line+'</small></td><td><span class="pill '+(r.queue==='Accepted'?'ready':'warning')+'">'+esc(r.queue)+'</span></td><td><strong>'+esc(r.status)+'</strong><span class="cell-sub">'+esc(r.reason||'No reason supplied')+'</span></td><td><input aria-label="Review note for '+esc(r.reference)+' line '+r.line+'" type="text" maxlength="300" data-note="'+r.line+'" value="'+esc(state.notes.get(r.line)||'')+'" placeholder="Non-sensitive note"></td></tr>').join('')+
    '</tbody></table></div>'+(filtered.length>150?'<p class="panel-in note">Showing the first 150. Search to find more. Export covers all rows.</p>':''):'<p class="panel-in note">'+(state.rows?'No rows match this view.':'Use a redacted CSV or try the fictional example.')+'</p>';
 }
 function importText(raw,label){
   const rows=parseResponses(raw);
   state={rows,label,notes:new Map(),query:'',filter:'attention'};search.value='';filter.value='attention';error.hidden=true;show();
 }
 q('#response-example').addEventListener('click',()=>{generation++;file.value='';importText(responseExample,'Fictional example');});
 q('#response-template').addEventListener('click',()=>download(responseExample,'taxpulse-response-example.csv'));
 q('#response-export').addEventListener('click',()=>{if(state.rows?.length)download(responseExport(state.rows,state.notes),'taxpulse-response-review-'+localDate()+'.csv');});
 file.addEventListener('change',async()=>{
   const selected=file.files?.[0];if(!selected)return;
   const version=++generation;error.hidden=true;
   try{
     if(selected.size>2_000_000)throw Error('Use a CSV under 2 MB.');
     const bytes=await selected.arrayBuffer();if(version!==generation||!file.isConnected)return;
     importText(new TextDecoder('utf-8',{fatal:true}).decode(bytes),selected.name);
   }catch(e){if(version===generation&&file.isConnected){error.textContent=e.message+' The previous results were not changed.';error.hidden=false;}}
 });
 search.addEventListener('input',()=>{state.query=search.value;show();});
 filter.addEventListener('change',()=>{state.filter=filter.value;show();});
 out.addEventListener('input',e=>{const line=Number(e.target.dataset.note);if(Number.isSafeInteger(line)&&line>0)state.notes.set(line,e.target.value.slice(0,300));});
 show();
}
