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
 assert.deepEqual(r.counts,{matched:1,changed:1,'only-a':1,'only-b':1,currency:1,duplicate:1});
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
