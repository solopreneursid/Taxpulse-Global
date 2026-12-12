import {KEY, TYPES, STATUSES, STATUS_TEXT, empty, demo, localDate, daysUntil, readiness, summary, selectObligations, handoffRows, csv, parseRecords, compare, demoCsv, exceptionRows} from './model.mjs';
import {createWorkspaceStore} from './workspace-store.mjs';
import {MAX_ENCRYPTED_BACKUP, inspectBackup, openWorkspace, sealWorkspace} from './workspace-backup.mjs';
import {renderReplay} from './replay.mjs';
import {renderPayouts} from './payouts.mjs';
import {renderUseCases} from './use-cases.mjs';
import {renderRollover} from './rollover.mjs';
import {renderResponses} from './responses.mjs';
import {renderBulk,closeBulk} from './bulk-ui.mjs';
import {renderGST,closeGST} from './gst-ui.mjs';
import {renderCountries,renderCountry,closeCountry} from './country-ui.mjs';
import {countryCards,reviewCards,COUNTRY_CATALOG,byRoute,countryOf,countryDisplay,countryStage} from './country-packs.mjs';
import {installReleaseGuard,workspaceStage} from './workspace-release.mjs';
import {ALL,OTHER,SCOPE_KEY,cleanScope,scopeLabel,scopeOptions,withinScope,scopedWorkspace,checklistFor} from './workspace-scope.mjs';
const $=(sel,base=document)=>base.querySelector(sel);
const content=$('#content'), modal=$('#modal'), modeBadge=$('#mode-badge'), warn=$('#storage-warning');
installReleaseGuard(document);
const names={overview:'Overview',obligations:'Obligations',organizations:'Organizations',compare:'Compare records',bulk:'Bulk CSV',gst:'India GST Review',countries:'Country review',...Object.fromEntries(reviewCards.filter(p=>p.id!=='in').map(p=>[p.route,countryDisplay(p)+' review'])),replay:'Review Replay',payouts:'Payout Explainer',responses:'Response Inbox','use-cases':'Use-case Lab',rollover:'Close Rollover',handoff:'Handoff',data:'Workspace data'};
const esc=x=>String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const ic=(id)=>'<svg class="icon" aria-hidden="true"><use href="#i-'+id+'"></use></svg>';
const btn=(text,action,cls='secondary',icon='',attr='')=>'<button type="button" class="btn '+cls+'" data-action="'+action+'" '+attr+'>'+ (icon?ic(icon):'')+esc(text)+'</button>';
const link=(text,to,cls='ghost',icon='')=>'<a class="btn '+cls+'" href="#'+to+'">'+(icon?ic(icon):'')+esc(text)+'</a>';
const card=(head,description,body,side='')=>'<section class="panel"><div class="panel-head"><div><h2>'+esc(head)+'</h2>'+(description?'<p class="note">'+esc(description)+'</p>':'')+'</div>'+side+'</div>'+body+'</section>';
const page=(label,title,desc,actions='')=>'<header class="page-head no-print"><div><div class="eyebrow">'+esc(label)+'</div><h1>'+esc(title)+'</h1><p class="subtitle">'+esc(desc)+'</p></div>'+(actions?'<div class="page-actions">'+actions+'</div>':'')+'</header>';
const blank=(icon,title,desc,action='')=>'<div class="empty">'+ic(icon)+'<strong>'+esc(title)+'</strong><p>'+esc(desc)+'</p>'+action+'</div>';
const id=()=>globalThis.crypto?.randomUUID?.()||'r'+Date.now().toString(36)+Math.random().toString(36).slice(2);
const idAttr=(value)=>'data-id="'+esc(value)+'"';
const dateFmt=new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const day=(s)=>dateFmt.format(new Date(s+'T00:00:00Z'));
const dueDescription=(due)=>{const n=daysUntil(due);return n===0?'Today':n<0?Math.abs(n)+' day'+(n===-1?'':'s')+' overdue':n===1?'Tomorrow':'In '+n+' days';};
const status=(s)=>'<span class="pill '+s+'">'+STATUS_TEXT[s]+'</span>';
let view='overview', timer, closeFocus, draft, compareRun=0, importRun=0, modalBusy=false;
let filters={query:'',entity:'',status:'',window:'',missing:false};
let handoffEntity='',compareData=null,compareSource='',showMatches=false;
const workspaceStore=createWorkspaceStore(()=>localStorage,()=>navigator.locks);
const initial=workspaceStore.load();
let state=initial.state, storageIssue=initial.issue;
async function persist(next,options){
  state=await workspaceStore.save(next,options);
  storageIssue='';
  updateMode();
}
window.addEventListener('storage',event=>{
  if(event.key!==KEY&&event.key!==null)return;
  if(workspaceStore.changedExternally(event.newValue)){
    storageIssue='Your workspace changed in another tab. Reload before editing to avoid overwriting it.';
    updateMode();
  }
});
const isCountry=route=>Object.hasOwn(byRoute,route)&&route!=='gst';
const countryPicker=$('#workspace-country');
const workspacePages=new Set(['overview','obligations','organizations','handoff','rollover','countries']);
let activeScope=ALL;
try{activeScope=cleanScope(localStorage.getItem(SCOPE_KEY));}catch{}
const scoped=()=>scopedWorkspace(state,activeScope);
const pack=()=>COUNTRY_CATALOG[activeScope];
const scopeBadge=()=>activeScope===ALL?'All countries':scopeLabel(activeScope);
function alignScopeFilters(){
  const visible=scoped().entities;
  if(!visible.some(e=>e.id===filters.entity))filters.entity='';
  if(!visible.some(e=>e.id===handoffEntity))handoffEntity='';
}
countryPicker.innerHTML=opts(scopeOptions(),activeScope);
countryPicker.addEventListener('change',()=>{
  activeScope=cleanScope(countryPicker.value);
  try{localStorage.setItem(SCOPE_KEY,activeScope);}catch{}
  alignScopeFilters();
  if(workspacePages.has(view))render();
});
function updateMode(){
  const localFlow=view==='bulk'||view==='gst'||isCountry(view);
  modeBadge.textContent=localFlow?'Local file processing':state.mode==='demo'?'Fictional workspace':'Browser workspace';
  modeBadge.classList.toggle('saved',localFlow||state.mode!=='demo');
  warn.hidden=!storageIssue;
  warn.textContent=storageIssue;
  $('#today').textContent=day(localDate());
}
function say(msg){
  const el=$('#toast');el.textContent=msg;
  clearTimeout(timer);timer=setTimeout(()=>{el.textContent='';},4300);
}
function onHash(){
  const prior=view;
  const next=location.hash.slice(1);
  if(prior==='data'&&next!=='data')importRun++;
  if(view==='bulk'&&next!=='bulk')closeBulk();
  if(view==='gst'&&next!=='gst')closeGST();
  if(isCountry(view)&&next!==view)closeCountry();
  view=Object.hasOwn(names,next)?next:'overview';
  for(const a of document.querySelectorAll('[data-nav]')){
    if(a.dataset.nav===view||(a.dataset.nav==='countries'&&Object.hasOwn(byRoute,view)))a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  $('#crumb').textContent=names[view];
  const label=names[view];
  document.title='TaxPulse Global | '+label;
  render();
  if(prior!==view)window.scrollTo(0,0);
}
const railToggle=$('#rail-toggle'), railNavigation=$('#rail-navigation'), rail=$('.side');
function setRailOpen(open, options={}){
  rail.classList.toggle('rail-open',open);
  railToggle.setAttribute('aria-expanded',String(open));
  if(options.focusToggle)railToggle.focus();
}
railToggle.addEventListener('click',()=>setRailOpen(railToggle.getAttribute('aria-expanded')!=='true'));
rail.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&railToggle.getAttribute('aria-expanded')==='true'){
    e.preventDefault();
    setRailOpen(false,{focusToggle:true});
  }
});
railNavigation.addEventListener('click',e=>{
  if(railToggle.getAttribute('aria-expanded')==='true'&&e.target.closest('a[href]')){
    setRailOpen(false);
    $('#main').focus({preventScroll:true});
  }
});
window.addEventListener('hashchange',()=>{
  setRailOpen(false);
  onHash();
});
$('.skip').addEventListener('click',event=>{
  event.preventDefault();
  $('#main').focus();
});
function go(next){
  if(location.hash==='#'+next)onHash();
  else location.hash=next;
}
const routeFamily = route => route==='overview'?'overview':
 ['obligations','organizations','rollover'].includes(route)?'plan':
 ['handoff','data'].includes(route)?'deliver':'review';
