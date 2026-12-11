import {cell, localDate} from './model.mjs';

export const SETTLEMENT_HEADER = ['settlement_reference','currency','type','amount'];
export const BANK_HEADER = ['settlement_reference','currency','amount'];
const MAX_BYTES = 2000000;
const MAX_ROWS = 8000;
const SCALE = 1000000n;
const TYPES = ['sale','refund','fee','fee_tax','adjustment'];
const LABELS = {sale:'Sales',refund:'Refunds',fee:'Fees',fee_tax:'Recorded fee tax',adjustment:'Adjustments'};
const RESULT = {
  exact:'Exact match', short:'Bank below expected', over:'Bank above expected', 'no-bank':'Missing bank record',
  'no-settlement':'Missing settlement', currency:'Currency differs', ambiguity:'Ambiguous bank records',
  repeated:'Possible repeated lines'
};
const REVIEW = {open:'Open',investigating:'Investigating',noted:'Explained by reviewer'};

export const PAYOUT_EXAMPLE = Object.freeze({
  settlement:SETTLEMENT_HEADER.join(',')+'\nPAY-101,INR,sale,10000\nPAY-101,INR,refund,-1000\nPAY-101,INR,fee,-250\nPAY-101,INR,fee_tax,-45\nPAY-102,INR,sale,2400\nPAY-102,INR,fee,-60\nPAY-102,INR,adjustment,10\nPAY-103,INR,sale,1500\nPAY-103,INR,fee,-40\nPAY-104,USD,sale,88.35\nPAY-104,USD,fee,-2.37\n',
  bank:BANK_HEADER.join(',')+'\nPAY-101,INR,8700\nPAY-102,INR,2350\nPAY-104,EUR,85.98\nPAY-205,INR,810\n',
});

