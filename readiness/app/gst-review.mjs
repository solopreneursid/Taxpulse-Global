import {csvRecords,exactAmount,safeCell} from './bulk-csv.mjs';
import {D365,D365_LABEL,dynamicsRows} from './gst-preset.mjs';

export const GST_BYTES=24*1024*1024;
export const GST_ROWS=50_000;
export const GST_RULE='gst-review-v3';
export const MONEY=['gross','taxable','igst','cgst','sgst','cess'];
export const COLUMN_TITLES={supplier:'Supplier GSTIN',type:'Document type',number:'Document number',date:'Document date',gross:'Document value',taxable:'Taxable value',igst:'IGST',cgst:'CGST',sgst:'SGST / UTGST',cess:'Cess',recipient:'Recipient GSTIN (optional)',period:'Reporting period (optional)'};
export const REQUIRED=['supplier','type','number','date',...MONEY];
export const OPTIONAL=['recipient','period'];
export const STATUSES={changed:'Different fields',left:'Only in first file',right:'Only in second file',duplicate:'Ambiguous duplicate',uncertain:'Related row could not be read',manual:'Manual amendment review',matched:'Identical compared fields',limited:'Compared fields agree; gross not checked'};
const GSTIN=/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/;
const PERIOD=/^(?:0[1-9]|1[0-2])20\d{2}$/;
const TEXT_CONTROL=/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&!(x instanceof DecimalToken);
const has=(x,k)=>Object.hasOwn(x,k);
class DecimalToken{constructor(text){this.text=text;}}

