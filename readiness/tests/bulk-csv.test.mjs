import assert from 'node:assert/strict';
import test from 'node:test';
import {MAX_BYTES, csvRecords, inspectCsv,exactAmount,reconcileBulk,pageBulk,exportBulk,makeBenchmark,validateFile} from '../app/bulk-csv.mjs';

test('streams CSV across byte, quote, multiline and CRLF boundaries with physical provenance',async()=>{
 const text='\uFEFFID,Amount,Note\r\n 0001,"1,000.21","hello\r\nworld ""quotes"""\r\n0002,0,éxtra\r\n';
 const bytes=new TextEncoder().encode(text);
 const file={size:bytes.length,stream:()=>new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}})};
 const rows=[];
 for await(const r of csvRecords(file))rows.push(r);
 assert.deepEqual(rows.map(r=>r.line),[1,2,4]);
 assert.deepEqual(rows[1].values,[' 0001','1,000.21','hello\nworld "quotes"']);
 assert.equal(rows[2].values[2],'éxtra');
});
test('requires explicit format with exact high-value decimals and credit signs',()=>{
 assert.equal(exactAmount('1.234,56','comma'),1234560000n);
 assert.equal(exactAmount('(12,34,567.89)','india'),-1234567890000n);
 assert.equal(exactAmount('9,007,199,254,740,993.000001'),9007199254740993000001n);
 assert.throws(()=>exactAmount('12,34','dot'),/invalid/);
 assert.throws(()=>exactAmount('1.22e5'),/invalid/);
 assert.throws(()=>exactAmount('1,23,456.12','dot'),/invalid/);
});
test('inspects semicolon headers and Windows-1252 and refuses duplicate or malformed headers',async()=>{
 const legacy=new Blob([Uint8Array.from([82,233,102,59,65,109,116,10,49,59,50])]);
 assert.deepEqual(await inspectCsv(legacy,{separator:'semicolon',encoding:'windows-1252'}),['Réf','Amt']);
 await assert.rejects(inspectCsv(legacy,{separator:'semicolon'}),/encoding/);
 await assert.rejects(inspectCsv(new Blob(['Amount,amount\n'])),/unique/);
 await assert.rejects(inspectCsv(new Blob(['a;"unfinished'] ),{separator:'semicolon'}),/not closed/);
 assert.throws(()=>validateFile({size:MAX_BYTES+1,stream(){}}),/50 MiB/);
});
test('maps unequal layouts and reports partial rejected rows without guessing',async()=>{
 const a=new Blob(['Ref,Amt\n0001,1.234\n=ID,9\nD,2\nD,2\nC,6\nOnly A,11\nBad,value\n']);
 const b=new Blob(['CCY;B amount;ID\nGBP;1,234000;0001\nGBP;8;=ID\nGBP;4;D\nUSD;6;C\nGBP;2;Only B\n']);
 const setup={a:{map:{reference:'Ref',amount:'Amt',fixedCurrency:'GBP'}},b:{separator:'semicolon',map:{reference:'ID',amount:'B amount',currency:'CCY',format:'comma'}}};
 const r=await reconcileBulk(a,b,setup);
 assert.deepEqual(r.counts,{matched:1,'counterpart-rejected':0,changed:1,'only-a':1,'only-b':1,currency:1,duplicate:1});
 assert.equal(r.summary.partial,true);
 assert.equal(r.summary.a.rejected,1);
 assert.equal(pageBulk(r,{filter:'all',query:'0001'}).rows[0].a.amount,'1.234');
 assert.equal(pageBulk(r,{filter:'all',query:'=ID'}).rows[0].delta,'-1');
 assert.match(await exportBulk(r,'all').text(),/Partial: at least one rejected row/);
 assert.match(await exportBulk(r,'exceptions').text(),/"'=ID"/);
 assert.match(await exportBulk(r,'rejects').text(),/"A","File A","8","Amount is invalid/);
});
test('second keys disambiguate repeated references, both files must map them',async()=>{
 const a=new Blob(['ID,Vendor,Amount\n007,A,10\n007,B,15\n']);
 const b=new Blob(['Number,Vendor,Net\n007,A,10\n007,B,15\n']);
 const setup={a:{map:{reference:'ID',key2:'Vendor',amount:'Amount',fixedCurrency:'INR'}},b:{map:{reference:'Number',key2:'Vendor',amount:'Net',fixedCurrency:'INR'}}};
 const report=await reconcileBulk(a,b,setup);
 assert.equal(report.counts.matched,2);
 await assert.rejects(reconcileBulk(a,b,{a:setup.a,b:{map:{...setup.b.map,key2:''}}}),/second key/);
});
test('100,000 rows per file with hand-verifiable changes and paging',async()=>{
 const data=makeBenchmark(100_000);
 const r=await reconcileBulk(data.a,data.b,data.setup);
 assert.equal(r.counts.matched,99900);
 assert.equal(r.counts.changed,100);
 assert.equal(r.summary.partial,false);
 assert.equal(pageBulk(r,{offset:50}).rows.length,50);
 assert.equal(pageBulk(r,{filter:'all',offset:99_999}).rows.length,1);
 assert.equal(pageBulk(r,{filter:'all',query:'TX99999'}).total,1);
});

const linkSetup=()=>({map:{reference:'ID',key2:'Vendor',amount:'Amount',currency:'CCY'}});
const fixture=(lines)=>new Blob(['ID,Vendor,Amount,CCY\n'+lines.join('\n')+'\n']);

test('known rejected counterparts are separate from missing records in both directions',async()=>{
 const r=await reconcileBulk(
   fixture(['A-BAD,X,5,GBP','B-BAD,X,invalid,GBP','CLEAN,X,1,GBP','TRULY-MISSING,X,1,GBP']),
   fixture(['A-BAD,X,invalid,GBP','B-BAD,X,5,GBP','CLEAN,X,1,GBP']),
   {a:linkSetup(),b:linkSetup()});
 assert.deepEqual(r.counts,{matched:1,'counterpart-rejected':2,changed:0,'only-a':1,'only-b':0,currency:0,duplicate:0});
 assert.equal(r.summary.exceptions,3);
 assert.equal(r.summary.partial,true);
 const page=pageBulk(r,{filter:'counterpart-rejected'});
 assert.equal(page.total,2);
 assert.equal(page.rows[0].status,'Counterpart rejected');
 assert.deepEqual(page.rows[0].rejectedB,{count:1,lines:'2'});
 assert.deepEqual(page.rows[1].rejectedA,{count:1,lines:'3'});
 assert.equal(page.rows[0].b,null);
 assert.equal(page.rows[0].delta,'');
 assert.equal(pageBulk(r,{filter:'only-a'}).rows[0].reference,'TRULY-MISSING');
 const exp=await exportBulk(r,'exceptions').text();
 assert.match(exp,/"A-BAD","X","Counterpart rejected"/);
 assert.match(exp,/"B rejected count","B first rejected source lines"/);
 assert.match(exp,/"A-BAD".*"1","2"\r\n/);
 const rejected=await exportBulk(r,'rejects').text();
 assert.match(rejected,/"B","File B","2","Amount is invalid[^"]*","A-BAD","X"/);
});

test('reject linkage masks a tempting auto-match and requires a complete exact mapped key',async()=>{
 const r=await reconcileBulk(
   fixture(['TRUE,X,1,GBP','TRUE,Y,1,GBP','WRONG-WIDTH,X,1,GBP','NO-KEY,X,1,GBP','KEEP-CASE,X,1,GBP','BOTH-BAD,X,bad,GBP']),
   fixture(['TRUE,X,1,GBP','TRUE,X,1,??','TRUE,Y,1,GBP','WRONG-WIDTH,X,bad','NO-KEY,,bad,GBP',
     'keep-case,X,bad,GBP','BOTH-BAD,X,bad,GBP']),
   {a:linkSetup(),b:linkSetup()});
 assert.equal(r.counts.matched,1);
 assert.equal(r.counts['counterpart-rejected'],1);
 assert.equal(r.counts['only-a'],3);
 assert.equal(r.summary.b.rejected,5);
 const [one]=pageBulk(r,{filter:'counterpart-rejected',query:'true'}).rows;
 assert.equal(one.key2,'X');
 assert.equal(one.a.amount,'1');
 assert.equal(one.b.amount,'1');
 assert.equal(one.delta,'');
 assert.deepEqual(one.rejectedB,{count:1,lines:'3'});
 assert.equal(pageBulk(r,{filter:'all',query:'BOTH-BAD'}).total,0);
});

test('rejected counts are complete, line lists bounded, and keys safe in CSV',async()=>{
 const r=await reconcileBulk(
   fixture(['=DANGER,X,5,GBP']),
   fixture(Array.from({length:10},()=> '=DANGER,X,bad,GBP')),
   {a:linkSetup(),b:linkSetup()});
 const [x]=pageBulk(r).rows;
 assert.deepEqual(x.rejectedB,{count:10,lines:'2, 3, 4, 5, 6, 7, 8, 9'});
 assert.equal(r.summary.b.rejected,10);
 const diagnostics=await exportBulk(r,'rejects').text();
 assert.equal(diagnostics.split('\r\n').filter(l=>l.includes('Amount is invalid')).length,10);
 assert.match(diagnostics,/"'=DANGER","X"/);
 assert.match(await exportBulk(r).text(),/"'=DANGER","X","Counterpart rejected"/);
});
