import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {parseRecords} from '../app/model.mjs';
import {applyReview,compareRevisions,counts,followRevisions,fingerprint,parseReplayBytes,replayContext,replayCsv,replayDemo,replayReview,sameCurrencyDelta,signature} from '../app/replay.mjs';

const context=replayContext(replayDemo.organization,replayDemo.period);
const makeReport=(prior=replayDemo.prior,revised=replayDemo.revised,previous=null,scope=context)=>{
  const rows=compareRevisions(parseRecords(prior),parseRecords(revised));
  return {context:scope,source:'Unit case',rows,...followRevisions(previous,scope,rows)};
};

test('maps six revision outcomes in fictional report without fuzzy matching',()=>{
  const report=makeReport();
  const kinds=Object.fromEntries(report.rows.map(r=>[r.reference,r.kind]));
  assert.deepEqual(kinds,{A100:'amount',B201:'removed',C309:'added',D405:'ambiguous',E501:'unchanged',F603:'currency'});
  assert.deepEqual(counts(report),{exceptions:5,unchanged:1,unreviewed:5,explained:0,followup:0,rereview:0});
  const dup=report.rows.find(r=>r.reference==='D405');
  assert.deepEqual(dup.prior.map(x=>x.record),[3,4]);
  assert.deepEqual(dup.revised.map(x=>x.record),[3]);
  const same=['reference,amount,currency','AB,1,USD'].join('\n');
  const renamed=same.replace('AB','ab');
  assert.deepEqual(compareRevisions(parseRecords(same),parseRecords(renamed)).map(r=>r.kind),['removed','added']);
});

test('reports signed, exact same-currency decimal deltas only for unique equal-currency changes',()=>{
  const report=makeReport();
  const find=ref=>report.rows.find(r=>r.reference===ref);
  assert.equal(sameCurrencyDelta(find('A100')),'INR -500');
  for(const ref of ['B201','C309','D405','E501','F603']) assert.equal(sameCurrencyDelta(find(ref)),'',ref);
  const prior='reference,amount,currency\nX,-900719925474099.123456,INR';
  const revised='reference,amount,currency\nX,900719925474099.123457,INR';
  assert.equal(sameCurrencyDelta(makeReport(prior,revised).rows[0]),'INR +1801439850948198.246913');
  assert.equal(sameCurrencyDelta(makeReport(revised,prior).rows[0]),'INR -1801439850948198.246913');
});

test('notes survive row reorder in same context but changed evidence reopens affected reference',()=>{
  const report=makeReport();
  applyReview(report,'A100','explained','Corrected extract');
  applyReview(report,'D405','followup','Check duplicate sources');
  assert.equal(counts(report).followup,1);
  const lines=replayDemo.revised.trim().split('\n');
  const reorder=[lines[0],...lines.slice(1).reverse()].join('\n');
  const same=makeReport(replayDemo.prior,reorder,report);
  assert.equal(same.active.get('A100').disposition,'explained');
  assert.equal(same.active.get('D405').disposition,'followup');
  assert.equal(same.stale.size,0);
  const updated=makeReport(replayDemo.prior,reorder.replace('9500','9300'),same);
  assert.equal(updated.active.has('A100'),false);
  assert.equal(updated.stale.get('A100').note,'Corrected extract');
  assert.equal(updated.active.get('D405').disposition,'followup');
  assert.equal(counts(updated).rereview,1);
  applyReview(updated,'A100','followup','Now investigate 9300');
  assert.equal(updated.stale.has('A100'),false);
  assert.equal(updated.active.get('A100').note,'Now investigate 9300');
  const different=makeReport(replayDemo.prior,replayDemo.revised,updated,replayContext('Other',replayDemo.period));
  assert.equal(different.active.size,0);
  assert.equal(different.stale.size,0);
});

test('does not drop historical notes for now unchanged or now absent references',()=>{
  const prev=makeReport();
  applyReview(prev,'A100','explained','Old delta is documented');
  applyReview(prev,'B201','followup','Check prior omitted row');
  const prior=replayDemo.prior.replace('B201,2500,INR\n','');
  const revised=replayDemo.revised.replace('9500','10000');
  const report=makeReport(prior,revised,prev);
  assert.equal(report.rows.find(x=>x.reference==='A100').kind,'unchanged');
  assert.equal(report.rows.some(x=>x.reference==='B201'),false);
  assert.equal(counts(report).rereview,2);
  const out=replayCsv(report);
  assert.match(out,/"A100","Unchanged"[^\n]*"Old delta is documented"/);
  assert.match(out,/"B201","No longer present"[^\n]*"Check prior omitted row"/);
});

test('validates reviewer dispositions and context, protects CSV cells and exports positions',()=>{
  const report=makeReport();
  assert.throws(()=>applyReview(report,'E501','explained','looks fine'),/Only current exceptions/);
  assert.throws(()=>applyReview(report,'A100','explained',' '),/short note/);
  assert.throws(()=>replayReview('approved','test'),/Choose/);
  assert.throws(()=>replayContext('Test',' '),/both revisions/);
  assert.throws(()=>replayContext('Test', 'line\nbreak'),/both revisions/);
  applyReview(report,'A100','explained','=SUM(1,2)');
  const exportText=replayCsv(report);
  assert.match(exportText,/"A100","Amount changed","1","10000 INR","1","9500 INR","INR -500","Explained","'=SUM\(1,2\)"/);
  assert.match(exportText,/"D405","Ambiguous duplicate","3 \| 4","400 INR \| 450 INR","3","400 INR","","Unreviewed"/);
  assert.doesNotMatch(exportText,/"E501"/);
});

test('checks numeric ordering and original record index are not part of review identity',()=>{
  const a=makeReport();
  const current=a.rows.find(x=>x.reference==='D405');
  const changedIndex={...current,prior:current.prior.map((r,i)=>({...r,record:20+i})).reverse()};
  assert.equal(signature(current),signature(changedIndex));
  const anotherValue={...current,prior:current.prior.map((r,i)=>i?{...r,amount:'425'}:r)};
  assert.notEqual(signature(current),signature(anotherValue));
});

test('fingerprints exact bytes when WebCrypto works; validates UTF-8 and CSV separately',async()=>{
  const data=new TextEncoder().encode('abc');
  assert.equal(await fingerprint(data,webcrypto.subtle),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(await fingerprint(data,null),'');
  const fixture=new TextEncoder().encode(replayDemo.prior);
  const p=await parseReplayBytes(fixture,'Prior',webcrypto.subtle);
  assert.equal(p.records.length,6);
  assert.match(p.hash,/^[0-9a-f]{64}$/);
  await assert.rejects(()=>parseReplayBytes(Uint8Array.of(0xff,0xfe),'Prior',null),/UTF-8 CSV/);
  await assert.rejects(()=>parseReplayBytes(data,'Revised',null),/Revised: Use exactly these headers/);
  await assert.rejects(()=>parseReplayBytes(new Uint8Array(2_000_001),'Prior',null),/2 MB/);
});
