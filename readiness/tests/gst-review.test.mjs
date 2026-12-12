import test from 'node:test';
import assert from 'node:assert/strict';
import {GST_BYTES,GST_ROWS,MONEY,readStrictJson,readPortal,runGST,pageGST,exportGST} from '../app/gst-review.mjs';
import {gstExample,exampleColumns} from '../app/gst-example.mjs';
import {inspectCsv} from '../app/bulk-csv.mjs';

const recipient='27ZZZZZ0000Z1Z0',supplier='29ZZZZZ1111Z1Z0';
const portal=(docdata,more={})=>new File([JSON.stringify({data:{gstin:recipient,rtnprd:'102026',docdata,...more}})],'redacted-shape.json');
const invoice=(changes={})=>({inum:'N-01',dt:'01-10-2026',val:118,txval:100,igst:18,...changes});
const section=(inv,ctin=supplier)=>({b2b:[{ctin,inv}]});
const file=(rows,name='purchase.csv')=>new File([[exampleColumns.join(','),...rows].join('\r\n')],name);
const record=(updates={})=>[supplier,'INV','N-01','2026-10-01',118,100,18,0,0,0,recipient,'102026'].map((x,i)=>Object.hasOwn(updates,i)?updates[i]:x).join(',');
const map=Object.fromEntries(['supplier','type','number','date',...MONEY,'recipient','period'].map((k,i)=>[k,exampleColumns[i]]));
const options=(mode='books')=>({mode,recipient,period:'2026-10',books:{headers:exampleColumns,map,encoding:'utf-8',separator:'comma',format:'india'}});

