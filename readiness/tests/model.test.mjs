import test from 'node:test';
import assert from 'node:assert/strict';
import {actualDate,daysUntil,shifted,demo,empty,parseBackup,validate,readiness,summary,selectObligations,handoffRows,cell,csv,compare,parseRecords,demoCsv,exceptionRows} from '../app/model.mjs';

test('requires real calendar dates and compares calendar days across DST',()=>{
  assert.equal(actualDate('2026-02-29'),false);
  assert.equal(actualDate('2024-02-29'),true);
  assert.equal(actualDate('2026-12-1'),false);
  assert.equal(actualDate('2026-13-01'),false);
  assert.equal(actualDate('0000-01-01'),false);
  assert.equal(daysUntil('2026-03-10','2026-03-07'),3);
  assert.equal(shifted('2026-12-31',1),'2027-01-01');
  assert.equal(daysUntil('2026-03-06','2026-03-07'),-1);
});

test('baseline summary counts active items only and filters by due window, owner and organization',()=>{
  const D='2026-12-11', w=demo(D);
  assert.deepEqual(summary(w,D),{overdue:1,due:6,ready:1,missing:13,active:8});
  assert.deepEqual(selectObligations(w,{today:D,window:'overdue'}).map(x=>x.id),['sample-b']);
  assert.equal(selectObligations(w,{today:D,window:'upcoming'}).length,6);
  assert.equal(selectObligations(w,{query:'meera',entity:'saffron'}).length,2);
  assert.equal(selectObligations(w,{status:'closed'})[0].id,'sample-f');
});

test('blocks unsupported backups, inconsistent relations, duplicate IDs and false readiness',()=>{
  const base=demo('2026-12-11');
  assert.deepEqual(parseBackup(JSON.stringify(base)),base);
  assert.throws(()=>parseBackup('not json'),/valid JSON/);
  assert.throws(()=>parseBackup(JSON.stringify({...base,version:2})),/not a supported/);
  assert.throws(()=>validate({...base,entities:[base.entities[0],base.entities[0]]}),/Duplicate/);
  assert.throws(()=>validate({...base,entities:[]}),/matching organization/);
  const o=base.obligations[0];
  assert.deepEqual(readiness(o),{required:3,done:2,missing:['Reconciliation notes'],ready:false});
  assert.throws(()=>validate({...base,obligations:[{...o,status:'ready'}]}),/required evidence/);
  assert.throws(()=>validate({...base,obligations:[{...o,status:'closed',evidence:[]}]}),/required evidence/);
  assert.throws(()=>validate({...base,obligations:[{...o,evidence:[{...o.evidence[0],reference:''}]}]}),/Add a reference/);
  assert.deepEqual(validate(empty()),empty());
});

test('escapes spreadsheet formulas and quotes, preserves generated numeric counts',()=>{
  assert.equal(cell(' =2+2'),"\"' =2+2\"");
  assert.equal(cell('a\"b'),'\"a\"\"b\"');
  assert.equal(cell(-2),'\"-2\"');
  const d='2026-12-11',w=demo(d);
  const rows=handoffRows(w,[w.obligations[1]],d);
  assert.equal(rows[1][6],-3);
  assert.match(csv(rows),/Fictional example/);
  assert.match(csv(rows),/Supporting records/);
  assert.match(csv(rows),/User-entered due date/);
});

test('parses decimals exactly and does not silently accept unknown file shape',()=>{
  const raw='\uFEFFreference,amount,currency\r\n"REF,1",0001.5000,inr\r\n"P ""n""",-0.00,eur';
  assert.deepEqual(parseRecords(raw),[
    {reference:'REF,1',amount:'1.5',currency:'INR',record:1},{reference:'P "n"',amount:'0',currency:'EUR',record:2}
  ]);
  assert.throws(()=>parseRecords('"reference,amount,currency"'),/headers/);
  assert.throws(()=>parseRecords('reference,amount,currency\nX,1e3,INR'),/decimal/);
  assert.throws(()=>parseRecords('reference,amount,currency\nX,1.0000001,INR'),/decimal/);
  assert.throws(()=>parseRecords('reference,amount,currency\n"X,1,INR'),/did not close/);
  assert.throws(()=>parseRecords('reference,amount,currency\nX,1,INR,Y'),/three fields/);
  assert.throws(()=>parseRecords('reference,amount,currency\nX,1,INR\nY,2,USD',1),/at most 1/);
});

test('reconciliation distinguishes duplicates, amount, currency and missing sides',()=>{
  const rows=compare(parseRecords(demoCsv('A')),parseRecords(demoCsv('B')));
  assert.deepEqual(rows.map(x=>x.type),['Match','Amount mismatch','Missing in B','Duplicate reference','Missing in A','Currency mismatch']);
  assert.equal(exceptionRows(rows).length,6);
  assert.deepEqual(rows[3].left.map(r=>r.record),[4,5]);
  assert.equal(exceptionRows(rows)[3][2],'4 | 5');
  assert.match(csv(exceptionRows(rows)),/Missing in A/);
  const A=parseRecords('reference,amount,currency\nABC,900719925474099.000001,INR');
  const B=parseRecords('reference,amount,currency\nABC,900719925474099.000002,INR');
  assert.equal(compare(A,B)[0].type,'Amount mismatch');
});
