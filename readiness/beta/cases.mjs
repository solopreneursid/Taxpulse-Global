import {COUNTRY_CATALOG, countryDisplay, REVIEW_PACKS as PACKS} from '../app/country-packs.mjs';
import {countryExample} from '../app/country-sample.mjs';
import {runCountry, pageCountry, resultLabel, exportCountry} from '../app/country-review.mjs';
import {gstExample} from '../app/gst-example.mjs';
import {REQUIRED, OPTIONAL, runGST, pageGST, STATUSES, exportGST} from '../app/gst-review.mjs';
import {parseRecords} from '../app/model.mjs';
import {compareRevisions, replayDemo, replayTypes, sameCurrencyDelta, replayContext, replayCsv} from '../app/replay.mjs';
import {inspectPayouts, payoutDecimal, payoutHandoff} from '../app/payouts.mjs';

export const VERSION = 'beta-2';
export const FEEDBACK_ADDRESS = 'connect@yorphives.com';
const caseMeta = (name, title, description, first, second, tip) =>
  Object.freeze({name, title, description, first, second, tip});
const byCountry = (id, description, tip) => {
  const p = COUNTRY_CATALOG[id] ?? PACKS[id];
  return caseMeta(countryDisplay(p), p.title, description, p.a, p.b, tip);
};
export const CASES = Object.freeze({
  replay: caseMeta('Any country','Review Replay','See what changed after two versions of the same report.','Earlier report','Revised report','Find A100. Its amount changed in the same currency, so the tool can show an exact difference. A currency change or duplicate needs a separate check.'),
  payouts: caseMeta('Any country','Payout Explainer','Compare settlement activity with recorded bank credits.','Settlement activity','Bank credits','Find PAY-101. The example bank credit is INR 5 below the expected net. That is a difference to investigate, not proof of lost money.'),
  au: byCountry('au','Compare supplied BAS totals on the same basis.','Find 1A. The supplied GST on sales differs by AUD 1. This is not a calculation of tax due.'),
  fr: byCountry('fr','Find invoices with missing or unresolved platform statuses.','Find F-103. It is missing from the example platform file. Missing does not mean rejected.'),
  in: caseMeta('India','GSTR-2B review','Compare a sample GSTR-2B statement with purchase records.','GSTR-2B statement','Purchase register','Find A-9, whose document value differs, and DUP, which needs review because it is not a unique match. This does not decide input tax credit eligibility.'),
  'in-revision': caseMeta('India','GSTR-2B revision review','Compare earlier and revised snapshots for the same period.','Earlier GSTR-2B','Revised GSTR-2B','Find A-9, whose reported document value changed. “Only in first” means absent from this revision, not deleted by an authority.'),
  uae: byCountry('uae','Compare VAT201 draft figures with supplied control totals.','Find boxes 13 and 14. This checks figures as supplied; it does not derive what belongs in box 14.'),
  uk: byCountry('uk','Compare the nine supplied VAT boxes with a separate workpaper.','Find BOX4 and BOX5. Both differ by GBP 0.01. The demo does not file, verify compliance or show native workbook compatibility.'),
  us: byCountry('us','Compare one marketplace’s California sales and refunds.','Find DIRECT-4. It is kept outside the marketplace comparison. The inputs cover California deliveries only.'),
  'us-tx': byCountry('us-tx','Compare seller and marketplace records for Texas deliveries.','Find TX-201-L1. The supplied sales figures agree but the reported tax amounts differ by USD 0.02. No Texas tax rate was applied.'),
  'us-ny': byCountry('us-ny','Check New York marketplace records for missing sales and channel overlaps.','Find NY-302-L1, which is missing from the marketplace file, and NY-DIRECT-1, marked direct in the books but also present in the marketplace data.'),
  'us-fl': byCountry('us-fl','Review Florida sales and refunds as separate events for the same order line.','Find the refund on FL-401-L1. The supplied tax amounts differ by USD 0.01. The matching sale on the same order line is not merged into the refund.')
});
const casesOwn = (x) => typeof x==='string' && Object.hasOwn(CASES,x);
const csvBlob = (s) => new Blob([s], {type:'text/csv;charset=utf-8'});
const textSide = (position, amount='') => [position,amount].filter(Boolean).join(' · ');
const countSide = (source, count) => count>1 ? count+' source rows; first: '+source : source;
const ledgerSide = (rows) => rows.map(r=>'Row '+r.record+' · '+r.currency+' '+r.amount).join(' | ');
const money = (currency, value) => value===null?'':currency+' '+payoutDecimal(value);
const payoutStates = {'exact':'Exact match','short':'Bank below expected','over':'Bank above expected','no-bank':'Missing bank record','no-settlement':'Missing settlement','currency':'Currency differs','ambiguity':'Ambiguous bank records','repeated':'Possible repeated lines'};
const sets = Object.freeze({
  role: Object.freeze({practice:'Accounting practice',business:'Business or finance team',individual:'Individual',other:'Other'}),
  outcome: Object.freeze({yes:'Yes',maybe:'Maybe, with changes',no:'No'}),
  priority: Object.freeze({imports:'Use my accounting exports',clarity:'Explain results more clearly',handoff:'Improve the reviewer report',country:'Add a country or workflow',other:'Something else'})
});
export const FEEDBACK_OPTIONS = sets;
export function feedbackLink(id, {role, outcome, priority}){
  if(!casesOwn(id)||!Object.hasOwn(sets.role,role)||!Object.hasOwn(sets.outcome,outcome)||!Object.hasOwn(sets.priority,priority))return null;
  const m=CASES[id];
  const body=['TaxPulse Global beta feedback ('+VERSION+')','Case: '+m.name+' / '+m.title,'Role: '+sets.role[role],'Would I use this workflow again? '+sets.outcome[outcome],'Most important improvement: '+sets.priority[priority],'','Optional feedback (please do not include names, identifiers, client data, files or screenshots):',''].join('\r\n');
  return 'mailto:'+FEEDBACK_ADDRESS+'?subject='+encodeURIComponent('TaxPulse Global beta feedback')+'&body='+encodeURIComponent(body);
}
export async function runCase(id){
  if(!casesOwn(id))throw new Error('Choose one of the example cases.');
  if(id==='replay'){
    const rows = compareRevisions(parseRecords(replayDemo.prior),parseRecords(replayDemo.revised));
    const report = {context:replayContext(replayDemo.organization,replayDemo.period),source:'Fictional beta example',rows,active:new Map(),stale:new Map()};
    return {rows:rows.map(x=>({ref:x.reference,status:replayTypes[x.kind],check:x.kind!=='unchanged',a:ledgerSide(x.prior),b:ledgerSide(x.revised),detail:sameCurrencyDelta(x)})), export:()=>csvBlob(replayCsv(report))};
  }
  if(id==='payouts'){
    // Use a multi-currency fictional sample to exercise payout comparisons.
    const settlement='settlement_reference,currency,type,amount\nPAY-101,INR,sale,10000\nPAY-101,INR,refund,-1000\nPAY-101,INR,fee,-250\nPAY-101,INR,fee_tax,-45\nPAY-102,GBP,sale,100\nPAY-102,GBP,fee,-5\nPAY-103,USD,sale,88.35\nPAY-103,USD,fee,-2.37\n';
    const bank='settlement_reference,currency,amount\nPAY-101,INR,8700\nPAY-102,GBP,95\nPAY-103,EUR,85.98\n';
    const rows = inspectPayouts(settlement,bank);
    return {rows:rows.map(x=>({ref:x.ref+' · '+x.currency,status:payoutStates[x.status],check:x.status!=='exact',
      a:textSide(x.settlement.length?'Rows '+x.settlement.map(r=>r.line).join(', '):'',money(x.currency,x.expected)),
      b:textSide(x.bank.length?'Rows '+x.bank.map(r=>r.line).join(', '):'',money(x.currency,x.actual)),
      detail:x.delta===null?(x.otherCurrencies.length?'Other supplied currency: '+x.otherCurrencies.join(', '):''):money(x.currency,x.delta)})),
      export:()=>csvBlob(payoutHandoff(rows,new Map(),{settlement:'fictional-settlement.csv',bank:'fictional-bank.csv'}))};
  }
  if(id==='in'||id==='in-revision'){
    const mode=id==='in'?'books':'revision', x=gstExample(mode);
    const map=Object.fromEntries([...REQUIRED,...OPTIONAL].map((k,i)=>[k,x.headers[i]]));
    const result=await runGST(x.a,x.b,{mode,recipient:x.recipient,period:x.period,books:{headers:x.headers,map,format:'india'}});
    return {rows:pageGST(result,{filter:'all'}).rows.map(r=>({ref:r.number,status:STATUSES[r.status],check:r.status!=='matched',
      a:r.a?textSide(r.a.source,r.a.gross?'INR '+r.a.gross:''):'',
      b:r.b?textSide(r.b.source,r.b.gross?'INR '+r.b.gross:''):'',detail:r.changes.join('; ')})),
      export:()=>exportGST(result)};
  }
  const x=countryExample(id), result=await runCountry(x.a,x.b,x.options), pack=PACKS[id];
  const describe=(s,c)=>s?textSide(countSide('CSV line '+s.line,c),s.remote||s.values.filter(Boolean).map(y=>pack.currency+' '+y).join(' / ')):'';
  return {sources:pack.market?pack.sources:[],rows:pageCountry(result,'all').rows.map(r=>({ref:r.ref,status:resultLabel(pack,r.state),check:r.state!=='ok'&&r.state!=='direct',
    a:describe(r.a,r.ac),b:describe(r.b,r.bc),detail:[r.kind,r.detail].filter(Boolean).join(' · ')})),export:()=>exportCountry(result)};
}
