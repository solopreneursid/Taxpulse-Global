import test from 'node:test';
import assert from 'node:assert/strict';
import {readUKVATWorkbook} from '../app/uk-vat-xlsx.mjs';
import {csvRecords} from '../app/bulk-csv.mjs';
import {makeUKVATFixture,makeCompressedUKVATFixture} from '../qa/uk-vat-xlsx-fixture.mjs';

const read=async opt=>readUKVATWorkbook(makeUKVATFixture(opt));
const collect=async file=>{const rows=[];for await(const row of csvRecords(file,{separator:'comma',encoding:'utf-8'})) rows.push(row.values);return rows;};

test('extracts one visible fictional nine-box grid as a local UTF-8 CSV with source cells',async()=>{
  const out=await read({sheetName:"UK VAT Return - O'Brien"});
  assert.ok(out.file instanceof File);
  assert.match(out.file.name,/\.csv$/);
  assert.equal(out.sheetName,"UK VAT Return - O'Brien");
  const data=await collect(out.file);
  assert.deepEqual(data[0],['reference','amount','workbook_source']);
  assert.deepEqual(data[1],['BOX1','1250.5',"'UK VAT Return - O''Brien'!B2"]);
  assert.deepEqual(data.at(-1),['BOX9','0',"'UK VAT Return - O''Brien'!B10"]);
  assert.deepEqual(out.positions[1],{reference:'BOX2',cell:'B3'});
  assert.match(out.warnings.join(' '),/Native Xero workbook compatibility has not been qualified/);
});

test('reads stored and bounded DEFLATE ZIP packages, data descriptors and shared rich strings',async()=>{
  const file=await makeCompressedUKVATFixture({descriptor:true,shared:true});
  const out=await readUKVATWorkbook(file);
  const data=await collect(out.file);
  assert.equal(out.positions.length,9);
  assert.deepEqual(data.map(x=>x[0]),['reference',...Array.from({length:9},(_,i)=>'BOX'+(i+1))]);
  assert.equal(data[5][1],'1150.25');
  assert.equal(data[7][1],'3200');
});

test('reads a labeled nine-box summary with an explicit UK VAT title and one amount column',async()=>{
  const out=await read({layout:'labeled',sheetName:'Schedule',title:'UK VAT Return Summary'});
  assert.equal(out.positions[0].cell,'C2');
  assert.equal(out.positions[8].cell,'C10');
  await assert.rejects(read({layout:'labeled',sheetName:'Schedule'}),/No supported VAT Return grid/);
  await assert.rejects(read({layout:'labeled',extraAmount:true}),/exactly one amount column/);
});

test('retains exact signed values and expands numeric exponents without binary rounding',async()=>{
  const amounts=['-900719925474099.123456','-1.23456E-1','5E+10','-99.30','0','-0.00','0.000001','1000000000000000','148.01'];
  const data=await collect((await read({amounts,textBox:4})).file);
  assert.deepEqual(data.slice(1).map(x=>x[1]),['-900719925474099.123456','-0.123456','50000000000','-99.3','0','0','0.000001','1000000000000000','148.01']);
  await assert.rejects(read({amounts:[...amounts.slice(0,8),'0.0000001']}),/precision|fractional digits/);
  await assert.rejects(read({amounts:[...amounts.slice(0,8),'79.98999999999999']}),/BOX9 \(B10\).*fractional digits.*No rounding.*confirmed amount in the CSV template/);
  await assert.rejects(read({amounts:[...amounts.slice(0,8),'12345678901234567']}),/whole or 6 fractional digits/);
  await assert.rejects(read({amounts:[...amounts.slice(0,8),'1,500.62'],textBox:9}),/plain decimal/);
});

test('rejects missing, duplicate, blank or ambiguous amounts and only uses visible grids',async()=>{
  await assert.rejects(read({missingBox:4}),/missing a box/);
  await assert.rejects(read({duplicateBox:4}),/repeats a box/);
  await assert.rejects(read({blankBox:4}),/BOX4 \(B5\) has no amount/);
  await assert.rejects(read({extraAmount:true}),/exactly one amount column/);
  await assert.rejects(read({secondGrid:true}),/More than one possible/);
  await assert.rejects(read({hiddenBox:8}),/hidden or merged/);
  await assert.rejects(read({hiddenColumn:true}),/amount column|No supported/);
  await assert.rejects(read({merge:true}),/hidden or merged/);
  assert.equal((await read({secondGrid:true,secondHidden:true})).positions.length,9);
});

test('does not use cached or uncached formulas, errors, or numbers displayed as dates',async()=>{
  await assert.rejects(read({formulaBox:3}),/uses a formula/);
  await assert.rejects(read({formulaBox:3,noCache:true}),/uses a formula/);
  await assert.rejects(read({errorBox:3}),/non-amount cell/);
  await assert.rejects(read({dateBox:3}),/a date/);
});

test('fails closed on unsupported content, external relationships and malformed XML',async()=>{
  await assert.rejects(read({macro:true}),/no external links|non-macro/);
  await assert.rejects(read({external:true}),/no external links/);
  await assert.rejects(read({doctype:true}),/XML part is malformed/);
  await assert.rejects(read({wrongNamespace:true}),/XML part is malformed/);
  await assert.rejects(read({filename:'Legacy VAT.xls'}),/Only non-macro \.xlsx/);
});

test('fails closed on corrupt workbook, unused-part CRC error and declared expansion limits',async()=>{
  await assert.rejects(read({corrupt:true}),/ZIP package is incomplete or corrupt/);
  await assert.rejects(read({extraPayload:true,corrupt:'custom/payload.xml'}),/ZIP package is incomplete or corrupt/);
  const tooMuch=await makeCompressedUKVATFixture({oversized:true});
  await assert.rejects(readUKVATWorkbook(tooMuch),/too large or expands/);
  const fixed=makeUKVATFixture();
  await assert.rejects(readUKVATWorkbook(new File([fixed.slice(0,-1)],'cut.xlsx')),/ZIP package is incomplete or corrupt/);
  const huge={name:'large.xlsx',size:12*1024*1024+1,arrayBuffer:()=>{throw Error('should not load') }};
  await assert.rejects(readUKVATWorkbook(huge),/too large or expands/);
});