export function readCsv(source,headers,optional) {
  if(typeof source!=='string'||source.length>MAX_BYTES||new TextEncoder().encode(source).byteLength>MAX_BYTES) {
    throw Error('Use a UTF-8 CSV under 2 MB.');
  }
  const input=source.replace(/^\uFEFF/,'');
  const rows=[];
  let row=[], field='', quoted=false, afterQuote=false, line=1, firstLine=1;
  function endField() {
    row.push(field);
    if(row.length>headers.length+(optional?1:0)) throw Error('Line '+firstLine+' has too many fields.');
    field='';afterQuote=false;
  }
  function endRow() {
    endField();
    if(row.some(x=>x.trim())) rows.push({fields:row,line:firstLine});
    row=[];
    if(rows.length>MAX_ROWS+1) throw Error('Use at most 8,000 data records per file.');
  }
  for(let i=0;i<input.length;i++) {
    const c=input[i];
    if(quoted){
      if(c==='"') {
        if(input[i+1]==='"'){field+='"';i++;}
        else {quoted=false;afterQuote=true;}
      } else if(c==='\r'||c==='\n'){
        if(c==='\r'&&input[i+1]==='\n')i++;
        field+='\n';line++;
      } else field+=c;
    } else if(c==='"'){
      if(field||afterQuote) throw Error('Invalid quotation on line '+line+'.');
      quoted=true;
    } else if(c===',') endField();
    else if(c==='\r'||c==='\n'){
      if(c==='\r'&&input[i+1]==='\n')i++;
      endRow();line++;firstLine=line;
    } else{
      if(afterQuote) throw Error('Unexpected text after a quoted field on line '+line+'.');
      field+=c;
    }
    if(field.length>400) throw Error('A field is too long on line '+firstLine+'.');
  }
  if(quoted) throw Error('Unclosed quoted field beginning on line '+firstLine+'.');
  if(field||row.length||afterQuote) endRow();
  const first=rows.shift()?.fields.map(h=>h.trim().toLowerCase())||[];
  const extended = optional && first.length===headers.length+1 && first.at(-1)===optional;
  if((first.length!==headers.length&&!extended)||headers.some((v,i)=>v!==first[i])){
    throw Error('The first row must be '+headers.join(',')+(optional?' (with optional final '+optional+' column)':'')+'.');
  }
  for(const item of rows) if(item.fields.length!==first.length) throw Error('Line '+item.line+' does not contain '+first.length+' fields.');
  return rows;
}
export function parsePayoutAmount(value) {
  const m=/^(-?)(\d{1,15})(?:\.(\d{1,6}))?$/.exec(value.trim());
  if(!m) throw Error('Use a plain signed amount with no commas and up to six decimal places.');
  const absolute=BigInt(m[2])*SCALE+BigInt((m[3]||'').padEnd(6,'0'));
  return m[1] ? -absolute : absolute;
}
export function payoutDecimal(value,grouped=false) {
  if(value===null||value===undefined) return '';
  const n=value<0n?-value:value;
  const whole=(n/SCALE).toString();
  const frac=(n%SCALE).toString().padStart(6,'0').replace(/0+$/,'');
  return (value<0n?'-':'')+(grouped?whole.replace(/\B(?=(\d{3})+(?!\d))/g,','):whole)+
    (frac||grouped?'.'+frac.padEnd(grouped?2:0,'0'):'');
}
export function parsePayoutCsv(raw,side) {
  const headers=side==='settlement'?SETTLEMENT_HEADER:side==='bank'?BANK_HEADER:null;
  if(!headers) throw Error('Choose either settlement or bank data.');
  return readCsv(raw,headers,side==='settlement'?'transaction_reference':null).map(({fields,line},index)=>{
    try{
      const ref=fields[0].trim();
      if(!ref||ref.length>110||/[\u0000-\u001f\u007f]/.test(ref)) throw Error('Use a one-line reference with at most 110 characters.');
      const currency=fields[1].trim().toUpperCase();
      if(!/^[A-Z]{3}$/.test(currency)) throw Error('Use a three-letter currency code, such as INR.');
      const amount=parsePayoutAmount(fields[side==='settlement'?3:2]);
      let type='bank', transactionRef='';
      if(side==='settlement'){
        type=fields[2].trim().toLowerCase();
        transactionRef=(fields[4]||'').trim();
        if(transactionRef.length>110||/[\u0000-\u001f\u007f]/.test(transactionRef))
          throw Error('Use a one-line transaction reference with at most 110 characters.');
        if(!TYPES.includes(type)) throw Error('Use sale, refund, fee, fee_tax, or adjustment in the type column.');
        if((type==='sale'&&amount<0n)||(['refund','fee','fee_tax'].includes(type)&&amount>0n))
          throw Error('Sales must be non-negative. Refunds, fees, and fee_tax must be non-positive.');
      } else if(amount<0n) throw Error('Use non-negative bank credits only.');
      return {ref,currency,amount,type,transactionRef,line,record:index+1};
    }catch(e){throw Error('Line '+line+': '+e.message);}
  });
}
export function reconcilePayouts(settlement,bank) {
  const byPair=new Map(), settlementCurrencies=new Map(), bankCurrencies=new Map();
  for(const [side,rows,currencies] of [['settlement',settlement,settlementCurrencies],['bank',bank,bankCurrencies]]) {
    for(const row of rows) {
      const key=JSON.stringify([row.ref,row.currency]);
      const available=currencies.get(row.ref)||new Set();available.add(row.currency);currencies.set(row.ref,available);
      if(!byPair.has(key)) byPair.set(key,{key,ref:row.ref,currency:row.currency,settlement:[],bank:[]});
      byPair.get(key)[side].push(row);
    }
  }
  const results=[];
  for(const group of byPair.values()) {
    const {ref,currency,settlement:sr,bank:br}=group;
    const counts=Object.fromEntries(TYPES.map(t=>[t,0n]));
    const repeats=new Set(), seenByRef=new Map(), seenByAmount=new Map();
    for(const row of sr) {
      counts[row.type]+=row.amount;
      if(row.transactionRef){
        const key=JSON.stringify([row.type,row.transactionRef]);
        if(seenByRef.has(key)){repeats.add(seenByRef.get(key));repeats.add(row.line);}
        else seenByRef.set(key,row.line);
      }
      const key=row.type+':'+row.amount.toString();
      const group=seenByAmount.get(key)||{lines:[],unidentified:false};
      group.lines.push(row.line);
      group.unidentified ||= !row.transactionRef;
      seenByAmount.set(key,group);
    }
    for(const group of seenByAmount.values()) {
      if(group.lines.length>1&&group.unidentified) for(const line of group.lines)repeats.add(line);
    }
    const expected=sr.length?TYPES.reduce((v,t)=>v+counts[t],0n):null;
    const actual=br.length===1?br[0].amount:null;
    const delta=expected!==null&&actual!==null?actual-expected:null;
    const others=[...((sr.length?bankCurrencies:settlementCurrencies).get(ref)||[])].filter(v=>v!==currency).sort();
    let status;
    if(br.length>1)status='ambiguity';
    else if(repeats.size)status='repeated';
    else if(!sr.length)status=others.length?'currency':'no-settlement';
    else if(!br.length)status=others.length?'currency':'no-bank';
    else status=delta===0n?'exact':delta<0n?'short':'over';
    results.push({...group,status,breakdown:counts,expected,actual,delta,otherCurrencies:others,repeatedLines:[...repeats].sort((a,b)=>a-b)});
  }
  return results.sort((a,b)=>Number(a.status==='exact')-Number(b.status==='exact')||a.ref.localeCompare(b.ref)||a.currency.localeCompare(b.currency));
}
export function inspectPayouts(settlementRaw,bankRaw) {
  let settlement,bank;
  try{settlement=parsePayoutCsv(settlementRaw,'settlement');}
  catch(e){throw Error('Settlement CSV: '+e.message);}
  try{bank=parsePayoutCsv(bankRaw,'bank');}
  catch(e){throw Error('Bank CSV: '+e.message);}
  return reconcilePayouts(settlement,bank);
}
const lineList=rows=>rows.map(x=>x.line).join(', ');
const csvValue=(value)=>{
  if(typeof value==='bigint')return '"'+payoutDecimal(value)+'"';
  const text=String(value??'');
  return cell(/^[\s\p{Cf}\p{Cc}]*[=+\-@＝＋－＠]/u.test(text)?"'"+text:text);
};
export function payoutHandoff(groups,notes=new Map(),sources={}) {
  const headings=['Settlement reference','Currency','Automated result','Sales','Refunds','Fees','Recorded fee tax','Adjustments','Expected net','Bank credit (one bank record)','Bank minus expected','Settlement file','Settlement source lines','Transaction references (line:ref)','Bank file','Bank source lines','Bank values (one per source line)','Other currencies for reference','Repeated settlement lines','Review disposition','Review note'];
  return [headings,...groups.map(x=>[
    x.ref,x.currency,RESULT[x.status],...TYPES.map(t=>x.settlement.length?x.breakdown[t]:''),
    x.expected??'',x.actual??'',x.delta??'',sources.settlement??'',lineList(x.settlement),x.settlement.filter(r=>r.transactionRef).map(r=>r.line+':'+r.transactionRef).join(' | '),sources.bank??'',lineList(x.bank),
    x.bank.map(r=>payoutDecimal(r.amount)).join(' | '),x.otherCurrencies.join(' | '),x.repeatedLines.join(', '),
    REVIEW[notes.get(x.key)?.status]||REVIEW.open,notes.get(x.key)?.text||''
  ])].map(a=>a.map(csvValue).join(',')).join('\r\n')+'\r\n';
}
function download(name,text){
  const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const escapeText=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const money=(code,x)=>x===null?'Not established':code+' '+payoutDecimal(x,true);
const state={groups:null,sources:null,notes:new Map(),filter:'all',ref:'',selected:0,page:0,demo:false};
const STEP=10;
function resultHint(x){
  if(x.status==='exact')return 'The supplied bank credit equals the expected net for this reference and currency. This is not independent proof of a deposit.';
  if(x.status==='short'||x.status==='over'){
    return money(x.currency,x.delta<0n?-x.delta:x.delta)+(x.delta<0n?' less':' more')+' in the supplied bank record than expected. Check the timing, fees, or missing adjustments before drawing a conclusion.';
  }
  if(x.status==='no-bank')return 'No bank credit with this exact reference and currency was provided. This does not prove a missing payment.';
  if(x.status==='no-settlement')return 'The bank file lists this credit without a corresponding settlement breakdown in the supplied file.';
  if(x.status==='currency')return 'This reference also appears under '+x.otherCurrencies.join(', ')+' on the other side. Currencies were not converted or matched.';
  if(x.status==='repeated')return 'Review the possible repeat on settlement lines '+x.repeatedLines.join(', ')+'. All supplied lines are included in expected net, but the tool requires review instead of declaring an exact match.';
  return 'There is more than one supplied bank record for the same reference and currency. Bank amounts are shown separately and are not summed.';
}
function pill(x) {
  return '<span class="pill '+(x.status==='exact'?'ready':x.status==='short'||x.status==='over'?'negative':'warning')+'">'+RESULT[x.status]+'</span>';
}
const emptyDisplay='<div class="panel-in payout-empty"><h3>No payout comparison yet</h3><p class="note">Run the fictional example to see how a payout breaks down, or add two normalized CSV files.</p></div>';

export function renderPayouts(container) {
  const q=(selector)=>container.querySelector(selector);
  container.innerHTML=
    '<section class="payout-tool"><header class="page-head"><div><div class="eyebrow">SETTLEMENT REVIEW</div><h1>Payout Explainer</h1><p class="subtitle">See how sales, refunds, and fees turn into an expected payout. Compare it to a supplied bank credit, with every amount linked to its source line.</p></div></header>'+
    '<div class="notice">For fictional or redacted files. The preview checks supplied records locally. It does not connect to your bank, change books, or calculate tax.</div>'+
    '<section class="panel"><div class="panel-head"><div><h2>Build a payout comparison</h2><p class="note">Use the same date range and exact settlement references in both files.</p></div></div>'+
    '<form class="panel-in payout-form" data-payout-form><div class="payout-files">'+
    '<label for="payout-settlement">Settlement components<span class="note">Sales, refunds, fees and adjustments</span><input id="payout-settlement" type="file" accept=".csv,text/csv"></label>'+
    '<label for="payout-bank">Bank credits<span class="note">One credit per reference and currency</span><input id="payout-bank" type="file" accept=".csv,text/csv"></label></div>'+
    '<div class="payout-actions"><button class="btn primary" type="submit">Explain payouts</button><button class="btn secondary" type="button" data-payout-btn="demo">Try fictional example</button></div>'+
    '<p class="note payout-input-status" data-payout-input role="status"></p><p class="notice danger" data-payout-error role="alert" hidden></p>'+
    '<details class="payout-format"><summary>CSV format and example downloads</summary>'+
    '<p>Settlement headers: <code>settlement_reference,currency,type,amount</code>. Use <code>sale</code> as non-negative, <code>refund</code>, <code>fee</code>, and <code>fee_tax</code> as non-positive, and <code>adjustment</code> as either. <code>fee_tax</code> is an amount already in the source, not a tax calculation. Optionally add a final <code>transaction_reference</code> column. Distinct transaction references within each type let the tool distinguish genuine same-value rows.</p>'+
    '<p>Bank headers: <code>settlement_reference,currency,amount</code>. Use non-negative credits. A reference must match exactly, including case. Matching always keeps currencies separate; no exchange rate is applied. Up to 8,000 data records and under 2 MB per file. Native platform statements need these normalized columns first.</p>'+
    '<div class="payout-actions"><button class="btn secondary" type="button" data-payout-btn="template-settlement">Download settlement example</button><button class="btn secondary" type="button" data-payout-btn="template-bank">Download bank example</button></div></details></form></section>'+
    '<section class="panel payout-results"><div class="panel-head"><div><h2>Payout results</h2><p class="note" data-payout-summary>No comparisons leave this browser.</p></div>'+
    '<button class="btn secondary" type="button" data-payout-btn="export" disabled>Export payout handoff</button></div><div data-payout-results></div></section></section>';
  let runId=0;
  const form=q('[data-payout-form]');
  const out=q('[data-payout-results]');
  const inputStatus=q('[data-payout-input]');
  const err=q('[data-payout-error]');
  const exportButton=q('[data-payout-btn="export"]');
  const notice=(message)=>{err.textContent=message;err.hidden=!message;};
  function reset(){
    state.groups=null;state.sources=null;state.demo=false;state.notes=new Map();state.filter='all';state.ref='';state.selected=0;state.page=0;
  }
  function details(x){
    if(!x)return '';
    const recordRows=(data,side)=>data.length?data.slice(0,120).map(r=>'<li><span>'+escapeText(side==='Settlement'?LABELS[r.type]:'Credit')+'</span><strong>'+escapeText(money(x.currency,r.amount))+'</strong><span class="note">Line '+r.line+(r.transactionRef?' · '+escapeText(r.transactionRef):'')+'</span></li>').join('')+(data.length>120?'<li class="note">Showing the first 120 source lines; export includes all line numbers.</li>':''):'<li class="note">No source lines for this reference and currency.</li>';
    const note=state.notes.get(x.key)||{status:'open',text:''};
    return '<section class="payout-inspector" aria-labelledby="payout-active"><div class="payout-inspector-head"><div><p class="eyebrow">SELECTED PAYOUT</p><h3 id="payout-active" tabindex="-1">'+escapeText(x.ref)+' <small>'+x.currency+'</small></h3></div>'+pill(x)+'</div>'+
      '<p class="note">'+escapeText(resultHint(x))+'</p>'+
      '<dl class="payout-bridge">'+TYPES.map(t=>'<div><dt>'+LABELS[t]+'</dt><dd>'+escapeText(x.settlement.length?money(x.currency,x.breakdown[t]):'—')+'</dd></div>').join('')+
      '<div class="payout-emphasis"><dt>Expected net</dt><dd>'+escapeText(money(x.currency,x.expected))+'</dd></div>'+
      '<div><dt>Bank credit</dt><dd>'+escapeText(money(x.currency,x.actual))+'</dd></div>'+
      '<div class="payout-emphasis"><dt>Bank minus expected</dt><dd>'+escapeText(money(x.currency,x.delta))+'</dd></div></dl>'+
      '<details class="payout-source"><summary>Source lines ('+(x.settlement.length+x.bank.length)+')</summary>'+
      '<div class="payout-source-columns"><div><h4>Settlement source</h4><p class="note">'+escapeText(state.sources?.settlement)+'</p><ul>'+recordRows(x.settlement,'Settlement')+'</ul></div>'+
      '<div><h4>Bank source</h4><p class="note">'+escapeText(state.sources?.bank)+'</p><ul>'+recordRows(x.bank,'Bank')+'</ul></div></div></details>'+
      '<div class="payout-review"><label for="payout-disposition">Review disposition<select id="payout-disposition">'+Object.entries(REVIEW).map(([key,label])=>'<option value="'+key+'"'+(note.status===key?' selected':'')+'>'+label+'</option>').join('')+
      '</select></label><label for="payout-note">Reviewer note<textarea id="payout-note" rows="2" maxlength="400" placeholder="Explain the gap or what to check next.">'+escapeText(note.text)+'</textarea></label>'+
      '<p class="note">Export to keep these notes. A reviewer’s explanation does not change the automated result.</p></div></section>';
  }
  function tbody(shown){
    return shown.map(({x,i})=>'<tr'+(i===state.selected?' class="payout-selected"':'')+'><td><button class="row-title" type="button" data-payout-open="'+i+'" aria-pressed="'+(i===state.selected?'true':'false')+'">'+escapeText(x.ref)+'</button><span class="cell-sub">'+x.currency+'</span></td>'+
      '<td>'+pill(x)+'</td><td>'+escapeText(money(x.currency,x.expected))+'</td><td>'+escapeText(money(x.currency,x.actual))+'</td>'+
      '<td>'+escapeText(money(x.currency,x.delta))+'</td></tr>').join('');
  }
  function filtered(){
    const needle=state.ref.trim().toLowerCase();
    return state.groups.map((x,i)=>({x,i})).filter(({x})=>(!needle||x.ref.toLowerCase().includes(needle))&&(state.filter==='all'||(state.filter==='issues'&&x.status!=='exact')||x.status===state.filter));
  }
  function list(keepFocus=false){
    const entries=filtered();
    const last=Math.max(0,Math.ceil(entries.length/STEP)-1);state.page=Math.min(last,state.page);
    const shown=entries.slice(state.page*STEP,(state.page+1)*STEP);
    q('[data-payout-list]').innerHTML=shown.length?
      '<div class="table-scroll" role="region" aria-label="Payout reconciliation table" tabindex="0"><table><thead><tr><th scope="col">Reference</th><th scope="col">Result</th><th scope="col">Expected net</th><th scope="col">Bank credit</th><th scope="col">Bank minus expected</th></tr></thead><tbody>'+tbody(shown)+'</tbody></table></div>'+
      '<p class="note payout-pages" aria-live="polite">Showing '+(state.page*STEP+1)+'–'+(state.page*STEP+shown.length)+' of '+entries.length+' references</p>'+
      (last?'<div class="payout-actions payout-page-actions"><button class="btn secondary" type="button" data-payout-move="-1" '+(!state.page?'disabled':'')+'>Previous</button><button class="btn secondary" type="button" data-payout-move="1" '+(state.page===last?'disabled':'')+'>Next</button></div>':''):
      '<div class="panel-in"><p class="note">No references match the current filter.</p></div>';
    if(keepFocus)q('.payout-pages')?.setAttribute('tabindex','-1'),q('.payout-pages')?.focus();
  }
  function view(){
    exportButton.disabled=!state.groups?.length;
    const summary=q('[data-payout-summary]');
    if(!state.groups){
      summary.textContent='No comparisons leave this browser.';out.innerHTML=emptyDisplay;return;
    }
    const all=state.groups;
    const exact=all.filter(x=>x.status==='exact').length;
    summary.textContent=(state.demo?'Fictional example · ':'')+all.length+' reference and currency groups. No amounts are added across currencies.';
    if(!all.length){out.innerHTML='<div class="panel-in"><p class="note">Neither file contained data rows.</p></div>';return;}
    out.innerHTML='<div class="payout-overview"><div><span>References</span><strong>'+all.length+'</strong></div><div><span>Exact matches</span><strong>'+exact+'</strong></div><div><span>Needs review</span><strong>'+(all.length-exact)+'</strong></div></div>'+
      '<div class="payout-workbench"><div><div class="payout-filters"><label for="payout-filter">Filter results<select id="payout-filter">'+
      [['all','All results'],['issues','Needs review'],...Object.entries(RESULT)].map(([key,label])=>'<option value="'+key+'"'+(state.filter===key?' selected':'')+'>'+label+'</option>').join('')+
      '</select></label><label for="payout-search">Find a reference<input id="payout-search" type="search" placeholder="e.g. PAY-101" value="'+escapeText(state.ref)+'"></label></div><div data-payout-list></div></div>'+
      '<div data-payout-details>'+details(all[state.selected])+'</div></div>';
    list();
  }
  function showResults(settlement,bank,sources,demo){
    const groups=inspectPayouts(settlement,bank);
    reset();state.groups=groups;state.sources=sources;state.demo=demo;notice('');
    inputStatus.textContent=demo?'Loaded fictional files. The result is an example, not a live bank check.':'Compared both files locally. Export a handoff to keep the results and notes.';
    view();
  }
  container.querySelectorAll('#payout-settlement,#payout-bank').forEach(el=>el.addEventListener('change',()=>{
    runId++;reset();notice('');inputStatus.textContent='Input files changed. Select Explain payouts to run the comparison.';view();
  }));
  form.addEventListener('submit',async(event)=>{
    event.preventDefault();
    const id=++runId;
    notice('');reset();view();
    const s=q('#payout-settlement').files[0],b=q('#payout-bank').files[0];
    if(!s||!b){inputStatus.textContent='';notice('Select both CSV files or try the fictional example.');return;}
    if(s.size>MAX_BYTES||b.size>MAX_BYTES){inputStatus.textContent='';notice('Use CSV files under 2 MB each.');return;}
    inputStatus.textContent='Reading both files locally…';
    try{
      const [st,bt]=await Promise.all([s.text(),b.text()]);
      if(id!==runId||!container.contains(form))return;
      showResults(st,bt,{settlement:s.name,bank:b.name},false);
    }catch(e){if(id===runId&&container.contains(form)){inputStatus.textContent='';notice(e.message);}}
  });
  form.querySelectorAll('[data-payout-btn]').forEach(el=>el.addEventListener('click',()=>{
    const action=el.dataset.payoutBtn;
    if(action==='demo'){
      runId++;q('#payout-settlement').value='';q('#payout-bank').value='';
      showResults(PAYOUT_EXAMPLE.settlement,PAYOUT_EXAMPLE.bank,{settlement:'example-settlement.csv',bank:'example-bank.csv'},true);
    }
    if(action==='template-settlement')download('taxpulse-example-settlement.csv',PAYOUT_EXAMPLE.settlement);
    if(action==='template-bank')download('taxpulse-example-bank.csv',PAYOUT_EXAMPLE.bank);
  }));
  exportButton.addEventListener('click',()=>{
    if(state.groups?.length)download('taxpulse-'+(state.demo?'fictional-':'')+'payout-handoff-'+localDate()+'.csv',payoutHandoff(state.groups,state.notes,state.sources));
  });
  out.addEventListener('click',event=>{
    const open=event.target.closest('[data-payout-open]'), move=event.target.closest('[data-payout-move]');
    if(open&&state.groups?.[Number(open.dataset.payoutOpen)]){
      state.selected=Number(open.dataset.payoutOpen);
      list();q('[data-payout-details]').innerHTML=details(state.groups[state.selected]);q('#payout-active').focus();
    }
    if(move){state.page=Math.max(0,state.page+Number(move.dataset.payoutMove));list(true);}
  });
  function keepNote(){
    const row=state.groups?.[state.selected];
    if(row)state.notes.set(row.key,{status:q('#payout-disposition').value,text:q('#payout-note').value});
  }
  out.addEventListener('change',event=>{
    if(event.target.id==='payout-filter'){state.filter=event.target.value;state.page=0;list();}
    if(event.target.id==='payout-disposition')keepNote();
  });
  out.addEventListener('input',event=>{
    if(event.target.id==='payout-search'){state.ref=event.target.value;state.page=0;list();}
    if(event.target.id==='payout-note')keepNote();
  });
  if(state.groups)inputStatus.textContent='Showing the last comparison from this browser tab.';
  view();
}
