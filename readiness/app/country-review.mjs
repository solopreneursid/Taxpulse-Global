import {csvRecords,exactAmount,safeCell} from './bulk-csv.mjs';
import {REVIEW_PACKS as PACKS,columnsFor} from './country-packs.mjs';

export const LIMIT_BYTES=12*1024*1024,LIMIT_ROWS=25_000,PAGE=30,RULE='country-review-v1';
export const labels={changed:'Amount differences',issue:'Status needs follow-up',duplicate:'Ambiguous duplicates',blocked:'Related rejected record',onlyA:'Only in first file',onlyB:'Only in second file',missing:'Missing from both files',direct:'Direct sales, not compared',ok:'Supplied fields agree'};
export const resultLabel=(pack,key)=>pack.kind==='status'&&key==='ok'?'Platform status found':labels[key];
const controls=/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/;
const aliases=new Map([['invoice','invoice'],['facture','invoice'],['credit note','credit note'],['credit_note','credit note'],['avoir','credit note']]);
const statuses=new Map([
 ['déposée',['Deposit reported',false]],['deposee',['Deposit reported',false]],['deposited',['Deposit reported',false]],
 ['accepted',['Acceptance reported',false]],['approuvée',['Approval reported',false]],['approuvee',['Approval reported',false]],
 ['rejected',['Platform rejected',true]],['rejetée',['Platform rejected',true]],['rejetee',['Platform rejected',true]],
 ['refused',['Buyer refused',true]],['refusée',['Buyer refused',true]],['refusee',['Buyer refused',true]],
 ['pending',['Pending',true]],['en attente',['Pending',true]],['encaissée',['Payment status reported; not bank-verified',true]],['encaissee',['Payment status reported; not bank-verified',true]]
]);
const fixed=['entity','period','currency'];
function safeText(v,label,max=100){
 if(typeof v!=='string'||!v.trim()||v.length>max||controls.test(v))throw Error(label+' is missing, too long, or contains control characters.');
 return v.trim();
}
function money(v,fmt){return exactAmount(safeText(v,'Amount',40),fmt);}
function display(n){
 if(n===undefined)return '';
 const a=n<0n?-n:n,rest=(a%1_000_000n).toString().padStart(6,'0').replace(/0+$/,'').padEnd(2,'0');
 return (n<0n?'-':'')+(a/1_000_000n)+'.'+rest;
}
function scope(opts,pack){
 if(opts.confirmed!==true)throw Error('Confirm that both files use the same entity and period.');
 const entity=safeText(opts.entity,'Entity label',60),period=safeText(opts.period,'Review period',60);
 const expected={entity,period,currency:pack.currency,...(pack.kind==='marketplace'?{delivery_state:pack.deliveryState}:{})};
 for(const f of pack.scopeFields||[]){
   if(!f.choices.some(([v])=>v===opts[f.option]))throw Error('Select the shared '+f.label+'.');
   expected[f.key]=opts[f.option];
 }
 return expected;
}
function identity(get,p){
 let ref=safeText(get('reference'),'Reference',140),kind='';
 if(p.kind==='boxes'){
   ref=ref.toUpperCase().replace(/[ \u00a0]/g,'');
   if(/^\d+$/.test(ref)&&p.boxPrefix)ref=p.boxPrefix+ref;
   if(!Object.hasOwn(p.boxes,ref))throw Error('Reference is not a supported report label.');
 }else if(p.kind==='status'){
   kind=aliases.get(safeText(get('document_type'),'Document type',30).toLowerCase());
   if(!kind)throw Error('Document type must be invoice or credit note.');
 }else{
   kind=safeText(get('event'),'Event',20).toLowerCase();
   if(kind!=='sale'&&kind!=='refund')throw Error('Event must be sale or refund.');
 }
 return {ref,kind,key:JSON.stringify([ref,kind])};
}
export function templateCSV(id,side){
 if(!Object.hasOwn(PACKS,id)||!['a','b'].includes(side))throw Error('Choose a workflow and side.');
 const pack=PACKS[id],h=columnsFor(pack,side);
 return h.join(',')+'\r\n'+(pack.kind==='boxes'?Object.keys(pack.boxes).map(key=>key+',\r\n').join(''):'');
}
async function load(file,p,side,spec,expected,notify,origin){
 if(!file?.size||file.size>LIMIT_BYTES)throw Error('Each file must be non-empty and no larger than 12 MiB.');
 let header=null,columns;
 const out={name:String(origin?.name||file.name||'Local file').slice(0,160),workbook:origin?.sheetName,count:0,accepted:0,rejected:0,rows:new Map(),bad:new Map(),issues:[],scopeChecked:[]};
 for await(const row of csvRecords(file,{separator:spec.separator||'comma',encoding:spec.encoding||'utf-8',progress:notify})){
   if(!header){
     header=row.values.map(x=>x.trim().toLowerCase());
     if(header.some(x=>!x||x.length>100||controls.test(x))||new Set(header).size!==header.length)throw Error('Use unique column names. Remove report titles and blank headers.');
     const required=columnsFor(p,side);
     if(required.some(k=>!header.includes(k)))throw Error((side==='a'?'First':'Second')+' file needs these columns: '+required.join(', ')+'. Use the template.');
     columns=Object.fromEntries(header.map((k,i)=>[k,i]));
     out.scopeChecked=[...fixed,...(p.scopeFields||[]).map(f=>f.key)].filter(k=>Object.hasOwn(columns,k)&&Object.hasOwn(expected,k));
     continue;
   }
   if(++out.count>LIMIT_ROWS)throw Error('Each file can contain up to 25,000 data rows.');
   const get=k=>Object.hasOwn(columns,k)?row.values[columns[k]]:undefined;
   for(const k of out.scopeChecked){
     const from=(get(k)??'').trim(),matches=['entity','period'].includes(k)?from===expected[k]:from.toLowerCase()===expected[k].toLowerCase();
     if(!matches)throw Error((side==='a'?'First':'Second')+' file, CSV line '+row.line+': '+k+' does not match the review scope. No comparison was made.');
   }
   let who;
   try{
     who=identity(get,p);
     if(row.values.length!==header.length)throw Error('Number of columns differs from the header.');
     let values=[],remote='',channel='',follow=false;
     if(p.kind==='boxes')values=[money(get('amount'),spec.amountFormat||'dot')];
     if(p.kind==='status'&&side==='b'){
       const raw=safeText(get('status'),'Status',70);
       const status=statuses.get(raw.toLowerCase())||['Unrecognized status: '+raw,true];
       [remote,follow]=status;
     }
     if(p.kind==='marketplace'){
       if(safeText(get('state'),'Delivery state',20).toUpperCase()!==p.deliveryState)throw Error('Delivery state must be '+p.deliveryState+'; not compared across states.');
       channel=side==='a'?safeText(get('channel'),'Channel',20).toLowerCase():'marketplace';
       if(!['direct','marketplace'].includes(channel))throw Error('Channel must be direct or marketplace.');
       values=[money(get('sales'),spec.amountFormat||'dot'),money(get('tax'),spec.amountFormat||'dot')];
     }
     const location=origin?.positions.get(who.ref);
     const item={...who,values,remote,follow,channel,line:row.line,origin:location?origin.sheetName+'!'+location:undefined};
     const known=out.rows.get(who.key);
     if(known)known.push(item);else out.rows.set(who.key,[item]);
     out.accepted++;
   }catch(e){
     if(who)out.bad.set(who.key,(out.bad.get(who.key)||0)+1);
     out.issues.push({line:row.line,reference:who?.ref||'',reason:e.message});
     out.rejected++;
   }
 }
 if(!header||!out.count)throw Error('Both inputs must contain a header and at least one data row.');
 return out;
}
export async function runCountry(a,b,options,progress=()=>{},workbook){
 if(!Object.hasOwn(PACKS,options.pack))throw Error('Choose a supported country.');
 const pack=PACKS[options.pack],expected=scope(options,pack);
 progress('Reading first file…');
 const left=await load(a,pack,'a',options.files?.a||{},expected);
 progress('Reading second file…');
 const right=await load(b,pack,'b',options.files?.b||{},expected,undefined,workbook);
 const keys=pack.boxes?Object.keys(pack.boxes).map(ref=>JSON.stringify([ref,''])):new Set([...left.rows.keys(),...right.rows.keys(),...left.bad.keys(),...right.bad.keys()]);
 const counts=Object.fromEntries(Object.keys(labels).map(k=>[k,0]));
 const entries=[];
 for(const key of keys){
   const l=left.rows.get(key)||[],r=right.rows.get(key)||[],[ref,kind]=JSON.parse(key);
   const invalid=(left.bad.get(key)||0)+(right.bad.get(key)||0);
   let state,detail='';
   if(invalid){state='blocked';detail=invalid+' rejected row(s) share this key.';}
   else if(l.length>1||r.length>1){state='duplicate';detail='No automatic pairing; review every source row.';}
   else if(pack.kind==='marketplace'&&l[0]?.channel==='direct'){
     state=r.length?'issue':'direct';detail=r.length?'Direct ledger line also appears in the marketplace file.':'Direct ledger line; no marketplace comparison.';
   }
   else if(!l.length||!r.length)state=l.length?'onlyA':r.length?'onlyB':'missing';
   else if(r[0].follow){state='issue';detail=r[0].remote;}
   else if(l[0].values.some((v,i)=>v!==r[0].values[i]))state='changed';
   else {state='ok';detail=r[0].remote;}
   if(pack.kind==='status'&&r.length===1&&!detail)detail=r[0].remote;
   counts[state]++;
   entries.push({state,ref,kind,detail,a:l,b:r});
 }
 entries.sort((a,b)=>Object.keys(labels).indexOf(a.state)-Object.keys(labels).indexOf(b.state));
 const issues=[...left.issues.map(i=>({...i,file:'First file'})),...right.issues.map(i=>({...i,file:'Second file'}))];
 const coverage=({name,workbook,count,accepted,rejected,scopeChecked})=>({name,workbook,count,accepted,rejected,scopeChecked});
 return {entries,issues,summary:{rule:RULE,pack:options.pack,expected,counts,files:[coverage(left),coverage(right)],warnings:workbook?.warnings||[]}};
}
const side=x=>x.slice(0,1).map(r=>({line:r.line,values:r.values.map(display),remote:r.remote,channel:r.channel,...(r.origin?{origin:r.origin}:{})}))[0]||null;
export function pageCountry(run,mode='exceptions',offset=0){
 const from=Math.max(0,Math.trunc(Number(offset)||0));
 if(mode==='issues')return {offset:from,total:run.issues.length,issues:run.issues.slice(from,from+PAGE)};
 const items=mode==='all'?run.entries:run.entries.filter(r=>r.state!=='ok'&&r.state!=='direct');
 return {offset:from,total:items.length,rows:items.slice(from,from+PAGE).map(({state,ref,kind,detail,a,b})=>({state,ref,kind,detail,a:side(a),b:side(b),ac:a.length,bc:b.length}))};
}
export function exportCountry(run){
 let chunk='';const parts=['\ufeff'];
 const row=(values,amounts=[])=>{chunk+=values.map((v,i)=>amounts.includes(i)&&/^-?\d+\.\d{2,6}$/.test(v)?'"'+v+'"':safeCell(v)).join(',')+'\r\n';if(chunk.length>262144){parts.push(chunk);chunk='';}};
 const {summary:s}=run;
 row(['TaxPulse country review',s.rule,(PACKS[s.pack].market?PACKS[s.pack].country+' · '+PACKS[s.pack].market:PACKS[s.pack].country),'Review only; no filing or tax determination']);
 for(const [k,v] of Object.entries(s.expected))row([k,v]);
 s.files.forEach((f,i)=>row(['File '+(i+1),f.name,'Rows read',f.count,'Accepted',f.accepted,'Rejected',f.rejected,'Scope columns checked',f.scopeChecked.join('; ')||'Declared by reviewer']));
 for(const warning of s.warnings||[])row(['Input note',warning]);
 row(['Reference','Type / event','Result','Detail','File','CSV line','Supplied amount / sales','Supplied tax','Reported status','Channel','Workbook source cell']);
 for(const e of run.entries){
   for(const i of ['a','b'])for(const r of e[i])row([e.ref,e.kind,resultLabel(PACKS[s.pack],e.state),e.detail,i==='a'?'First file':'Second file',r.line,display(r.values[0]),display(r.values[1]),r.remote,r.channel,r.origin],[6,7]);
   if(!e.a.length&&!e.b.length)row([e.ref,e.kind,resultLabel(PACKS[s.pack],e.state),e.detail]);
 }
 for(const i of run.issues)row([i.reference,'','Rejected source row',i.reason,i.file,i.line]);
 return new Blob([...parts,chunk],{type:'text/csv;charset=utf-8'});
}
