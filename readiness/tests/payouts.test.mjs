import test from 'node:test';
import assert from 'node:assert/strict';
import {PAYOUT_EXAMPLE,SETTLEMENT_HEADER,BANK_HEADER,parsePayoutAmount,payoutDecimal,parsePayoutCsv,reconcilePayouts,inspectPayouts,payoutHandoff} from '../app/payouts.mjs';

const st=(...rows)=>[SETTLEMENT_HEADER.join(','),...rows].join('\n');
const bk=(...rows)=>[BANK_HEADER.join(','),...rows].join('\n');
const by=(rows,ref,currency='INR')=>rows.find(x=>x.ref===ref&&x.currency===currency);
const amount=(x)=>payoutDecimal(x);

test('payout example computes recorded components, expected credit, shortfall and clean match',()=>{
  const result=inspectPayouts(PAYOUT_EXAMPLE.settlement,PAYOUT_EXAMPLE.bank);
  const x=by(result,'PAY-101');
  assert.equal(x.status,'short');
  assert.equal(amount(x.expected),'8705');
  assert.equal(amount(x.actual),'8700');
  assert.equal(amount(x.delta),'-5');
  assert.deepEqual(Object.fromEntries(Object.entries(x.breakdown).map(([k,v])=>[k,amount(v)])),
    {sale:'10000',refund:'-1000',fee:'-250',fee_tax:'-45',adjustment:'0'});
  assert.deepEqual(x.settlement.map(r=>r.line),[2,3,4,5]);
  assert.equal(by(result,'PAY-102').status,'exact');
  assert.equal(by(result,'PAY-103').status,'no-bank');
  assert.equal(by(result,'PAY-205').status,'no-settlement');
});
test('arithmetic remains exact above safe JS integer range and down to one millionth',()=>{
  const rows=inspectPayouts(st('A,INR,sale,999999999999999.999999','A,INR,adjustment,-999999999999999.999998','A,INR,adjustment,0.000001'),bk('A,INR,0.000002'));
  assert.equal(rows[0].status,'exact');
  assert.equal(amount(rows[0].expected),'0.000002');
  assert.equal(amount(parsePayoutAmount('-0.000000')),'0');
  assert.equal(payoutDecimal(parsePayoutAmount('-1234.5'),true),'-1,234.50');
  assert.throws(()=>parsePayoutAmount('1.9999999'),/decimal places/);
});
test('bank duplicates stay separate, repeated settlement components force review',()=>{
  const x=inspectPayouts(st('A,INR,sale,100','B,INR,sale,10','B,INR,sale,10'),bk('A,INR,40','A,INR,60','B,INR,20'));
  const a=by(x,'A'),b=by(x,'B');
  assert.equal(a.status,'ambiguity');
  assert.equal(a.actual,null);
  assert.equal(a.delta,null);
  assert.deepEqual(a.bank.map(y=>amount(y.amount)),['40','60']);
  assert.equal(b.status,'repeated');
  assert.deepEqual(b.repeatedLines,[3,4]);
});
test('reference and currency must both match, and exact pairs stay independent',()=>{
  const x=inspectPayouts(st('A,INR,sale,10','A,USD,sale,20','B,INR,sale,5','different-case,INR,sale,5'),
    bk('A,INR,10','A,EUR,20','B,INR,10','Different-Case,INR,5'));
  assert.equal(by(x,'A').status,'exact');
  assert.equal(by(x,'A','USD').status,'currency');
  assert.equal(by(x,'A','EUR').status,'currency');
  assert.equal(by(x,'A','EUR').expected,null);
  assert.equal(by(x,'A','USD').actual,null);
  assert.equal(by(x,'B').status,'over');
  assert.equal(by(x,'different-case').status,'no-bank');
  assert.equal(by(x,'Different-Case').status,'no-settlement');
});
test('CSV quotes and original line numbers survive, and malformed/signed inputs fail closed',()=>{
  const raw=SETTLEMENT_HEADER.join(',')+'\r\n\r\n"AA, ""01""",inr,sale,10\r\nB,INR,fee,-1\r\n';
  const rows=parsePayoutCsv(raw,'settlement');
  assert.deepEqual(rows.map(r=>[r.ref,r.record,r.line]),[['AA, "01"',1,3],['B',2,4]]);
  assert.throws(()=>inspectPayouts(st('A,INR,refund,12'),bk('A,INR,12')),/Settlement CSV: Line 2.*non-positive/);
  assert.throws(()=>inspectPayouts(st('A,INR,sale,12'),bk('A,INR,-12')),/Bank CSV: Line 2.*non-negative/);
  assert.throws(()=>parsePayoutCsv('amount,currency,settlement_reference','bank'),/first row must/);
  assert.throws(()=>parsePayoutCsv(bk('A,INR,"12"x'),'bank'),/Unexpected text/);
  assert.deepEqual(inspectPayouts(st(),bk()),[]);
});
test('handoff exports lineage, separate manual review and protected spreadsheet cells',()=>{
  const groups=inspectPayouts(st('=Bad,INR,sale,120','+Other,INR,sale,100'),bk('=Bad,INR,110','+Other,INR,100'));
  const note=new Map([[by(groups,'=Bad').key,{status:'noted',text:'@do-not-execute'}]]);
  const result=payoutHandoff(groups,note,{settlement:'-local.csv',bank:'bank.csv'});
  assert.match(result,/"'=Bad"/);
  assert.match(result,/"'\+Other"/);
  assert.match(result,/"'-local\.csv","2","","bank\.csv","2"/);
  assert.match(result,/"Bank below expected".*"-10"/);
  assert.match(result,/"Explained by reviewer","'@do-not-execute"/);
  assert.match(result,/Review disposition/);
});

test('distinct transaction references distinguish same-valued rows, while repeated IDs stay flagged',()=>{
  const header=SETTLEMENT_HEADER.join(',')+',transaction_reference';
  const rows=inspectPayouts(
    [header,'A,INR,sale,10,TX-1','A,INR,sale,10,TX-2','A,INR,fee,-1,TX-1',
      'B,INR,sale,10,TX-3','B,INR,sale,9,TX-3','C,INR,sale,5,TX-4','C,INR,sale,5,'].join('\n'),
    bk('A,INR,19','B,INR,19','C,INR,10'));
  assert.equal(by(rows,'A').status,'exact');
  assert.equal(by(rows,'B').status,'repeated');
  assert.deepEqual(by(rows,'B').repeatedLines,[5,6]);
  assert.equal(amount(by(rows,'B').expected),'19');
  assert.deepEqual(by(rows,'C').repeatedLines,[7,8]);
  assert.match(payoutHandoff(rows),/2:TX-1 \\| 3:TX-2 \\| 4:TX-1/);
});
test('formula-like strings are guarded after invisible prefixes',()=>{
  const rows=inspectPayouts(st('A,INR,sale,2'),bk('A,INR,2'));
  const notes=new Map([[rows[0].key,{status:'open',text:'\ufeff=ignored'}]]);
  assert.ok(payoutHandoff(rows,notes).includes('"'+"'"+'\ufeff=ignored"'));
});