// Preserve numeric lexemes, reject duplicate keys (even escaped equivalents), and bound recursion.
export function readStrictJson(input){
 const text=input.replace(/^\uFEFF/,'');let i=0,tokens=0;
 const ws=/[ \t\r\n]*/y, number=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
 const skip=()=>{ws.lastIndex=i;ws.exec(text);i=ws.lastIndex;};
 const fail=reason=>{throw Error('Invalid JSON at character '+(i+1)+': '+reason);};
 function str(){
   const start=i++;
   while(i<text.length&&i-start<=262_144){
     const c=text[i++];
     if(c==='"')try{return JSON.parse(text.slice(start,i));}catch{fail('invalid string.');}
     if(c==='\\')i++;
   }
   fail('a string is not closed or exceeds 256 Ki characters.');
 }
 function val(depth){
   if(++tokens>2_000_000)fail('too many values for this browser workflow.');
   if(depth>32)fail('nested data exceeds the supported depth.');
   skip();const c=text[i];
   if(c==='"')return str();
   if(c==='{'||c==='['){
     i++;const array=c==='[',end=array?']':'}',out=array?[]:Object.create(null);
     skip();if(text[i]===end){i++;return out;}
     for(;;){
       skip();
       if(array)out.push(val(depth+1));
       else{
         if(text[i]!=='"')fail('expected a property name.');
         const name=str();if(has(out,name))fail('duplicate property name.');
         skip();if(text[i++]!==':')fail('expected a colon.');
         out[name]=val(depth+1);
       }
       skip();const delim=text[i++];
       if(delim===end)return out;
       if(delim!==',')fail('expected a comma or closing delimiter.');
     }
   }
   if(text.startsWith('true',i)){i+=4;return true;}
   if(text.startsWith('false',i)){i+=5;return false;}
   if(text.startsWith('null',i)){i+=4;return null;}
   number.lastIndex=i;const n=number.exec(text);
   if(n){i=number.lastIndex;return new DecimalToken(n[0]);}
   fail('expected a JSON value.');
 }
 const value=val(0);skip();if(i!==text.length)fail('unexpected trailing content.');return value;
}
function gstin(s,label='GSTIN'){
 if(typeof s!=='string'||!GSTIN.test(s.trim().toUpperCase()))throw Error(label+' does not have the expected GSTIN structure.');
 return s.trim().toUpperCase();
}
function period(s){
 if(typeof s!=='string')throw Error('Reporting period must be text.');
 const t=s.trim().replace(/^(20\d{2})-(\d{2})$/,'$2$1');
 if(!PERIOD.test(t))throw Error('Reporting period must be MMYYYY or YYYY-MM.');
 return t;
}
function sourceText(s,label,max=120){
 if(typeof s!=='string'||!s.trim()||s.length>max||TEXT_CONTROL.test(s))throw Error(label+' must be non-empty text with no control characters.');
 return s.trim();
}
function docDate(s){
 const text=sourceText(s,'Document date',10);
 const iso=/^20\d{2}-\d{2}-\d{2}$/.test(text)?text:text.replace(/^(\d{2})[-\/](\d{2})[-\/](20\d{2})$/,'$3-$2-$1');
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(iso))throw Error('Use document dates in YYYY-MM-DD or DD-MM-YYYY format.');
 const date=new Date(iso+'T00:00:00Z');
 if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==iso)throw Error('Document date is not a valid calendar date.');
 return iso;
}
function bookType(s){
 const key=String(s).trim().toUpperCase();
 if(['INV','INVOICE','B2B','TAX INVOICE'].includes(key))return 'INV';
 if(['C','CRN','CN','CREDIT NOTE'].includes(key))return 'CRN';
 if(['D','DBN','DN','DEBIT NOTE'].includes(key))return 'DBN';
 throw Error('Use INV, CRN or DBN (invoice, credit note or debit note).');
}
const isEmpty=x=>x===null||(Array.isArray(x)&&x.length===0)||(obj(x)&&Object.keys(x).length===0);
const zero=()=>Object.fromEntries(MONEY.map(k=>[k,0n]));
const sum=(total,value)=>{for(const k of MONEY)if(value[k]!==null)total[k]+=value[k];};
function portalAmount(v,field){
 const s=v instanceof DecimalToken?v.text:v;
 if(typeof s!=='string'||!/^-?\d{1,16}(?:\.\d{1,6})?$/.test(s))throw Error('Invalid '+field+' amount (use plain decimals, up to six fractional digits).');
 return exactAmount(s);
}
const pretty=x=>{
 if(x===null)return null;
 const n=x<0n?-x:x;const tail=(n%1_000_000n).toString().padStart(6,'0').replace(/0+$/,'');
 return (x<0n?'-':'')+(n/1_000_000n)+'.'+tail.padEnd(2,'0');
};
const aliases={taxable:['txval'],igst:['igst','iamt'],cgst:['cgst','camt'],sgst:['sgst','samt'],cess:['cess','csamt']};
const taxKeys=Object.values(aliases).flat();
function readParts(row){
 const fields=zero();
 const items=has(row,'items')?row.items:null;
 if(has(row,'items')&&(!Array.isArray(items)||!items.length))throw Error('The tax breakdown has no valid items.');
 if(has(row,'itms')||has(row,'itm_det'))throw Error('Unsupported tax breakdown shape.');
 const hasFlat=taxKeys.some(k=>has(row,k));
 function part(item){
   if(!obj(item))throw Error('Invalid tax breakdown item.');
   const p=zero();
   for(const [k,names] of Object.entries(aliases)){
     const values=names.filter(n=>has(item,n)).map(n=>portalAmount(item[n],k));
     if(values.length>1&&values.some(x=>x!==values[0]))throw Error('Conflicting '+k+' values.');
     if(k==='taxable'&&!values.length)throw Error('Missing taxable amount.');
     p[k]=values[0]??0n;
   }
   return p;
 }
 if(items){
   if(items.length>500)throw Error('More than 500 tax breakdown lines per document.');
   for(const item of items)sum(fields,part(item));
   if(hasFlat)for(const [k,names] of Object.entries(aliases))for(const n of names)if(has(row,n)&&portalAmount(row[n],k)!==fields[k])throw Error('Document and item '+k+' totals disagree.');
 }else sum(fields,part(row));
 fields.gross=portalAmount(row.val,'document value');
 return fields;
}
const supported={b2b:'inv',b2ba:'inv',cdnr:'nt',cdnra:'nt'};
const lineKey=r=>JSON.stringify([r.supplier,r.type,r.number]);
const revisionKey=r=>JSON.stringify([r.section,r.supplier,r.type,r.number]);
const portalFields=['typ','onttyp','pos','rev','itcavl','rsn','imsStatus','supprd'];
const reportFile=file=>({name:String(file.name||'Local file').slice(0,240),bytes:file.size});
function checkFile(file,kind){
 if(!file||typeof file.stream!=='function'||!Number.isSafeInteger(file.size)||file.size<=0||file.size>GST_BYTES)throw Error('Choose a non-empty '+kind+' file no larger than 24 MiB.');
}
const emptyInput=()=>({rows:[],rejected:[],excluded:[],excludedRows:[],totals:zero(),seen:0});
function add(out,row){out.rows.push(row);sum(out.totals,row.amounts);}
function reject(out,source,error,identity){out.rejected.push({source,reason:error.message,identity});}
function seen(out){if(++out.seen>GST_ROWS)throw Error('This workflow supports up to 50,000 documents or CSV rows per file.');}