function render(){
  content.dataset.family=routeFamily(view);
  content.dataset.page=view;
  updateMode();alignScopeFilters();
  if(view==='overview')overview();
  else if(view==='obligations')obligations();
  else if(view==='organizations')organizations();
  else if(view==='compare')comparePage();
  else if(view==='bulk')renderBulk(content);
  else if(view==='gst')renderGST(content);
  else if(view==='countries')renderCountries(content,activeScope);
  else if(isCountry(view))renderCountry(content,byRoute[view].id);
  else if(view==='replay')renderReplay(content);
  else if(view==='payouts')renderPayouts(content);
  else if(view==='responses')renderResponses(content);
  else if(view==='use-cases')renderUseCases(content);
  else if(view==='rollover')renderRollover(content,{getState:()=>state,getOrganizations:()=>scoped().entities,scopeName:scopeBadge(),save:persist,go,makeId:id,notify:say});
  else if(view==='handoff')handoff();
  else dataPage();
}
function flow(to,icon,title,desc){
  return '<a class="flow-step" href="#'+to+'"><span class="flow-icon">'+ic(icon)+'</span><span><span class="flow-name">'+esc(title)+'</span><span class="flow-copy">'+esc(desc)+'</span></span></a>';
}
function metric(label,n,caption,icon,filter,tone=''){
  return '<button class="stat-card" type="button" data-action="metric" data-filter="'+filter+'"><div class="stat-head">'+esc(label)+'<span class="stat-ic '+tone+'">'+ic(icon)+'</span></div><strong>'+n+'</strong><span class="stat-caption">'+esc(caption)+'</span></button>';
}
function overview(){
  const records=scoped(),s=summary(records);
  const active=selectObligations(records).filter(o=>o.status!=='closed');
  const rows=active.slice(0,5);
  const first=!state.entities.length&&!storageIssue;
  const action=first?btn('Add organization','new-organization','primary','plus'):btn('Add obligation','new-obligation','primary','plus');
  const notice=state.mode==='demo'?'<div class="notice demo-notice">'+ic('alert')+'<p><strong>Fictional workspace.</strong> Start blank before working with your own records.</p>'+btn('Start blank','blank','secondary')+'</div>':
    first?'<div class="notice demo-notice">'+ic('folder')+'<p><strong>Your workspace is empty.</strong> Add an organization to start, or explore separately with fictional data.</p>'+btn('Load fictional data','demo-reset','secondary')+'</div>':'';
  const workshop='<section class="review-tools-panel" aria-labelledby="overview-workshop"><div><span class="eyebrow">REVIEW TOOLS</span><h2 id="overview-workshop">Work with your records</h2></div>'+link('Explore use cases','use-cases','secondary','lab')+'<nav class="flow-strip" aria-label="Review tool shortcuts">'+flow('countries','book','Country review','Choose a country-specific file review.')+flow('replay','replay','Review Replay','Find what changed after review.')+flow('payouts','payout','Payout Explainer','Break down a deposit difference.')+flow('bulk','data','Bulk CSV','Map and reconcile large exports.')+flow('responses','alert','Response Inbox','Review rejected or unclear responses.')+'</nav></section>';
  const queue=scopeBadge()+' · Showing '+rows.length+' of '+active.length+' active obligation'+(active.length===1?'':'s')+', soonest due first.';
  const countryBanner='<div class="notice country-scope-bar"><div><strong>'+esc(scopeBadge())+'</strong><span> '+(pack()?'Review tools for '+esc(pack().country)+'. Workspace records follow the country view.':activeScope===OTHER?'Track any jurisdiction without enabling a local tax workflow.':'One view for every organization.')+'</span></div>'+(pack()?link(pack().title,pack().route,'secondary','book'):'')+'</div>';
  content.innerHTML='<div class="dashboard"><div class="hero-intro">'+page('HQVENTURES · TAXPULSE GLOBAL','Tax readiness','See what’s due, check your records and prepare a review packet for your accountant.',action+link('Explore review tools','countries','secondary','book'))+'</div><div class="context-strip">'+countryBanner+notice+'</div>'+
    '<div class="stat-grid" aria-label="Work summary">'+metric('Due in 30 days',s.due,'Open obligations','date','due')+
    metric('Overdue',s.overdue,'Past their due date','alert','overdue','alert')+
    metric('Ready',s.ready,'Ready for handoff','check','ready','ready')+
    metric('Missing evidence',s.missing,'Required items missing','missing','missing','missing')+'</div>'+
    '<div class="dashboard-queue">'+card('Work queue',queue,table(rows,'No active obligations','Add an organization and obligation to start your review.'),link('All obligations','obligations','secondary'))+'</div>'+
    workshop+'</div>';
}
function cellDate(o,days){
  let cls='',label='Closed';
  if(o.status!=='closed'){
    cls=days<0?'due-over':days===0?'due-today':'';
    label=dueDescription(o.due);
  }
  return '<td role="cell" class="due-date" data-label="Due date"><span class="'+cls+'">'+esc(day(o.due))+'</span><span class="cell-sub">'+esc(label)+'</span></td>';
}
function table(rows,emptyTitle,emptyBody){
  if(!rows.length)return blank('list',emptyTitle,emptyBody);
  return '<div class="table-scroll" role="region" aria-label="Obligations table" tabindex="0"><table class="obligations-table" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Obligation</th><th role="columnheader" scope="col">Organization</th><th role="columnheader" scope="col">Due date</th><th role="columnheader" scope="col">Evidence</th><th role="columnheader" scope="col">Status</th><th role="columnheader" scope="col">Owner</th></tr></thead><tbody role="rowgroup">'+
    rows.map(o=>{const e=state.entities.find(e=>e.id===o.entityId),r=readiness(o),p=r.required?Math.round(r.done*100/r.required):0;return '<tr role="row"><td role="cell" data-label="Obligation"><button type="button" class="row-title" data-action="edit-obligation" '+idAttr(o.id)+'>'+esc(o.title)+'</button><span class="cell-sub">'+esc(o.type)+' · '+esc(o.period)+'</span></td><td role="cell" data-label="Organization">'+esc(e.name)+'<span class="cell-sub">'+esc(e.jurisdiction)+'</span></td>'+
      cellDate(o,daysUntil(o.due))+'<td role="cell" data-label="Evidence"><span class="meta-count">'+r.done+' / '+r.required+'</span><span class="cell-sub">'+(r.required?'Required checked':'No requirement')+'</span><div class="meter '+(r.ready?'full':'')+'" aria-hidden="true"><span style="width:'+p+'%"></span></div></td><td role="cell" data-label="Status">'+status(o.status)+'</td><td role="cell" data-label="Owner">'+esc(o.owner||'Unassigned')+'</td></tr>';}).join('')+'</tbody></table></div>';
}
function opts(items,sel,placeholder){
  return (placeholder!==undefined?'<option value="">'+esc(placeholder)+'</option>':'')+items.map(item=>{
    const [val,label]=Array.isArray(item)?item:[item,item];
    return '<option value="'+esc(val)+'"'+(val===sel?' selected':'')+'>'+esc(label)+'</option>';
  }).join('');
}
const orgOptions=()=>scoped().entities.map(e=>[e.id,e.name+' · '+e.jurisdiction]);
function filtered(){
  let rows=selectObligations(scoped(),filters);
  if(filters.missing)rows=rows.filter(o=>o.status!=='closed'&&readiness(o).missing.length);
  return rows;
}
function obligations(){
  const filtersHtml='<div class="filters"><label>Search obligations<div class="input-icon">'+ic('search')+'<input type="search" id="search" value="'+esc(filters.query)+'" placeholder="Name, owner, period…"></div></label><label>Organization<select id="entity-filter">'+opts(orgOptions(),filters.entity,'All organizations')+'</select></label><label>Status<select id="status-filter">'+opts(STATUSES.map(s=>[s,STATUS_TEXT[s]]),filters.status,'All statuses')+'</select></label><label>Due window<select id="window-filter">'+opts([['overdue','Overdue'],['upcoming','Next 30 days'],['missing','Missing evidence']],filters.missing?'missing':filters.window,'All dates')+'</select></label>'+btn('Clear filters','clear-filters','ghost')+'</div>';
  content.innerHTML=page('WORK ITEMS','Obligations','Track filing or review work, reference your evidence, and mark a packet ready. Enter dates from a source you’ve confirmed.',btn('Add obligation','new-obligation','primary','plus'))+
    '<section class="panel"><div class="panel-head"><div><h2>Obligation list</h2><p class="note" id="filter-count" aria-live="polite"></p></div></div>'+filtersHtml+'<div id="filtered-list"></div></section>';
  renderFiltered();
}
function renderFiltered(){
  const rows=filtered();
  const total=scoped().obligations.length;
  $('#filter-count').textContent=scopeBadge()+' · '+rows.length+' of '+total+' shown';
  $('#filtered-list').innerHTML=table(rows,'No matching obligations',total?'Clear or change the filters.':activeScope===ALL?'Add an organization and obligation to build a work queue.':'This country view has no obligations. Switch to All countries or add work here.');
}
function organizations(){
  const records=scoped();
  const rows=records.entities.map(e=>{
    const market=countryOf(e);
    const total=records.obligations.filter(o=>o.entityId===e.id).length;
    const initials=e.name.trim().split(/\s+/u).slice(0,2).map(word=>Array.from(word)[0]).join('').toLocaleUpperCase();
    return '<li class="item-row org-tile"><div class="org-identity"><span class="org-monogram" aria-hidden="true">'+esc(initials)+'</span><span class="org-location">'+esc(e.jurisdiction)+'</span></div><div><h3>'+esc(e.name)+'</h3><p>'+total+' obligation'+(total===1?'':'s')+' · '+esc(workspaceStage(countryStage(market)))+'</p></div><div class="page-actions">'+
      (market?link(market.market?market.market+' review':'Country review',market.route,'ghost','book'):'')+
      btn('Edit','edit-organization','secondary','',idAttr(e.id))+'</div></li>';
  });
  content.innerHTML=page('CLIENTS & BUSINESSES','Organizations','Use labels for your clients or businesses. Jurisdictions organize work; they never turn on tax rules.',btn('Add organization','new-organization','primary','plus'))+
    card('Organization list',scopeBadge()+' · Select a name when creating an obligation.',rows.length?'<ul class="item-list org-grid">'+rows.join('')+'</ul>':blank('build','No organizations yet','Add a non-sensitive label to start building your queue.',btn('Add organization','new-organization','secondary','plus')));
}
function comparePage(){
  const examples='<details class="panel-in"><summary>CSV format and examples</summary><p class="note">Headers in order: <span class="code">reference,amount,currency</span>. Use a plain decimal and three-letter currency label. References are exact and case-sensitive after trimming; duplicates are flagged, not auto-matched. Record numbers count data records after the header (not physical lines). Each file: up to 10,000 rows, under 2 MB.</p><div class="action-group">'+btn('Download example A','sample-a','secondary','download')+btn('Download example B','sample-b','secondary','download')+'</div></details>';
  content.innerHTML=page('DATA QUALITY','Compare records','Find differences between two lists without sending either one to a server. This is a record check, not a tax or eligibility decision.',link('Use Bulk CSV','bulk','secondary','data'))+
    card('Choose two CSV files','Use extracts with fictional or non-sensitive references only.',
    '<form id="compare-form" class="panel-in"><div class="split"><div class="compare-input"><label for="file-a">A · Books or list one</label><input id="file-a" type="file" accept=".csv,text/csv" required></div><div class="compare-input"><label for="file-b">B · Evidence or list two</label><input id="file-b" type="file" accept=".csv,text/csv" required></div></div><div class="action-group"><button class="btn primary" type="submit">'+ic('compare')+'Compare records</button>'+btn('Try fictional example','compare-demo','secondary')+'</div><p class="note" id="compare-error" role="alert"></p></form>'+examples)+
    '<div id="compare-output"></div>';
  compareOutput();
}
function compareOutput(){
  const output=$('#compare-output');
  if(!output)return;
  if(!compareData){output.innerHTML=card('Comparison results','',blank('compare','No comparison run','Choose two CSV files or try the fictional example.'));return;}
  const all=compareData, visible=showMatches?all:all.filter(x=>x.type!=='Match');
  const count=all.length-all.filter(x=>x.type==='Match').length;
  const formatted=ar=>ar.map(r=>r.amount+' '+r.currency+' (record '+r.record+')').join(' | ');
  const data=visible.length?
    '<div class="table-scroll" role="region" aria-label="Comparison table" tabindex="0"><table><thead><tr><th scope="col">Reference</th><th scope="col">Result</th><th scope="col">A values</th><th scope="col">B values</th></tr></thead><tbody>'+
    visible.slice(0,250).map(row=>'<tr><td><strong>'+esc(row.reference)+'</strong></td><td><span class="pill '+(row.type==='Match'?'ready':row.type==='Duplicate reference'?'warning':'negative')+'">'+esc(row.type)+'</span></td><td>'+esc(formatted(row.left)||'—')+'</td><td>'+esc(formatted(row.right)||'—')+'</td></tr>').join('')+'</tbody></table></div>'
    :blank('check','No exceptions to show','Matching references have the same currency label and amount.');
  const controls='<div class="panel-in"><label class="checkbox-line"><input id="show-matches" type="checkbox" '+(showMatches?'checked':'')+'> Include matching references</label>'+
    (visible.length>250?'<p class="note">Showing the first 250 results; the export includes all exceptions.</p>':'')+'</div>';
  output.innerHTML=card('Comparison results',compareSource+' · '+count+' exception'+(count===1?'':'s')+' · '+(all.length-count)+' exact '+(all.length-count===1?'match':'matches'),controls+data,
    btn('Export exceptions','compare-export','secondary','download',count?'':'disabled'));
}
const handoffSelection=()=>{
  const records=scoped(),org=records.entities.find(e=>e.id===handoffEntity);
  return {records,org,rows:selectObligations(records,{entity:org?.id||''})};
};
function handoff(){
  const {org,rows}=handoffSelection();
  if(!org)handoffEntity='';
  const label=(org?org.name+' | ':'')+scopeBadge();
  const modes=state.mode==='demo'?'Fictional sample dates and evidence.':'Dates and evidence are entered by the workspace owner.';
  const scope='<div class="filters no-print handoff-scope"><label>Organization<select id="handoff-filter">'+opts(orgOptions(),handoffEntity,'All organizations')+'</select></label></div>';
  const article=rows.map(o=>{
    const e=state.entities.find(e=>e.id===o.entityId),r=readiness(o);
    const fields=[['Organization',e.name+' · '+e.jurisdiction],['Period',o.period],['User-entered due',day(o.due)],['Deadline source',o.source||'Not provided'],['Owner',o.owner||'Unassigned'],['Evidence',r.required?r.done+' of '+r.required+' required checked':'No required items configured'],
      ['Missing evidence',r.required?(r.missing.join(', ')||'None in checklist'):'Cannot assess'],
      ['Evidence references',o.evidence.filter(x=>x.reference).map(x=>x.label+': '+x.reference).join('\n')||'None recorded'],['Notes',o.notes||'None']];
    return '<article class="export-card"><h3>'+esc(o.title)+' '+status(o.status)+'</h3><dl>'+fields.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl></article>';
  }).join('');
  content.innerHTML=page('REVIEW PACKET','Accountant handoff','Bundle deadlines, ownership, missing items and evidence references into one packet. Print to PDF or export a CSV to share yourself.',
      btn('Print / save PDF','print','secondary','print',rows.length?'':'disabled')+btn('Export CSV','handoff-export','primary','download',rows.length?'':'disabled'))+
    '<ol class="workflow-steps no-print" aria-label="Handoff steps"><li><b>01</b> Select scope</li><li><b>02</b> Check the packet</li><li><b>03</b> Export to share</li></ol>'+
    '<section class="panel"><div class="panel-head no-print"><div><h2>Packet preview</h2><p class="note">'+rows.length+' obligation'+(rows.length===1?'':'s')+' included. Export contains all items in this scope.</p></div></div>'+scope+
    '<div class="export-sheet"><header class="print-brand"><h1>TaxPulse · Accountant handoff</h1><p>'+esc(label)+' | '+esc(day(localDate()))+'</p></header><p class="note">'+esc(modes)+' This packet is for review, not a filing or proof of compliance.</p>'+
    (rows.length?article:blank('folder','Nothing to hand over yet','Add and review some obligations, then return here.'))+'</div></section>';
}
function dataPage(){
  const contentRows=[
    ['Download encrypted backup','Protect this workspace copy with your own passphrase. TaxPulse cannot recover a lost passphrase.',btn('Create encrypted backup','backup-export','primary','download')],
    ['Restore backup','Open an encrypted .taxpulse backup or a legacy JSON backup. Review what will be replaced before confirming.','<label>Choose backup file<input type="file" id="backup-file" accept=".taxpulse,.json,application/json"></label>'],
    ['Fictional workspace','Replace current records with example data to explore the workflow.',btn('Load fictional data','demo-reset','secondary')],
    ['Blank workspace','Remove all local organization records and obligations and start again.',btn('Start blank','blank','secondary')]
  ];
  if(workspaceStore.protectedCopy)contentRows.unshift(['Unreadable saved workspace','The existing copy was preserved. This raw download is not encrypted.',btn('Download raw copy','raw-backup','secondary','download')]);
  content.innerHTML=page('STORAGE & PORTABILITY','Workspace data','Back up organizations, obligations and checklists before switching devices or clearing browser data.')+
    card('Your local workspace','Backups do not include imported files or temporary review results. Export those separately before leaving a review.',
      '<ul class="item-list">'+contentRows.map(([title,desc,action])=>'<li class="item-row"><div><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p></div>'+action+'</li>').join('')+'</ul><p id="backup-error" role="alert" class="note"></p>')+
    '<div class="notice">'+ic('lock')+'<span>The downloaded .taxpulse file is encrypted. Your working copy in this browser and CSV exports are not. Do not enter taxpayer identifiers, bank details or private document links.</span></div>';
}
function backupDialog(kind,backup){
  const exporting=kind==='backup-export';
  draft={kind,backup};
  openModal('<form id="backup-form">'+modalHead(exporting?'Create encrypted backup':'Unlock encrypted backup')+
    '<div class="modal-body"><p class="note">'+(exporting?'Use a unique passphrase of at least 16 characters and keep it somewhere safe. It is not saved by TaxPulse.':'The passphrase only unlocks the file. Nothing changes until you confirm the restore.')+
    '</p><label>Backup passphrase<input name="passphrase" type="password" autocomplete="'+(exporting?'new':'current')+'-password" maxlength="256" required></label>'+
    (exporting?'<label>Confirm passphrase<input name="confirmation" type="password" autocomplete="new-password" maxlength="256" required></label>':'')+
    '<p id="form-error" role="alert" class="note"></p></div>'+modalFoot(exporting?'Download backup':'Unlock backup')+'</form>');
}
function reviewRestore(next){
  confirmBox('Restore this backup?',next.entities.length+' organizations and '+next.obligations.length+' obligations will replace the current workspace. Cancel if you still need to back up this browser.','Restore backup',async()=>{
    await persistReset(next,'Workspace restored.');
    handoffEntity='';filters={query:'',entity:'',status:'',window:'',missing:false};
  });
}
function openModal(html){
  if(!modal.open)closeFocus=document.activeElement;
  modal.innerHTML=html;
  if(!modal.open)modal.showModal();
}
function closeModal(){
  if(modal.open)modal.close();
  draft=null;
}
modal.addEventListener('cancel',event=>{
  if(modalBusy)event.preventDefault();
  else draft=null;
});
modal.addEventListener('close',()=>{
  if(closeFocus?.isConnected)closeFocus.focus();
  else if(document.activeElement===document.body)$('#main').focus();
});
function modalHead(title,small=''){
  return '<header class="modal-head"><div><h2 id="modal-title">'+esc(title)+'</h2>'+(small?'<p class="note">'+esc(small)+'</p>':'')+'</div>'+
    '<button type="button" class="btn secondary icon-btn" data-action="close" aria-label="Close dialog">'+ic('close')+'</button></header>';
}
function modalFoot(action,extra=''){
  return '<footer class="modal-foot">'+extra+btn('Cancel','close','secondary')+'<button class="btn primary" type="submit">'+esc(action)+'</button></footer>';
}
function field(name,label,value,limit,extra='',help=''){
  return '<label>'+esc(label)+'<input name="'+name+'" value="'+esc(value)+'" maxlength="'+limit+'" '+extra+'>'+
    (help?'<span class="form-help">'+esc(help)+'</span>':'')+'</label>';
}
function organizationDialog(o){
  draft={kind:'organization',current:o||null};
  const country=o?(countryOf(o)?.id||OTHER):(pack()?.id||(activeScope===OTHER?OTHER:''));
  const choices=[...countryCards.map(p=>[p.id,p.country]),[OTHER,'Other jurisdiction']];
  openModal('<form id="organization-form">'+modalHead(o?'Edit organization':'Add organization','Only enter a business name or non-sensitive alias.')+
    '<div class="modal-body"><div class="form-grid">'+field('name','Organization label',o?.name,90,'required placeholder="Example Studio"')+
    '<label>Country<select name="country" required>'+opts(choices,country,'Choose a country')+'</select></label>'+
    field('jurisdiction','Jurisdiction label',o?.jurisdiction,70,'placeholder="Optional regional label"','Leave blank to use the selected country name. For a country not listed, enter its name here. This does not verify tax registration.')+'</div><p class="note" role="alert" id="form-error"></p></div>'+
    modalFoot(o?'Save changes':'Add organization',o?btn('Remove','delete-org','ghost danger-text'):'')+'</form>');
}
function newEvidence(what=''){
  return {id:id(),label:what,required:true,checked:false,reference:''};
}
function obligationDialog(o){
  const visible=scoped().entities;
  if(!visible.length){
    draft={kind:'need-organization'};
    openModal('<div>'+modalHead('Create an organization first')+'<div class="modal-body"><p>There are no organizations in this country view. Add an organization here or change the country view before creating an obligation.</p></div><footer class="modal-foot">'+btn('Cancel','close','secondary')+btn('Add organization','new-organization','primary','plus')+'</footer></div>');
    return;
  }
  const x=o||{entityId:filters.entity||(visible.length===1?visible[0].id:''),title:'',type:TYPES[0],period:'',due:'',owner:'',status:'open',source:'',notes:'',evidence:[
    newEvidence('Books extract'),newEvidence('Supporting records'),newEvidence('Reconciliation notes')
  ]};
  draft={kind:'obligation',current:o||null};
  openModal('<form id="obligation-form">'+modalHead(o?'Review obligation':'Add obligation',o?'Check the evidence and update its readiness.':'Set up a manually verified deadline and evidence list.')+
    '<div class="modal-body"><div id="readiness-state" class="modal-stat" role="status"></div>'+
    '<div class="form-grid">'+field('title','Obligation name',x.title,100,'required placeholder="Quarterly records review"')+
    '<label>Organization<select name="entityId" required>'+opts(orgOptions(),x.entityId,'Choose an organization')+'</select></label>'+
    '<label>Type<select name="type" required>'+opts(TYPES,x.type)+'</select></label>'+
    field('period','Tax or review period',x.period,40,'required placeholder="FY / quarter / month"')+
    '<label>Due date you verified<input type="date" name="due" required min="1900-01-01" max="2200-12-31" value="'+esc(x.due)+'"><span class="form-help">TaxPulse does not verify dates or issue reminders.</span></label>'+
    field('owner','Owner label',x.owner,80,'placeholder="Reviewer / team alias"')+
    '<label>Status<select name="status">'+opts(STATUSES.map(s=>[s,STATUS_TEXT[s]]),x.status)+'</select></label>'+
    field('source','Deadline source or ref.',x.source,240,'placeholder="Official notice or adviser note"','Public citation or non-sensitive reference only.')+
    '<label class="wide">Review notes<textarea name="notes" maxlength="600" placeholder="Add useful, non-sensitive context.">'+esc(x.notes)+'</textarea></label>'+
    '</div><section class="evidence-box" aria-labelledby="evidence-title"><div class="page-actions"><h3 id="evidence-title">Evidence requirements</h3>'+btn('Add requirement','evidence-add','ghost','plus')+'</div><div id="country-obligation-template"></div><p class="note">Checked evidence needs a reference. Required items must be checked to mark ready or closed.</p><div class="evidence-area" id="evidence-rows">'+x.evidence.map(evidenceRow).join('')+'</div></section><p class="note" role="alert" id="form-error"></p></div>'+
    modalFoot(o?'Save review':'Save obligation',o?btn('Remove','delete-obligation','ghost danger-text'):'')+'</form>');
  syncObligationTemplate();renderReadiness();
}
function syncObligationTemplate(){
  const slot=$('#country-obligation-template');
  if(!slot)return;
  const selected=state.entities.find(e=>e.id===$('[name=entityId]',modal)?.value);
  const local=countryOf(selected),items=checklistFor(selected);
  slot.innerHTML=items.length?'<p class="note">'+esc(local.country)+' checklist adds review prompts without changing due dates or existing items.</p>'+btn('Add '+local.country+' review checklist','country-checklist','secondary'):'';
}
function evidenceRow(e){
  const tag='e-'+e.id;
  return '<div class="evidence-row" data-evidence-id="'+esc(e.id)+'">'+
    '<label for="'+tag+'-name">Item name<input id="'+tag+'-name" data-key="label" required maxlength="100" value="'+esc(e.label)+'" placeholder="Supporting evidence"></label>'+
    '<label for="'+tag+'-ref">Evidence reference<input id="'+tag+'-ref" data-key="reference" maxlength="240" value="'+esc(e.reference)+'" placeholder="Short label, not a private URL"></label>'+
    '<button type="button" class="btn secondary icon-btn" data-action="evidence-remove" aria-label="Remove evidence item">'+ic('close')+'</button>'+
    '<div class="evidence-checks"><label><input type="checkbox" data-key="required" '+(e.required?'checked':'')+'> Required</label><label><input type="checkbox" data-key="checked" '+(e.checked?'checked':'')+'> Checked</label></div></div>';
}
function currentEvidence(){
  const root=$('#evidence-rows');
  if(!root)return [];
  return Array.from(root.querySelectorAll('.evidence-row')).map(row=>{
    const input=k=>$('[data-key="'+k+'"]',row);
    return {id:row.dataset.evidenceId,label:input('label').value.trim(),reference:input('reference').value.trim(),required:input('required').checked,checked:input('checked').checked};
  });
}
function renderReadiness(){
  const box=$('#readiness-state');
  if(!box)return;
  const r=readiness({evidence:currentEvidence()});
  const checked=r.done+' of '+r.required+' required evidence items checked.';
  if(!r.required)box.textContent='Add at least one required evidence item to be able to mark this obligation ready.';
  else if(r.ready)box.textContent=checked+' You can mark this obligation ready for review.';
  else box.textContent=checked+' Missing: '+r.missing.map(s=>s||'unnamed item').join(', ')+'.';
}
function confirmBox(title,desc,action,onAccept){
  draft={kind:'confirmation',onAccept};
  openModal('<form id="confirm-form">'+modalHead(title)+'<div class="modal-body"><p>'+esc(desc)+'</p><p id="form-error" role="alert" class="note"></p></div>'+modalFoot(action)+'</form>');
}
function replaceById(items,obj){
  return items.find(x=>x.id===obj.id)?items.map(x=>x.id===obj.id?obj:x):[...items,obj];
}
async function loadMode(which){
  await persistReset(which==='demo'?demo():empty(),which==='demo'?'Fictional workspace loaded.':'Blank workspace started.');
  filters={query:'',entity:'',status:'',window:'',missing:false};
  handoffEntity='';compareData=null;showMatches=false;compareRun++;
  go('overview');
}
async function persistReset(next,msg){
  await persist(next,{replace:true});
  say(msg);
}
function download(filename,text,mime){
  const url=URL.createObjectURL(new Blob([text],{type:mime}));
  const a=document.createElement('a');
  a.download=filename;
  a.href=url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const allowCsv='text/csv;charset=utf-8';
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el||el.disabled)return;
  const a=el.dataset.action,i=el.dataset.id;
  if(a==='new-organization')organizationDialog(null);
  else if(a==='edit-organization')organizationDialog(state.entities.find(x=>x.id===i));
  else if(a==='new-obligation')obligationDialog(null);
  else if(a==='edit-obligation')obligationDialog(state.obligations.find(x=>x.id===i));
  else if(a==='close'&&!modalBusy)closeModal();
  else if(a==='clear-filters'){filters={query:'',entity:'',status:'',window:'',missing:false};render();$('#search').focus();}
  else if(a==='metric'){
    const k=el.dataset.filter;
    filters={query:'',entity:'',status:k==='ready'?'ready':'',window:k==='due'?'upcoming':k==='overdue'?'overdue':'',missing:k==='missing'};
    go('obligations');
  }else if(a==='country-checklist'){
    const selected=state.entities.find(e=>e.id===$('[name=entityId]',modal)?.value);
    const existing=currentEvidence();
    const added=checklistFor(selected).filter(label=>!existing.some(e=>e.label.trim().toLowerCase()===label.toLowerCase())).slice(0,30-existing.length);
    if(!added.length){say('These requirements are already included or the checklist is full.');return;}
    const root=$('#evidence-rows');
    for(const label of added)root.insertAdjacentHTML('beforeend',evidenceRow(newEvidence(label)));
    renderReadiness();say(added.length+' review requirements added.');
  }else if(a==='evidence-add'){
    if(currentEvidence().length>=30){say('Limit: 30 evidence items per obligation.');return;}
    $('#evidence-rows').insertAdjacentHTML('beforeend',evidenceRow(newEvidence()));
    $('#evidence-rows').lastElementChild.querySelector('input').focus();
    renderReadiness();
  }else if(a==='evidence-remove'){
    const row=el.closest('.evidence-row');
    row.remove();
    $('[data-action="evidence-add"]',modal).focus();
    renderReadiness();
  }
  else if(a==='delete-obligation'){
    const o=draft?.current;
    if(o)confirmBox('Remove obligation?','This removes the obligation and its checklist from this browser. A previous backup can restore them.','Remove obligation',async()=>{
      await persist({...state,obligations:state.obligations.filter(x=>x.id!==o.id)});say('Obligation removed.');
    });
  }else if(a==='delete-org'){
    const org=draft?.current;
    if(!org)return;
    if(state.obligations.some(o=>o.entityId===org.id)){$('#form-error').textContent='This organization still has obligations. Move or remove them before deleting it.';return;}
    confirmBox('Remove organization?','The label will be removed from this browser.','Remove organization',async()=>{
      await persist({...state,entities:state.entities.filter(e=>e.id!==org.id)});say('Organization removed.');
    });
  }else if(a==='blank'||a==='demo-reset'){
    const which=a==='blank'?'workspace':'demo';
    confirmBox(a==='blank'?'Start a blank workspace?':'Load fictional data?','This replaces the current local workspace. Cancel to export a backup first. The original examples can be reloaded later.',a==='blank'?'Start blank':'Load fictional data',()=>loadMode(which));
  }else if(a==='compare-demo'){
    compareRun++;
    $('#compare-form').reset();
    $('#compare-error').textContent='';
    compareData=compare(parseRecords(demoCsv('A')),parseRecords(demoCsv('B')));
    compareSource='Fictional example';showMatches=false;compareOutput();
  }else if(a==='sample-a'||a==='sample-b')download('taxpulse-example-'+a.slice(-1)+'.csv',demoCsv(a==='sample-a'?'A':'B'),allowCsv);
  else if(a==='compare-export'&&compareData)download('taxpulse-exceptions-'+localDate()+'.csv',csv(exceptionRows(compareData)),allowCsv);
  else if(a==='handoff-export'){
    const {records,rows}=handoffSelection();
    if(rows.length)download('taxpulse-handoff-'+activeScope+'-'+localDate()+'.csv',csv(handoffRows(records,rows)),allowCsv);
  }
  else if(a==='print')window.print();
  else if(a==='backup-export')backupDialog('backup-export');
  else if(a==='raw-backup'){
    if(workspaceStore.rawCopy!==null)download('taxpulse-unreadable-backup.json',workspaceStore.rawCopy,'application/json');
    else say('Raw copy is not available.');
  }
});
content.addEventListener('input',event=>{
  if(event.target.id==='search'){filters.query=event.target.value;renderFiltered();}
});
content.addEventListener('change',async event=>{
  const el=event.target;
  if(el.id==='entity-filter'){filters.entity=el.value;renderFiltered();}
  else if(el.id==='status-filter'){filters.status=el.value;renderFiltered();}
  else if(el.id==='window-filter'){filters.missing=el.value==='missing';filters.window=filters.missing?'':el.value;renderFiltered();}
  else if(el.id==='handoff-filter'){handoffEntity=el.value;handoff();$('#handoff-filter').focus();}
  else if(el.id==='show-matches'){showMatches=el.checked;compareOutput();$('#show-matches').focus();}
  else if(el.id==='file-a'||el.id==='file-b'){
    compareRun++;
    compareData=null;
    compareSource='';
    $('#compare-error').textContent='';
    compareOutput();
  }
  else if(el.id==='backup-file'){
    const file=el.files[0];
    if(!file)return;
    const token=++importRun;
    const current=()=>token===importRun&&el.isConnected&&view==='data'&&!modal.open;
    const error=$('#backup-error');
    error.textContent='';
    try{
      if(file.size>MAX_ENCRYPTED_BACKUP)throw Error('This backup exceeds the file size limit.');
      const buffer=await file.arrayBuffer();
      if(!current())return;
      let text;
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
      catch{throw Error('The backup is not a valid UTF-8 TaxPulse file.');}
      const backup=inspectBackup(text);
      if(backup.encrypted)backupDialog('backup-unlock',backup);
      else reviewRestore(backup.state);
    }catch(e){if(current())error.textContent=e.message;}
    finally{if(token===importRun)el.value='';}
  }
});
modal.addEventListener('input',event=>{
  if(event.target.closest('.evidence-row'))renderReadiness();
});
modal.addEventListener('change',event=>{
  if(event.target.name==='entityId')syncObligationTemplate();
  if(event.target.name==='country'){
    const jurisdiction=$('[name=jurisdiction]',modal);
    const p=COUNTRY_CATALOG[event.target.value];
    jurisdiction.required=!p;
    jurisdiction.placeholder=p?p.country:'Enter the jurisdiction name';
  }
});
modal.addEventListener('submit',async event=>{
  const form=event.target;
  event.preventDefault();
  if(modalBusy)return;
  const data=Object.fromEntries(new FormData(form));
  const previousKind=draft?.kind;
  const submit=form.querySelector('[type=submit]');
  modalBusy=true;
  if(submit)submit.disabled=true;
  form.setAttribute('aria-busy','true');
  const message=form.querySelector('#form-error');
  if(message)message.textContent='';
  try{
    if(form.id==='backup-form'&&previousKind==='backup-export'){
      if(data.passphrase!==data.confirmation)throw Error('The passphrases do not match.');
      if(workspaceStore.protectedCopy)throw Error('Download the unreadable raw copy instead. The original workspace could not be unlocked.');
      const text=await sealWorkspace(state,data.passphrase);
      download('taxpulse-backup-'+localDate()+'.taxpulse',text,'application/octet-stream');
      say('Encrypted backup download started.');
    }else if(form.id==='backup-form'&&previousKind==='backup-unlock'){
      const restored=await openWorkspace(draft.backup,data.passphrase);
      reviewRestore(restored);
      return;
    }else if(form.id==='organization-form'){
      const original=draft?.current;
      const p=Object.hasOwn(COUNTRY_CATALOG,data.country)?COUNTRY_CATALOG[data.country]:null;
      if(!p&&data.country!==OTHER)throw Error('Choose a country or Other jurisdiction.');
      const label=data.jurisdiction?.trim()||p?.country;
      if(!label)throw Error('Enter the jurisdiction name.');
      const organization={id:original?.id||id(),name:data.name,jurisdiction:label,...(p?{countryCode:p.id}: {})};
      await persist({...state,entities:replaceById(state.entities,organization)});
      say(withinScope(organization,activeScope)?(original?'Organization updated.':'Organization added.'):'Saved. Switch to All countries to see this organization.');
      if(!original&&scoped().entities.length===1&&withinScope(organization,activeScope)&&view!=='organizations'){
        filters.entity=organization.id;
        obligationDialog(null);
        return;
      }
    }else if(form.id==='obligation-form'){
      const original=draft?.current;
      const obligation={...data,id:original?.id||id(),evidence:currentEvidence()};
      await persist({...state,obligations:replaceById(state.obligations,obligation)});
      say(original?'Review saved.':'Obligation added.');
    }else if(form.id==='confirm-form'&&previousKind==='confirmation'){
      await draft.onAccept();
    }else return;
    closeModal();
    render();
  }catch(e){const error=$('#form-error');if(error)error.textContent=e.message;else say(e.message);}
  finally{
    delete data.passphrase;delete data.confirmation;
    if(submit)submit.disabled=false;
    form.removeAttribute('aria-busy');
    modalBusy=false;
  }
});
content.addEventListener('submit',async event=>{
  if(event.target.id!=='compare-form')return;
  event.preventDefault();
  const a=$('#file-a').files[0],b=$('#file-b').files[0],error=$('#compare-error');
  if(!a||!b)return;
  const cursor=++compareRun;
  try{
    if(a.size>2_000_000||b.size>2_000_000)throw Error('Each CSV must be under 2 MB.');
    const [A,B]=await Promise.all([a.text(),b.text()]);
    if(cursor!==compareRun||!error.isConnected)return;
    let pa,pb;
    try{pa=parseRecords(A);}catch(e){throw Error('A: '+e.message);}
    try{pb=parseRecords(B);}catch(e){throw Error('B: '+e.message);}
    compareData=compare(pa,pb);showMatches=false;compareSource='Local files, not saved';
    error.textContent='';compareOutput();
  }catch(e){if(cursor!==compareRun)return;error.textContent=e.message;compareData=null;compareOutput();}
});
onHash();
