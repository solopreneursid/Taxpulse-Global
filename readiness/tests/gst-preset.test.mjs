import test from 'node:test';
import assert from 'node:assert/strict';
import {D365,D365_LABEL,inspectGSTBooks,d365Period} from '../app/gst-preset.mjs';
import {runGST,pageGST,exportGST} from '../app/gst-review.mjs';
import {gstExample} from '../app/gst-example.mjs';

function csvFile(raw){return new File([raw],'d365-register.csv',{type:'text/csv'});}
const {a,b,recipient,period}=gstExample('books',D365);
const start={preset:D365,separator:'comma',encoding:'utf-8',format:'india'};
const options=async file=>({mode:'books',recipient,period,books:{...start,headers:(await inspectGSTBooks(file,start)).headers}});
const example=await b.text();
const put=(raw)=>csvFile(raw+'\n');
test('documented Dynamics preset reads the workbook-style preamble and original line positions',async()=>{
 const header=await inspectGSTBooks(b,start);
 assert.equal(header.preset,D365);
 assert.equal(header.line,3);
 assert.equal(header.metadata.recipient,recipient);
 assert.equal(header.metadata.period,'October');
 assert.equal(header.metadata.fy,'2026-27');
 assert.match(header.headers[header.map.taxable],/Taxable value \(₹\)/);
 const r=await runGST(a,b,await options(b));
 assert.deepEqual(r.summary.counts,{changed:1,left:1,right:1,duplicate:1,uncertain:0,manual:0,matched:0,limited:1});
 assert.equal(r.summary.files[1].preset,D365_LABEL);
 assert.deepEqual(r.summary.files[1].scope,{recipient:'checked in export header',period:'checked in export header'});
 assert.equal(r.summary.files[1].totals.taxable,'450.00');
 assert.equal(r.summary.files[1].totals.gross,null);
 assert.equal(r.summary.grossCompared,false);
 assert.equal(r.summary.partial,false);
 assert.equal(r.entries.limited[0].b[0].source,'CSV line 4');
 assert.equal(r.entries.limited[0].b[0].number,'0007');
 const d=pageGST(r,{filter:'changed'}).rows[0];
 assert.deepEqual(d.details,[['IGST','36.00','35.00']]);
 assert.equal(pageGST(r,{filter:'exceptions'}).total,4);
 const report=await exportGST(r).text();
 assert.match(report,/Not supplied by the register/);
 assert.match(report,/"0007".*"CSV line 4"/);
});
test('understated total tax and non-B2B rows are traceable, never accepted',async()=>{
 const rows=example.split('\n');
 const invalid=rows[3].replace(',100,18,18,',',100,18,17,');
 const unsupported=rows[4].replace(',B2B,Invoice,',',SEZWP,Invoice,');
 const file=put([rows[0],rows[1],rows[2],invalid,unsupported,rows[5]].join('\n'));
 const r=await runGST(a,file,await options(file));
 assert.equal(r.summary.partial,true);
 assert.deepEqual(r.summary.files.map(f=>[f.records,f.accepted,f.rejected,f.excludedRows]),[[5,5,0,0],[3,1,1,1]]);
 assert.deepEqual(r.issues.map(x=>[x.kind,x.source]),[['Rejected record','CSV line 4'],['Excluded record','CSV line 5']]);
 assert.match(r.issues[0].reason,/four exported tax components/);
});
test('unsupported portal note or subtype appears as an excluded record',async()=>{
 const shape=JSON.parse(await a.text());
 shape.data.docdata.b2b[0].inv[0].typ='DE';
 const file=new File([JSON.stringify(shape)],'gstr-2b.json');
 const r=await runGST(file,b,await options(b));
 assert.equal(r.summary.partial,true);
 assert.equal(r.summary.files[0].excludedRows,1);
 assert.match(r.issues[0].source,/\/inv\/0/);
 assert.equal(r.entries.limited.length,0);
});
test('wrong scope in the export preamble, misleading fiscal year or a per-row scope mismatch stops review',async()=>{
 for(const file of [
   put(example.replace('October','January')),
   put(example.replace(recipient,'28ZZZZZ0000Z1Z0')),
   put(example.replace('2026-27','2026-28')),
   put(example.replace('October','2025-10'))
 ])await assert.rejects(async()=>runGST(a,file,await options(file)),/different GSTIN|invalid Dynamics financial year|conflicts/i);
 const rows=example.split('\n');
 const withRowScope=put([...rows.slice(0,2),rows[2]+',GSTIN of recipient,Return period,',rows[3]+',28ZZZZZ0000Z1Z0,102026'].join('\n'));
 await assert.rejects(runGST(a,withRowScope,await options(withRowScope)),/different entity/);
 assert.equal(d365Period({fy:'2026-27',period:'January'}),'2027-01');
 assert.equal(d365Period({fy:'2026-2027',period:'Mar'}),'2027-03');
 assert.equal(d365Period({fy:'2026-27',period:'Apr'}),'2026-04');
});
test('manual and named formats are separate; malformed, duplicated or changed headers do not auto-map',async()=>{
 const required=csvFile(example.replace(' *', '').replace(' (₹) *','').replace('Integrated tax','Tax Amount'));
 await assert.rejects(inspectGSTBooks(required,start),/exactly one Integrated tax/);
 const duplicate=csvFile(example.replace('Trade/Legal name','GSTIN of supplier'));
 await assert.rejects(inspectGSTBooks(duplicate,start),/duplicate/);
 const changed=csvFile(example.replace('Trade/Legal name','A different name'));
 await assert.rejects(runGST(a,changed,await options(b)),/confirm/);
 const manual=csvFile(example.split('\n').slice(2).join('\n'));
 const r=await runGST(a,manual,await options(manual));
 assert.deepEqual(r.summary.files[1].scope,{recipient:'declared by reviewer',period:'declared by reviewer'});
 const original=await inspectGSTBooks(gstExample('books').b,{preset:''});
 assert.equal(original.preset,'');
 assert.ok(original.headers.includes('Document value'));
});
