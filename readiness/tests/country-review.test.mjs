import test from 'node:test';
import assert from 'node:assert/strict';
import {countryExample} from '../app/country-sample.mjs';
import {countryCards,PACKS} from '../app/country-packs.mjs';
import {LIMIT_BYTES,LIMIT_ROWS,runCountry,pageCountry,exportCountry,templateCSV} from '../app/country-review.mjs';

const file=(rows,name='input.csv')=>new File([Array.isArray(rows)?rows.join('\r\n'):rows],name);
const opts=pack=>({pack,confirmed:true,entity:'Review firm',period:'2026-Q3',basis:'cash',salesBasis:'inclusive'});
const pair=async(id,a,b,options={})=>runCountry(file(a,'ledger.csv'),file(b,'review.csv'),{...opts(id),...options});
test('each requested country has an operational workflow alongside existing India',async()=>{
 assert.deepEqual(countryCards.map(c=>c.route),['country-au','country-fr','gst','country-uae','country-uk','country-us']);
 for(const [id,n] of Object.entries({uk:2,uae:2,au:1,fr:4,us:1})){
   const s=countryExample(id),r=await runCountry(s.a,s.b,s.options);
   assert.equal(pageCountry(r).total,n,id);
   assert.equal(r.issues.length,0);
   const c=await exportCountry(r).text();
   assert.ok(c.includes(PACKS[id].country),id);
   assert.ok(c.includes('"CSV line"'),id);
   assert.ok(!templateCSV(id,'a').includes('fictional-'));
 }
});
test('UK boxes distinguish an exact penny difference, explicit zero, and absent controls',async()=>{
 const run=await pair('uk',['reference,amount','Box 1,100.15','2,0','BOX4,25.50'],['amount,reference','25.49,BOX4','100.150,BOX1']);
 const x=pageCountry(run,'all').rows;
 assert.equal(run.summary.counts.changed,1);
 assert.equal(run.summary.counts.ok,1);
 assert.equal(run.summary.counts.missing,6);
 assert.deepEqual(x.find(r=>r.ref==='BOX4').a,{line:4,values:['25.50'],remote:'',channel:''});
 assert.deepEqual(x.find(r=>r.ref==='BOX2').a.values,['0.00']);
 assert.equal(x.find(r=>r.ref==='BOX2').state,'onlyA');
});
test('multiple box rows are ambiguous, and a readable rejected key cannot show a false match',async()=>{
 const run=await pair('uae',['reference,amount','12,600.25','13,650.25','14,-50','14,damaged'],
   ['reference,amount','BOX12,600.25','BOX13,650.25','BOX13,650.25','BOX14,-50.00']);
 assert.equal(run.summary.counts.ok,1);
 assert.equal(run.summary.counts.duplicate,1);
 assert.equal(run.summary.counts.blocked,1);
 assert.equal(run.summary.files[0].count,4);
 assert.equal(run.summary.files[0].accepted,3);
 assert.equal(run.summary.files[0].rejected,1);
 assert.equal(pageCountry(run,'issues').issues[0].line,5);
 const csv=await exportCountry(run).text();
 assert.ok(csv.includes('"-50.00"'));
 assert.ok(csv.includes('"Ambiguous duplicates"'));
});
test('Australia preserves cents and blocks accounting, currency, and period mismatch',async()=>{
 const a=['reference,amount,entity,period,currency,basis,sales_basis','G1,10000.99,Review firm,2026-Q3,AUD,cash,inclusive'];
 const b=['reference,amount','G1,10000','1A,845','1B,190'];
 const run=await pair('au',a,b);
 assert.equal(run.summary.counts.changed,1);
 assert.deepEqual(run.summary.files[0].scopeChecked,['entity','period','currency','basis','sales_basis']);
 for(const [x,y,pattern] of [['cash','accrual',/basis/],['inclusive','exclusive',/sales_basis/],['AUD','GBP',/currency/],['2026-Q3','2026-Q2',/period/],['Review firm','Other',/entity/]]){
   await assert.rejects(pair('au',[a[0],a[1].replace(x,y)],b),pattern);
 }
 await assert.rejects(pair('au',a,b,{basis:''}),/Select the shared/);
 await assert.rejects(pair('au',a,b,{confirmed:false}),/Confirm/);
});
test('France differentiates refusal, rejection, unknown and ambiguous platform rows',async()=>{
 const h='reference,document_type',r=await pair('fr',[h,'0007,invoice','B,facture','C,avoir','E,invoice','W,invoice','F,invoice'],
   [h+',status','0007,invoice,Déposée','B,facture,Rejetée','C,credit note,Refusée','W,invoice,Unfamiliar','F,invoice,Déposée','F,invoice,Rejetée']);
 const rows=pageCountry(r,'all').rows;
 assert.equal(r.summary.counts.ok,1);
 assert.equal(r.summary.counts.issue,3);
 assert.equal(r.summary.counts.duplicate,1);
 assert.equal(r.summary.counts.onlyA,1);
 assert.equal(rows.find(x=>x.ref==='0007').detail,'Deposit reported');
 assert.equal(rows.find(x=>x.ref==='B').detail,'Platform rejected');
 assert.equal(rows.find(x=>x.ref==='C').detail,'Buyer refused');
 assert.match(rows.find(x=>x.ref==='W').detail,/Unrecognized status/);
 assert.match(await exportCountry(r).text(),/Platform status found/);
});
test('California isolates directs and keeps sales, refunded amounts and tax independent',async()=>{
 const h='reference,event,state,sales,tax',r=await pair('us',[h+',channel','A,sale,CA,100,7.25,marketplace','A,refund,CA,-100,-7.25,marketplace','B,sale,CA,3,0,direct','C,sale,CA,4,0,direct','D,sale,NV,5,1,marketplace'],
   [h,'A,sale,CA,100,7.24','A,refund,CA,-100,-7.25','C,sale,CA,4,0','D,sale,CA,5,1']);
 assert.deepEqual(Object.fromEntries(Object.entries(r.summary.counts).filter(([,n])=>n)),{changed:1,issue:1,blocked:1,direct:1,ok:1});
 assert.equal(r.issues[0].line,6);
 assert.equal(pageCountry(r,'all').rows.find(x=>x.kind==='refund').a.values[0],'-100.00');
});
test('malformed files, oversized files, and bad header names fail closed',async()=>{
 await assert.rejects(pair('uk',['reference,amount','BOX1,"bad'],['reference,amount','BOX1,5']),/quoted field/);
 await assert.rejects(pair('uk',['reference,amount,amount','BOX1,5,5'],['reference,amount','BOX1,5']),/unique column/);
 const good=file(['reference,amount','BOX1,5']);
 await assert.rejects(runCountry(good,new File([new Uint8Array(LIMIT_BYTES+1)],'oversize.csv'),opts('uk')),/12 MiB/);
});
test('CSV/TSV decimal style is per input; source text is neutralized in exported workpapers',async()=>{
 const r=await pair('us',['reference;event;state;sales;tax;channel','=ID1;sale;CA;1.023,50;10,00;marketplace'],
   ['reference\tevent\tstate\tsales\ttax','=ID1\tsale\tCA\t1023.50\t10.01'],{files:{a:{separator:'semicolon',amountFormat:'comma'},b:{separator:'tab'}}});
 assert.equal(r.summary.counts.changed,1);
 const csv=await exportCountry(r).text();
 assert.ok(csv.includes('"\'=ID1"'));
 assert.ok(csv.includes('"1023.50","10.00"'));
});
test('25,000 rows per side reconcile with paging, exact row accounting and boundary enforcement',async()=>{
 const h='reference,event,state,sales,tax';
 const a=Array.from({length:LIMIT_ROWS},(_,i)=>['ORDER-'+i,'sale','CA',100,7.5].join(','));
 const b=a.map((x,i)=>i%100===0?x.replace(',7.5',',7.51'):x);
 const r=await pair('us',[h+',channel',...a.map(x=>x+',marketplace')],[h,...b]);
 assert.deepEqual(r.summary.files.map(x=>[x.count,x.accepted,x.rejected]),[[25000,25000,0],[25000,25000,0]]);
 assert.equal(r.summary.counts.changed,250);
 assert.equal(r.summary.counts.ok,24750);
 assert.equal(pageCountry(r,'exceptions',240).rows.length,10);
 await assert.rejects(pair('us',[h+',channel',...a.map(x=>x+',marketplace'),a[0]+',marketplace'],[h,...b]),/25,000/);
});
