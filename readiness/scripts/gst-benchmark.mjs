import assert from 'node:assert/strict';
import {runGST,MONEY,exportGST,GST_ROWS} from '../app/gst-review.mjs';
import {exampleColumns} from '../app/gst-example.mjs';
const r='27ZZZZZ0000Z1Z0',s='29ZZZZZ1111Z1Z0';
const count=Number(process.argv[2]??GST_ROWS);
if(!Number.isInteger(count)||count<1||count>GST_ROWS)throw Error('Pass a positive record count no greater than '+GST_ROWS+'.');
const inv=[],csv=[exampleColumns.join(',')];
for(let i=0;i<count;i++){
 const id='BENCH-'+String(i+1).padStart(6,'0');
 inv.push({inum:id,dt:'01-10-2026',val:118,items:[{txval:100,igst:18}]});
 csv.push([s,'INV',id,'2026-10-01',i%100===0?117:118,100,18,0,0,0,r,'102026'].join(','));
}
const a=new File([JSON.stringify({data:{gstin:r,rtnprd:'102026',docdata:{b2b:[{ctin:s,inv}]}}})],'generated.json');
const b=new File([csv.join('\n')],'generated.csv');
const map=Object.fromEntries(['supplier','type','number','date',...MONEY,'recipient','period'].map((k,i)=>[k,exampleColumns[i]]));
const start=performance.now();
const result=await runGST(a,b,{recipient:r,period:'2026-10',mode:'books',books:{headers:exampleColumns,map}});
assert.equal(result.summary.partial,false);
assert.equal(result.summary.counts.changed,Math.ceil(count/100));
assert.equal(result.summary.counts.matched,count-Math.ceil(count/100));
assert.equal(result.summary.files.every(f=>f.accepted===count&&!f.rejected),true);
const reviewMs=Math.round(performance.now()-start);
const exported=exportGST(result);
console.log(JSON.stringify({synthetic:true,documentsPerFile:count,inputBytes:[a.size,b.size],reviewMs,exportBytes:exported.size,counts:result.summary.counts}));