export async function readPortal(file,{regularOnly=false}={}){
 checkFile(file,'GSTR-2B JSON');
 let input;
 try{input=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}
 catch{throw Error('GSTR-2B JSON must be readable UTF-8. Extract a downloaded ZIP before selecting the JSON.');}
 const out=emptyInput();out.source=reportFile(file);
 const envelopes=[];let node=readStrictJson(input),path='';
 input=null;
 while(obj(node)&&envelopes.length<5){
   envelopes.push(node);
   if(has(node,'docdata'))break;
   node=node.data;path+='/data';
 }
 if(!obj(node)||!has(node,'docdata')||!obj(node.docdata))throw Error('No document-level GSTR-2B data found. Select the statement JSON, not a summary or another return.');
 if(has(node,'data')&&obj(node.data)&&has(node.data,'docdata'))throw Error('The JSON contains conflicting document containers.');
 const one=(names,parse,label)=>{
   const values=envelopes.flatMap(e=>names.filter(n=>has(e,n)).map(n=>parse(e[n])));
   if(!values.length||new Set(values).size!==1)throw Error('The statement has missing or conflicting '+label+'.');
   return values[0];
 };
 out.recipient=one(['gstin'],s=>gstin(s,'Recipient GSTIN'),'recipient GSTIN');
 out.period=one(['rtnprd','fp'],period,'reporting periods');
 for(const e of envelopes){
   if((has(e,'status_cd')&&['0','false'].includes(String(e.status_cd instanceof DecimalToken?e.status_cd.text:e.status_cd)))||
      (has(e,'error')&&e.error!==null&&!isEmpty(e.error)))throw Error('The JSON contains a source error rather than a complete export.');
   for(const key of ['next','nextPage','next_page','file_num','fileNum','ttl_files','totalFiles','hasMore','has_more'])if(has(e,key)&&!isEmpty(e[key])&&![false,''].includes(e[key]))out.excluded.push({source:path||'/',reason:'Pagination marker: '+key+'. Verify this is the full statement.'});
 }
 for(const [section,groups] of Object.entries(node.docdata)){
   const src=path+'/docdata/'+section.replaceAll('~','~0').replaceAll('/','~1').slice(0,150);
   if(!has(supported,section)){
     if(!isEmpty(groups))out.excluded.push({source:src,reason:'Section is outside this workflow. Its documents are not included in counts or totals.'});
     continue;
   }
   if(!Array.isArray(groups))throw Error('The '+section+' document section is malformed; no comparison was made.');
   const child=supported[section], amendment=section==='b2ba'||section==='cdnra';
   for(let g=0;g<groups.length;g++){
     const group=groups[g];
     if(!obj(group)||!Array.isArray(group[child]))throw Error('A supplier group in '+section+' is malformed; no comparison was made.');
     for(let j=0;j<group[child].length;j++){
       seen(out);
       const row=group[child][j],source=src+'/'+g+'/'+child+'/'+j;
       let identity;
       try{
         if(!obj(row))throw Error('Invalid document object.');
         if(regularOnly&&(section!=='b2b'||row.typ!=='R')){
           out.excludedRows.push({source,reason:'Outside the Dynamics preset: only portal B2B invoices with a regular (R) type are compared.'});
           continue;
         }
         const type=child==='inv'?'INV':bookType(row.typ);
         if(child==='nt'&&type==='INV')throw Error('A credit/debit note has an invalid type.');
         const key=child==='inv'?'inum':'ntnum';
         identity={section,amendment,type,supplier:gstin(group.ctin,'Supplier GSTIN'),number:sourceText(row[key],'Document number')};
         const oldNumber=amendment?sourceText(row[child==='inv'?'oinum':'ontnum'],'Original number'):'';
         const oldDate=amendment?docDate(row[child==='inv'?'oidt':'ontdt']):'';
         const fields=Object.fromEntries(portalFields.map(k=>{
           const v=k==='supprd'?group[k]:row[k];
           if(v===undefined||v===null||v==='')return [k,''];
           if(v instanceof DecimalToken&&k==='imsStatus')return [k,sourceText(v.text,k,60)];
           return [k,sourceText(v,k,60)];
         }));
         add(out,{...identity,date:docDate(row.dt),oldNumber,oldDate,fields,amounts:readParts(row),source});
       }catch(e){reject(out,source,e,identity);}
     }
   }
 }
 return out;
}

