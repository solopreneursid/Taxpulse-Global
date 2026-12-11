import test from 'node:test';
import assert from 'node:assert/strict';
import {parseResponses,responseExample,responseExport} from '../app/responses.mjs';
test('invoice responses preserve unknown statuses and ambiguous duplicate source lines',()=>{
 const rows=parseResponses(responseExample);
 assert.equal(rows.length,8);
 assert.equal(rows.filter(r=>r.queue==='Accepted').length,1);
 assert.deepEqual(rows.filter(r=>r.reference==='IR-105').map(r=>[r.status,r.queue,r.line]),[['accepted','Duplicate',6],['rejected','Duplicate',7]]);
 assert.equal(rows.find(r=>r.status==='R42').queue,'Unmapped');
});
test('malformed response CSV fails closed and export neutralizes user-supplied spreadsheet cells',()=>{
 const rows=parseResponses('reference,status,reason\n=IR-1,query,=1+2\n');
 const out=responseExport(rows,new Map([[2,'+review']]));
 assert.match(out,/"'=IR-1"/);assert.match(out,/"'=1\+2"/);assert.match(out,/"'\+review"/);
 assert.throws(()=>parseResponses('reference,status,reason\nA1,accepted\n'),/3 fields/);
});