test('review validates example scopes and proves every accepted position is accounted for',async()=>{
 const {a,b}=gstExample('books');
 const run=await runGST(a,b,options());
 assert.deepEqual(run.summary.counts,{changed:1,left:1,right:1,duplicate:1,uncertain:0,manual:0,matched:2,limited:0});
 assert.deepEqual(run.summary.files.map(f=>[f.records,f.accepted,f.rejected,f.excluded]),[[6,6,0,0],[5,5,0,0]]);
 assert.deepEqual(run.summary.files.map(f=>f.totals.gross),['944.00','648.00']);
 const account=Object.values(run.entries).flat().reduce((n,r)=>[n[0]+r.a.length,n[1]+r.b.length],[0,0]);
 assert.deepEqual(account,[6,5]);
 assert.equal(run.summary.partial,false);
 assert.equal(run.summary.files[0].sha256.length,64);
 assert.notEqual(run.summary.files[0].sha256,run.summary.files[1].sha256);
 assert.equal(run.entries.matched.some(x=>x.a[0].number==='0007'),true);
 const changed=pageGST(run,{filter:'changed'}).rows[0];
 assert.deepEqual(changed.changes,['Document value']);
 assert.deepEqual(changed.details,[['Document value','236.00','235.00']]);
});
test('report confirms revision matched by section and reports changed, new, and missing records',async()=>{
 const {a,b}=gstExample('revision');
 const r=await runGST(a,b,options('revision'));
 assert.deepEqual(r.summary.counts,{changed:1,left:1,right:1,duplicate:1,uncertain:0,manual:0,matched:2,limited:0});
 assert.equal(r.entries.right[0].b[0].number,'NEW');
 assert.equal(r.entries.left[0].a[0].number,'0080');
});
test('different GSTIN or period aborts, including mapped register scope',async()=>{
 const a=portal(section([invoice()]));
 await assert.rejects(runGST(a,file([record()]),{...options(),period:'2026-11'}),/No comparison/);
 await assert.rejects(runGST(a,file([record({10:'28ZZZZZ0000Z1Z0'})]),options()),/entity or reporting period/);
 await assert.rejects(runGST(a,file([record({11:'112026'})]),options()),/entity or reporting period/);
 await assert.rejects(runGST(a,portal(section([invoice()]),{rtnprd:'112026'}),options('revision')),/No comparison/);
 await assert.rejects(readPortal(portal(section([invoice()]),{fp:'112026'})),/conflicting/);
});
test('unmapped register scope is disclosed as a reviewer declaration',async()=>{
 const opts=options();opts.books.map={...map,recipient:'',period:''};
 const r=await runGST(portal(section([invoice()])),file([record()]),opts);
 assert.deepEqual(r.summary.files[1].scope,{recipient:'declared by reviewer',period:'declared by reviewer'});
});
test('document date, credit/debit type, exact ID case and tax components cannot silently match',async()=>{
 const a=portal(section([invoice(),invoice({inum:'MixedCase'}),invoice({inum:'with-date'}),invoice({inum:'tax-shift',igst:0,cgst:9,sgst:9})]));
 const b=file([record({1:'CRN'}),record({2:'mixedcase'}),record({2:'with-date',3:'2026-10-02'}),record({2:'tax-shift'})]);
 const r=await runGST(a,b,options());
 assert.deepEqual(r.summary.counts,{changed:2,left:2,right:2,duplicate:0,uncertain:0,manual:0,matched:0,limited:0});
 assert.deepEqual(r.entries.changed.find(x=>x.a[0].number==='tax-shift').changes,['IGST','CGST','SGST / UTGST']);
});
test('amendments must remain separate in books review and revision retains original identity',async()=>{
 const amend=invoice({oinum:'OLD-1',oidt:'15-09-2026'});
 const a=portal({...section([invoice()]),b2ba:[{ctin:supplier,inv:[amend]}]});
 const books=await runGST(a,file([record()]),options());
 assert.equal(books.summary.counts.matched,1);
 assert.equal(books.summary.counts.manual,1);
 assert.equal(books.entries.manual[0].a[0].oldNumber,'OLD-1');
 const newer=portal({...section([invoice()]),b2ba:[{ctin:supplier,inv:[{...amend,oinum:'OLD-2',itcavl:'N'}]}]});
 const r=await runGST(a,newer,options('revision'));
 assert.equal(r.summary.counts.matched,1);
 assert.deepEqual(r.entries.changed[0].changes,['Original document','Source itcavl']);
});
test('duplicate groups do not pair; export retains all positions; partial coverage is visible',async()=>{
 const a=portal({...section(Array.from({length:6},()=>invoice())),ecom:[{opaque:true}]});
 const r=await runGST(a,file([record(),record({2:'damaged',5:'amount?'})]),options());
 assert.equal(r.summary.partial,true);
 assert.equal(r.summary.counts.duplicate,1);
 assert.equal(r.summary.counts.matched,0);
 assert.deepEqual(r.summary.files.map(f=>[f.records,f.accepted,f.rejected,f.excluded]),[[6,6,0,1],[2,1,1,0]]);
 assert.deepEqual(pageGST(r,{filter:'issues'}).issues.map(x=>x.kind),['Excluded scope','Rejected record']);
 assert.match(await exportGST(r).text(),/\/docdata\/b2b\/0\/inv\/5/);
});
test('unsafe exported user text is escaped and accepted totals preserve exact amounts',async()=>{
 const a=portal(section([invoice({inum:'=SUM(1,2)',val:'118.000001',items:[{txval:'50.000001',iamt:9},{txval:50,igst:9}],txval:'100.000001',igst:18})]));
 const b=file([record({2:'"=SUM(1,2)"',4:'118.000001',5:'100.000001'})],'=example.csv');
 const r=await runGST(a,b,options());
 assert.equal(r.summary.counts.matched,1);
 assert.equal(r.summary.files[0].totals.taxable,'100.000001');
 const csv=await exportGST(r).text();
 assert.match(csv,/"'=SUM\(1,2\)"/);assert.match(csv,/"'=example.csv"/);
});
test('GST JSON rejects duplicate keys, corrupt structure, over-depth, and lossy amount literals',async()=>{
 for(const s of ['{"x":1,"\\u0078":2}','{"x":[1,]}','{"x":01}','{ "docdata": {} } null','['.repeat(34)+'null'+']'.repeat(34)])assert.throws(()=>readStrictJson(s),/Invalid JSON/);
 const base=JSON.stringify({gstin:recipient,rtnprd:'102026',docdata:section([invoice()])});
 const tooFine=new File([base.replace('"val":118','"val":118.00000000000001')],'precision.json');
 const x=await readPortal(tooFine);
 assert.equal(x.rows.length,0);assert.match(x.rejected[0].reason,/Invalid document value/);
 await assert.rejects(readPortal(portal({b2b:{}})),/malformed/);
 await assert.rejects(readPortal(portal({b2b:[{ctin:supplier}]})),/malformed/);
 await assert.rejects(readPortal(new File([new Uint8Array([255,254,5])],'bad.json')),/UTF-8/);
 await assert.rejects(readPortal({size:GST_BYTES+1,stream(){}}),/24 MiB/);
});
test('mixed flat and item totals cannot cancel or produce a false exact match',async()=>{
 const x=await readPortal(portal(section([invoice({items:[{txval:101,igst:18}]})])));
 assert.equal(x.rows.length,0);assert.match(x.rejected[0].reason,/totals disagree/);
});
test('untrusted export with unsupported sections or known pagination cannot look complete',async()=>{
 const a=portal({...section([invoice()]),unknown:[{}]},{totalFiles:2});
 const r=await runGST(a,file([record()]),options());
 assert.equal(r.summary.partial,true);
 assert.equal(r.summary.files[0].excluded,2);
 assert.equal(r.summary.counts.matched,1);
});
test('empty/rejected sources never look fully covered; changed header and ambiguous map are blocked',async()=>{
 const a=portal(section([invoice()]));
 const r=await runGST(a,file([]),options());assert.equal(r.summary.partial,true);
 const command=options();command.books.map={...map,supplier:map.type};
 await assert.rejects(runGST(a,file([record()]),command),/distinct column/);
 const altered=new File([exampleColumns.join(',').replace('Document type','Type')+'\n'+record()],'changed-header.csv');
 assert.equal((await inspectCsv(altered))[1],'Type');
 await assert.rejects(runGST(a,altered,options()),/confirm/);
});
test('50,000 record size limit is enforced on both sources with normal-shaped inputs',async()=>{
 const row=invoice();const a=portal(section(Array(GST_ROWS+1).fill(row)));
 await assert.rejects(readPortal(a),/50,000/);
 await assert.rejects(runGST(portal(section([row])),file(Array(GST_ROWS+1).fill(record())),options()),/50,000/);
});
test('content after a quoted newline retains correct physical provenance',async()=>{
 const row=record({2:'"line\nbreak"'});
 const r=await runGST(portal(section([invoice()])),file([row,record()]),options());
 assert.equal(r.summary.files[1].rejected,1);
 assert.equal(r.issues[0].source,'CSV line 2');
 assert.equal(r.entries.matched[0].b[0].source,'CSV line 4');
});