function assertScope(left,expected){
 if(left.recipient!==expected.recipient||left.period!==expected.period)throw Error('GSTIN or reporting period differs from the scope you entered. No comparison was made.');
}
export async function readBooks(file,opts,expected){
 checkFile(file,'purchase register CSV');
 const out=emptyInput();out.source=reportFile(file);
 let header=null,columns=null;
 for await(const row of csvRecords(file,opts)){
   if(!header){
     header=row.values.map(x=>x.trim());
     if(header.length<2||header.some(x=>!x||x.length>180||TEXT_CONTROL.test(x))||new Set(header.map(x=>x.toLowerCase())).size!==header.length)throw Error('The register must have unique, non-empty column names.');
     if(!Array.isArray(opts.headers)||JSON.stringify(header)!==JSON.stringify(opts.headers))throw Error('Read and confirm the purchase-register column mapping first.');
     columns=Object.create(null);
     for(const k of [...REQUIRED,...OPTIONAL]){
       const selected=opts.map?.[k];
       if(!selected&&OPTIONAL.includes(k))continue;
       const index=header.indexOf(selected);
       if(index<0||Object.values(columns).includes(index))throw Error('Map a distinct column for '+COLUMN_TITLES[k]+'.');
       columns[k]=index;
     }
     out.scope=Object.fromEntries(OPTIONAL.map(k=>[k,has(columns,k)?'checked per row':'declared by reviewer']));
     continue;
   }
   seen(out);
   const source='CSV line '+row.line,get=k=>row.values[columns[k]];
   // Do not return any cross-entity or cross-period results when a mapped row disproves the scope.
   if((has(columns,'recipient')&&get('recipient')!==undefined&&gstin(get('recipient'),'Recipient GSTIN')!==expected.recipient)||
      (has(columns,'period')&&get('period')!==undefined&&period(get('period'))!==expected.period))throw Error(source+' has a different entity or reporting period. No comparison was made.');
   let identity;
   try{
     identity={type:bookType(get('type')),supplier:gstin(get('supplier'),'Supplier GSTIN'),number:sourceText(get('number'),'Document number')};
     if(row.values.length!==header.length)throw Error('Column count differs from the header.');
     const amounts=Object.fromEntries(MONEY.map(k=>[k,exactAmount(get(k),opts.format||'india')]));
     add(out,{...identity,date:docDate(get('date')),amounts,source});
   }catch(e){reject(out,source,e,identity);}
 }
 if(!header)throw Error('No purchase-register header was found.');
 return out;
}
function index(rows,key){
 const map=new Map();
 for(const row of rows){const k=key(row);if(map.has(k))map.get(k).push(row);else map.set(k,[row]);}
 return map;
}
async function readDynamics(file,opts,expected){
 checkFile(file,'Dynamics 365 purchase register CSV');
 const out=emptyInput();
 out.source=reportFile(file);
 out.preset=D365_LABEL;
 out.totals.gross=null;
 let header=null,columns;
 for await(const row of dynamicsRows(file,opts)){
   if(row.type==='header'){
     header=row.headers;columns=row.map;
     if(!Array.isArray(opts.headers)||JSON.stringify(header)!==JSON.stringify(opts.headers))throw Error('Read and confirm the Dynamics 365 purchase-register header first.');
     if(row.metadata.recipient&&gstin(row.metadata.recipient,'Dynamics recipient GSTIN')!==expected.recipient||
        row.period&&period(row.period)!==expected.period)throw Error('The Dynamics export header has a different GSTIN or reporting period. No comparison was made.');
     out.scope={recipient:has(columns,'recipient')?'checked per row':row.metadata.recipient?'checked in export header':'declared by reviewer',period:has(columns,'period')?'checked per row':row.period?'checked in export header':'declared by reviewer'};
     continue;
   }
   seen(out);
   const source='CSV line '+row.line,get=k=>row.values[columns[k]];
   if((has(columns,'recipient')&&get('recipient')!==undefined&&gstin(get('recipient'),'Dynamics recipient GSTIN')!==expected.recipient)||
      (has(columns,'period')&&get('period')!==undefined&&period(get('period'))!==expected.period))throw Error(source+' has a different entity or reporting period. No comparison was made.');
   let identity;
   try{
     // Excel sometimes drops trailing empty formatting cells; only non-empty overflow or a required field missing is invalid.
     const kind=sourceText(get('inward'),'Type of inward supplies',40).toUpperCase();
     const type=bookType(get('type'));
     if(kind!=='B2B'||type!=='INV'){
       out.excludedRows.push({source,reason:'Outside the Dynamics preset: only B2B invoices are compared. Use the manual mapper for supported credit/debit notes.'});
       continue;
     }
     identity={type,supplier:gstin(get('supplier'),'Supplier GSTIN'),number:sourceText(get('number'),'Document number')};
     if(row.values.slice(header.length).some(x=>x.trim())||Object.values(columns).some(n=>n>=row.values.length))throw Error('Column count does not contain the mapped register fields.');
     const amount=k=>exactAmount(get(k),opts.format||'india');
     const amounts=Object.fromEntries(MONEY.map(k=>[k,k==='gross'?null:amount(k)]));
     if(amount('total')!==amounts.igst+amounts.cgst+amounts.sgst+amounts.cess)throw Error('Total tax does not equal the four exported tax components.');
     add(out,{...identity,date:docDate(get('date')),amounts,source});
   }catch(e){reject(out,source,e,identity);}
 }
 return out;
}
function difference(a,b,revision){
 const keys=[...(a.date===b.date?[]:['Date']),...MONEY.filter(k=>a.amounts[k]!==null&&b.amounts[k]!==null&&a.amounts[k]!==b.amounts[k]).map(k=>COLUMN_TITLES[k])];
 if(revision){
   if(a.oldNumber!==b.oldNumber||a.oldDate!==b.oldDate)keys.push('Original document');
   for(const k of Object.keys(a.fields))if(a.fields[k]!==b.fields[k])keys.push('Source '+k);
 }
 return keys;
}
function coverage(input){
 return {records:input.seen,accepted:input.rows.length,rejected:input.rejected.length,excluded:input.excluded.length,excludedRows:input.excludedRows.length,preset:input.preset,totals:Object.fromEntries(MONEY.map(k=>[k,pretty(input.totals[k])])),source:input.source,scope:input.scope};
}
async function fingerprint(file){
 const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function runGST(a,b,opts,onStatus=()=>{}){
 const scope={recipient:gstin(opts.recipient,'Recipient GSTIN'),period:period(opts.period)};
 if(!['books','revision'].includes(opts.mode))throw Error('Choose a review type.');
 const rev=opts.mode==='revision',dynamics=!rev&&opts.books?.preset===D365;
 onStatus('Reading first GSTR-2B file…');
 const left=await readPortal(a,{regularOnly:dynamics});assertScope(left,scope);
 onStatus(rev?'Reading revised GSTR-2B file…':'Reading purchase register…');
 const right=rev?await readPortal(b):dynamics?await readDynamics(b,opts.books,scope):await readBooks(b,opts.books,scope);
 if(rev)assertScope(right,scope);
 onStatus('Checking document identities and amounts…');
 const entries=Object.fromEntries(Object.keys(STATUSES).map(s=>[s,[]]));
 const key=rev?revisionKey:lineKey;
 // Do not report a match or a missing-side result if an identifiable rejected
 // document could have participated under the same review key. The issue still
 // carries its own source position; rejected amounts never enter accepted totals.
 const uncertain=new Map();
 for(const [i,input] of [left,right].entries())for(const issue of input.rejected){
   if(!issue.identity||(!rev&&issue.identity.amendment))continue;
   const id=key(issue.identity),where='File '+(i+1)+' '+issue.source;
   const list=uncertain.get(id);
   if(list){list.total++;if(list.positions.length<3)list.positions.push(where);}
   else uncertain.set(id,{total:1,positions:[where]});
 }
 if(!rev)for(const r of left.rows)if(r.amendment)entries.manual.push({a:[r],b:[],changes:['Amendment requires manual review against purchase records']});
 const ai=index(rev?left.rows:left.rows.filter(r=>!r.amendment),key),bi=index(right.rows,key);
 for(const k of new Set([...ai.keys(),...bi.keys()])){
   const a=ai.get(k)||[],b=bi.get(k)||[];
   const blocked=uncertain.get(k);
   const changes=blocked?['Resolve '+blocked.positions.join('; ')+(blocked.total>3?' and '+(blocked.total-3)+' more rejected rows':'')]:
     a.length===1&&b.length===1?difference(a[0],b[0],rev):[];
   const status=blocked?'uncertain':a.length>1||b.length>1?'duplicate':!a.length?'right':!b.length?'left':changes.length?'changed':dynamics?'limited':'matched';
   entries[status].push({a,b,changes});
 }
 const files=[coverage(left),coverage(right)];
 const counts=Object.fromEntries(Object.keys(STATUSES).map(s=>[s,entries[s].length]));
 const partial=files.some(f=>f.rejected||f.excluded||f.excludedRows)||!(left.rows.length&&right.rows.length);
 files[0].sha256=await fingerprint(a);files[1].sha256=await fingerprint(b);
 return {entries,issues:[left,right].flatMap((f,i)=>[...f.rejected.map(({source,reason})=>({source,reason,kind:'Rejected record',file:i+1})),...f.excludedRows.map(x=>({...x,kind:'Excluded record',file:i+1})),...f.excluded.map(x=>({...x,kind:'Excluded scope',file:i+1}))]),summary:{...scope,mode:opts.mode,files,counts,rule:GST_RULE,partial,grossCompared:!dynamics}};
}
function describeSide(rows){
 if(!rows.length)return null;
 const x=rows[0];
 return {count:rows.length,source:rows.slice(0,4).map(r=>r.source).join(' | ')+(rows.length>4?' …':''),
   date:rows.length===1?x.date:'',gross:rows.length===1?pretty(x.amounts.gross):'',
   original:x.oldNumber?x.oldNumber+' · '+x.oldDate:'',
   amounts:rows.length===1?Object.fromEntries(MONEY.map(k=>[k,pretty(x.amounts[k])])):null};
}
function beforeAfter(entry){
 if(entry.a.length!==1||entry.b.length!==1)return [];
 const [a]=entry.a,[b]=entry.b;
 const rows=[['Date',a.date,b.date],...MONEY.map(k=>[COLUMN_TITLES[k],pretty(a.amounts[k]),pretty(b.amounts[k])]),
   ['Original document',[a.oldNumber,a.oldDate].filter(Boolean).join(' · '),[b.oldNumber,b.oldDate].filter(Boolean).join(' · ')],
   ...portalFields.map(k=>['Source '+k,a.fields?.[k],b.fields?.[k]])];
 return rows.filter(([label])=>entry.changes.includes(label));
}
export function pageGST(run,{filter='exceptions',offset=0}={}){
 const get=filter==='issues'?[]:Object.keys(STATUSES).filter(k=>filter==='all'||k===filter||(filter==='exceptions'&&k!=='matched'&&k!=='limited'));
 const limit=30,start=Math.max(0,Math.floor(Number(offset)||0));
 if(filter==='issues')return {offset:start,total:run.issues.length,issues:run.issues.slice(start,start+limit)};
 let count=0;const rows=[];
 for(const k of get){
   const end=count+run.entries[k].length;
   for(let i=Math.max(0,start-count);i<Math.min(run.entries[k].length,start+limit-count);i++){
     const x=run.entries[k][i],key=x.a[0]||x.b[0];
     rows.push({number:key.number,type:key.type,supplier:key.supplier,status:k,changes:x.changes,details:beforeAfter(x),a:describeSide(x.a),b:describeSide(x.b)});
   }
   count=end;
 }
 return {offset:start,total:count,rows};
}
export function exportGST(run){
 const s=run.summary,rows=[];
 let chunk='';
 const add=(v,isAmount=()=>false)=>{chunk+=v.map((x,i)=>isAmount(i)&&/^-?\d+\.\d{2,6}$/.test(x)?'"'+x+'"':safeCell(x)).join(',')+'\r\n';if(chunk.length>262_144){rows.push(chunk);chunk='';}};
 add(['Review rule',s.rule,'Mode',s.mode,'Invoice gross',s.grossCompared?'Compared':'Not supplied by the register','Recipient GSTIN',s.recipient,'Reporting period',s.period,'Coverage',s.partial?'Partial: review issues':'Supported scope only']);
 s.files.forEach((f,i)=>{
   add(['File '+(i+1),f.source.name,'SHA-256',f.sha256,'Records seen',f.records,'Accepted',f.accepted,'Rejected',f.rejected,'Excluded records',f.excludedRows,'Excluded sections/markers',f.excluded,'Preset',f.preset]);
   add(['File '+(i+1)+' accepted values (as supplied, not tax due or credit)',...MONEY.flatMap(k=>[COLUMN_TITLES[k],f.totals[k]])],i=>i%2===0&&i>=2);
   if(f.scope)add(['Register scope','Recipient GSTIN '+f.scope.recipient,'Reporting period '+f.scope.period]);
 });
 add(['Status','Supplier GSTIN','Document type','Document number','Differences','File','Source position','Section','Document date','Original number','Original date',...MONEY.map(k=>COLUMN_TITLES[k]),...portalFields.map(k=>'Portal '+k)]);
 for(const k of Object.keys(STATUSES))for(const entry of run.entries[k]){
   for(const [side,list] of [[1,entry.a],[2,entry.b]])for(const x of list)add([STATUSES[k],x.supplier,x.type,x.number,entry.changes.join('; '),side,x.source,x.section,x.date,x.oldNumber,x.oldDate,...MONEY.map(m=>pretty(x.amounts[m])),...portalFields.map(field=>x.fields?.[field])],i=>i>=11&&i<17);
 }
 for(const x of run.issues)add([x.kind,'','','',x.reason,x.file,x.source]);
 rows.push(chunk);return new Blob(['\uFEFF',...rows],{type:'text/csv;charset=utf-8'});
}
