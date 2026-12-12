import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {GST_BYTES,runGST,pageGST,exportGST} from '../app/gst-review.mjs';
import {ledgerFixture,recipient,supplier,period,headers,mapping,capacityFixture} from '../qa/gst-fixtures.mjs';

const options={mode:'books',recipient,period,books:{headers,map:mapping}};
const ledgerTotals=[
 {gross:'277.370003',taxable:'224.000003',igst:'38.32',cgst:'4.50',sgst:'4.50',cess:'6.05'},
 {gross:'249.050003',taxable:'200.000003',igst:'34.00',cgst:'9.00',sgst:'0.00',cess:'6.05'}
];

test('hand-calculated books control: signed notes, split tax, suppliers, exceptions and all exact totals',async()=>{
 const {a,b}=ledgerFixture(),r=await runGST(a,b,options);
 assert.equal(r.summary.partial,true);
 assert.deepEqual(r.summary.counts,{changed:1,left:1,right:1,duplicate:0,uncertain:1,manual:1,matched:3,limited:0});
 assert.deepEqual(r.summary.files.map(f=>[f.records,f.accepted,f.rejected,f.excluded,f.excludedRows]),[[8,7,1,1,0],[7,6,1,0,0]]);
 assert.deepEqual(r.summary.files.map(f=>f.totals),ledgerTotals);
 for(const [i,file] of [a,b].entries())assert.equal(r.summary.files[i].sha256,createHash('sha256').update(new Uint8Array(await file.arrayBuffer())).digest('hex'));
 assert.deepEqual(pageGST(r,{filter:'changed'}).rows[0].details,[['CGST','4.50','9.00'],['SGST / UTGST','4.50','0.00']]);
 assert.match(r.entries.uncertain[0].changes[0],/File 1 \/docdata\/b2b\/0\/inv\/2/);
 assert.equal(r.entries.matched.filter(x=>x.a[0].number==='0007').length,2);
 for(const [i,f] of r.summary.files.entries()){
   const positions=Object.values(r.entries).flat().flatMap(x=>x[i?'b':'a'].map(y=>y.source));
   assert.equal(new Set(positions).size,f.accepted);
   assert.equal(positions.length,f.accepted);
   assert.equal(f.records,f.accepted+f.rejected+f.excludedRows);
 }
 const csv=await exportGST(r).text();
 assert.ok(csv.includes('"-100.00","-18.00"'));
 assert.ok(csv.includes('"277.370003"'));
 assert.equal(csv.split('\r\n').filter(x=>x.startsWith('"Related row could not be read"')).length,2);
 assert.ok(csv.includes('"Rejected record","","","","Invalid taxable amount'));
});
test('hand-calculated revision control: original reference, document value and tax changes are separate',async()=>{
 const {a,c}=ledgerFixture(),r=await runGST(a,c,{...options,mode:'revision'});
 assert.equal(r.summary.counts.changed,1);
 assert.equal(r.summary.counts.uncertain,1);
 assert.deepEqual(r.summary.files[1].totals,{...ledgerTotals[0],gross:'278.550003',igst:'39.50'});
 assert.deepEqual(pageGST(r,{filter:'changed'}).rows[0].details,[['Document value','51.92','53.10'],['IGST','7.92','9.10'],['Original document','SEP-7 · 2026-09-01','SEP-8 · 2026-09-01']]);
});
test('identifiable rejected register row blocks a false exact or missing-side result',async()=>{
 const {a,b}=ledgerFixture();
 const text=await b.text();
 const valid=[supplier,'INV','QA-PORTAL','2026-10-01','11.8','10','1.8','0','0','0',recipient,'102026'].join(',');
 const invalid=valid.replace(',11.8,',',invalid,');
 for(const rows of [[invalid],[valid,invalid]]){
   const r=await runGST(a,new File([text+'\r\n'+rows.join('\r\n')],'ledger.csv'),options);
   assert.equal(r.summary.counts.left,0);
   assert.equal(r.summary.counts.uncertain,2);
   assert.equal(r.summary.counts.matched,3);
 }
});
test('near-byte-ceiling books and statement exercise the record and byte bounds together',async()=>{
 const {a,b}=capacityFixture();
 for(const f of [a,b])assert.ok(f.size>GST_BYTES*0.9&&f.size<=GST_BYTES,f.name+' is '+f.size+' bytes');
 const r=await runGST(a,b,{...options,books:{...options.books,headers:[...headers,'Export note']}});
 assert.deepEqual(r.summary.counts,{changed:500,left:0,right:0,duplicate:0,uncertain:0,manual:0,matched:49500,limited:0});
 assert.deepEqual(r.summary.files.map(f=>[f.records,f.accepted,f.rejected,f.totals.gross,f.totals.igst]),[[50000,50000,0,'5900000.00','900000.00'],[50000,50000,0,'5899500.00','900000.00']]);
 await assert.rejects(runGST(a,new File([new Uint8Array(GST_BYTES+1)],'too-large.csv'),options),/24 MiB/);
});
