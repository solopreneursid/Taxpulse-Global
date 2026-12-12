export const MAX_BYTES=50*1024*1024;
export const MAX_RECORDS=250_000;
export const PAGE=50;
const separators=new Map([['comma',','],['tab','\t'],['semicolon',';']]);
const encodings=new Set(['utf-8','windows-1252']);
const blank=x=>x.length===1&&!x[0].trim();
const pad=1_000_000n;
const labels={matched:'Matched','counterpart-rejected':'Counterpart rejected',changed:'Amount difference','only-a':'Only in A','only-b':'Only in B',currency:'Different currencies',duplicate:'Ambiguous duplicates'};
export const bulkStates=Object.freeze(Object.keys(labels));
const invalid=(reason,line)=>Error('CSV line '+line+': '+reason);
export function validateFile(file){
  if(!file||typeof file.stream!=='function'||!Number.isSafeInteger(file.size)||file.size<=0||file.size>MAX_BYTES)throw Error('Choose a non-empty CSV or TSV no larger than 50 MiB.');
}
export async function* csvRecords(file,opts={}){
  validateFile(file);
  const {separator='comma',encoding='utf-8',progress=()=>{}}=opts;
  if(!separators.has(separator)||!encodings.has(encoding))throw Error('Choose a supported delimiter and encoding.');
  const delim=separators.get(separator),decoder=new TextDecoder(encoding,{fatal:true});
  const reader=file.stream().getReader();
  let row=[],field='',q=0,line=1,start=1,skipLf=false,started=false,completed=false,read=0,nextReport=512*1024,rowSize=0;
  function endField(){
    row.push(field);field='';q=0;
    if(row.length>256)throw invalid('more than 256 columns.',start);
  }
  function endRow(){endField();const r=row;row=[];rowSize=0;return r;}
  try{
    while(true){
      const part=await reader.read();read+=part.value?.byteLength??0;
      if(read>MAX_BYTES)throw Error('The file exceeds 50 MiB.');
      let s;
      try{s=part.done?decoder.decode():decoder.decode(part.value,{stream:true});}
      catch{throw Error('This file cannot be read in the selected encoding. Choose UTF-8 or Windows-1252 as appropriate.');}
      if(!started&&s.length){started=true;s=s.replace(/^\uFEFF/,'');}
      for(let i=0;i<s.length;i++){
        const c=s[i];
        if(skipLf){skipLf=false;if(c==='\n')continue;}
        if(++rowSize>4_194_304)throw invalid('a single record is too large.',start);
        if(q===1){
          if(c==='"')q=2;
          else if(c==='\r'||c==='\n'){field+='\n';line++;skipLf=c==='\r';}
          else field+=c;
        }else if(q===2&&c==='"'){field+='"';q=1;}
        else if(c===delim)endField();
        else if(c==='\r'||c==='\n'){
          const first=start,vals=endRow();line++;start=line;skipLf=c==='\r';
          if(!blank(vals))yield {values:vals,line:first};
        }else if(c==='"'&&!field&&!q)q=1;
        else if(q===2||c==='"')throw invalid('invalid quoting. Fix this record before comparing.',line);
        else field+=c;
        if(field.length>262_144)throw invalid('a field exceeds 256 Ki characters.',start);
      }
      if(read>=nextReport||part.done){progress(read,file.size);nextReport=read+512*1024;}
      if(part.done){completed=true;break;}
    }
    if(q===1)throw invalid('a quoted field was not closed.',start);
    if(field||row.length||q===2){const vals=endRow();if(!blank(vals))yield {values:vals,line:start};}
  } finally{
    if(!completed)try{await reader.cancel();}catch{}
    reader.releaseLock();
  }
}
function normalizedHeader(row){
  if(!row)throw Error('No header was found in the file.');
  const names=row.values.map(s=>s.trim());
  if(names.length<2||names.some(s=>!s||s.length>180||/[\u0000-\u001f]/.test(s)))throw Error('The header must include 2–256 named columns. Confirm the delimiter and export settings.');
  if(new Set(names.map(s=>s.toLowerCase())).size!==names.length)throw Error('Column names must be unique. Rename duplicate headers before comparing.');
  return names;
}
export async function inspectCsv(file,opts){
  for await(const row of csvRecords(file,opts))return normalizedHeader(row);
  throw Error('No header was found in the file.');
}
function groupPattern(format){
  if(format==='dot')return /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,6})?$/;
  if(format==='comma')return /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,6})?$/;
  if(format==='india')return /^(?:\d+|\d{1,3},\d{3}|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,6})?$/;
  throw Error('Invalid amount format.');
}
export function exactAmount(value,format='dot'){
  let s=String(value).trim();
  let neg=false;
  if(s[0]==='('&&s.at(-1)===')'){s=s.slice(1,-1).trim();neg=true;}
  else if(s[0]==='-'||s[0]==='+'){neg=s[0]==='-';s=s.slice(1);}
  if(s.length>32||!groupPattern(format).test(s))throw Error('Amount is invalid for the selected number format.');
  const x=format==='comma'?s.replaceAll('.','').replace(',','.'):s.replaceAll(',','');
  const [w,f='']=x.split('.');
  if(w.length>16)throw Error('Amount exceeds the supported 16 whole digits.');
  const n=BigInt(w)*pad+BigInt(f.padEnd(6,'0'));
  return neg?-n:n;
}
function dec(n){
  if(n===null||n===undefined)return '';
  const x=n<0n?-n:n, frac=(x%pad).toString().padStart(6,'0').replace(/0+$/,'');
  return (n<0n?'-':'')+(x/pad).toString()+(frac?'.'+frac:'');
}
function currency(value){
 const s=String(value||'').trim().toUpperCase();
 if(!/^[A-Z]{3}$/.test(s))throw Error('Currency must be a three-letter label.');
 return s;
}
function reference(value,field){
 const s=String(value||'').trim();
 if(!s||s.length>160||/[\u0000-\u001f\u007f]/.test(s))throw Error(field+' must be a non-empty one-line key of at most 160 characters.');
 return s;
}
function prepare(head,m){
 const index=(v,kind)=>{const i=head.indexOf(v);if(i<0)throw Error('Map a '+kind+' column from the supplied file.');return i;};
 if(m.headers&&JSON.stringify(m.headers)!==JSON.stringify(head))throw Error('The file header changed. Reopen it and review the column mapping.');
 const ref=index(m.reference,'reference'),amount=index(m.amount,'amount');
 const extra=m.key2?index(m.key2,'second key'):null;
 const curr=m.currency?index(m.currency,'currency'):null;
 if(new Set([ref,amount,extra,curr].filter(i=>i!==null)).size!==[ref,amount,extra,curr].filter(i=>i!==null).length)throw Error('Each mapped field needs a different column.');
 return {ref,amount,extra,curr,fixed:curr===null?currency(m.fixedCurrency):null,format:m.format||'dot'};
}
async function indexFile(file,opts,m,progress){
 const map=new Map(), rejects=[];let head=null,p=null,total=0,valid=0;
 for await(const row of csvRecords(file,{...opts,progress})){
   if(!head){head=normalizedHeader(row);p=prepare(head,m);continue;}
   if(++total>MAX_RECORDS)throw Error('A file exceeds 250,000 data records. Split it by period or entity and compare corresponding parts.');
   let key;
   try{
     if(row.values.length!==head.length)throw Error('Row width does not match the header.');
     const ref=reference(row.values[p.ref],'Reference');
     const extra=p.extra===null?'':reference(row.values[p.extra],'Second key');
     key=JSON.stringify([ref,extra]);
     const cur=p.curr===null?p.fixed:currency(row.values[p.curr]);
     const val=exactAmount(row.values[p.amount],p.format);
     const prev=map.get(key);
     if(prev){prev.count++;prev.more??=[prev.line];if(prev.more.length<8)prev.more.push(row.line);}
     else map.set(key,{ref,extra,currency:cur,amount:val,count:1,line:row.line});
     valid++;
   }catch(e){rejects.push({line:row.line,reason:e.message,key});}
 }
 if(!head)throw Error('No header was found in a file.');
 return {map,total,valid,rejects};
}
// Link only rows with reliably parsed mapped keys. Do not infer identity from
// a malformed-width row or a missing key component, even for a partial run.
function rejectedGroups(side,other){
 const groups=new Map();
 for(const row of side.rejects){
   if(row.key===undefined||(!side.map.has(row.key)&&!other.map.has(row.key)))continue;
   const group=groups.get(row.key);
   if(!group)groups.set(row.key,{count:1,lines:[row.line]});
   else{group.count++;if(group.lines.length<8)group.lines.push(row.line);}
 }
 return groups;
}
function kind(l,r,lRejected,rRejected){
 if((l&&rRejected)||(r&&lRejected))return 'counterpart-rejected';
 if(l?.count>1||r?.count>1)return 'duplicate';
 if(!l)return 'only-b';
 if(!r)return 'only-a';
 if(l.currency!==r.currency)return 'currency';
 return l.amount===r.amount?'matched':'changed';
}
export async function reconcileBulk(a,b,setup,onProgress=()=>{}){
  if(!!setup.a.map.key2!==!!setup.b.map.key2)throw Error('Map a second key in both files or in neither.');
  const start=performance.now();
  const left=await indexFile(a,setup.a,setup.a.map,(bytes,total)=>onProgress({side:'A',bytes,total}));
  const right=await indexFile(b,setup.b,setup.b.map,(bytes,total)=>onProgress({side:'B',bytes,total}));
  const buckets=Object.fromEntries(bulkStates.map(x=>[x,[]]));
  const rejectedA=rejectedGroups(left,right),rejectedB=rejectedGroups(right,left);
  for(const [k,l] of left.map)buckets[kind(l,right.map.get(k),rejectedA.has(k),rejectedB.has(k))].push(k);
  for(const [k,r] of right.map)if(!left.map.has(k))buckets[kind(null,r,rejectedA.has(k),rejectedB.has(k))].push(k);
  const counts=Object.fromEntries(bulkStates.map(s=>[s,buckets[s].length]));
  const source=(file,which)=>({name:String(file.name||'File '+which).slice(0,240),bytes:file.size});
  const q={a:{...source(a,'A'),total:left.total,valid:left.valid,rejected:left.rejects.length},b:{...source(b,'B'),total:right.total,valid:right.valid,rejected:right.rejects.length}};
  return {
    left,right,rejectedA,rejectedB,buckets,counts,summary:{...q,counts,exceptions:bulkStates.filter(s=>s!=='matched').reduce((n,s)=>n+counts[s],0),partial:!!(q.a.rejected||q.b.rejected),milliseconds:Math.round(performance.now()-start)}
  };
}
function describe(d,s,k){
  const a=d.left.map.get(k),b=d.right.map.get(k),one=a||b;
  const side=x=>x?{currency:x.count===1?x.currency:'',amount:x.count===1?dec(x.amount):'',count:x.count,lines:x.more?.join(', ')??String(x.line)}:null;
  const rejected=x=>x?{count:x.count,lines:x.lines.join(', ')}:null;
  return {reference:one.ref,key2:one.extra,status:labels[s],a:side(a),b:side(b),
    rejectedA:rejected(d.rejectedA.get(k)),rejectedB:rejected(d.rejectedB.get(k)),
    delta:s==='changed'?dec(b.amount-a.amount):''};
}
const selectedStatuses=filter=>filter==='all'?bulkStates:filter==='exceptions'?bulkStates.filter(s=>s!=='matched'):bulkStates.includes(filter)?[filter]:[];
function* selected(d,filter,query){
  const term=String(query||'').slice(0,160).trim().toLowerCase();
  for(const s of selectedStatuses(filter))for(const k of d.buckets[s]){
    const x=d.left.map.get(k)||d.right.map.get(k);
    if(!term||x.ref.toLowerCase().includes(term)||x.extra.toLowerCase().includes(term))yield [s,k];
  }
}
export function pageBulk(d,{filter='exceptions',query='',offset=0}={}){
 const rows=[];let total=0;
 const start=Math.max(0,Math.min(MAX_RECORDS*2,Number.isFinite(offset)?Math.floor(offset):0));
 if(!String(query||'').trim()){
   for(const s of selectedStatuses(filter)){
     const group=d.buckets[s], from=Math.max(0,start-total), until=Math.min(group.length,start+PAGE-total);
     for(let i=from;i<until;i++)rows.push(describe(d,s,group[i]));
     total+=group.length;
   }
 }else{
   for(const [s,k] of selected(d,filter,query)){
     if(total>=start&&rows.length<PAGE)rows.push(describe(d,s,k));
     total++;
   }
 }
 return {rows,total,offset:start};
}
export function safeCell(v){
 let s=String(v??'');
 if(/^[\s\p{Cf}\p{Cc}]*[=+\-@＝＋－＠]/u.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
}
const moneyCell=x=>x===''?'""':/^-?\d{1,20}(?:\.\d{1,6})?$/.test(x)?'"'+x+'"':safeCell(x);
export function exportBulk(d,kindToExport='exceptions'){
 const chunks=['\uFEFF'];let buffer='';
 const row=values=>{
   buffer+=values.join(',')+'\r\n';
   if(buffer.length>=262_144){chunks.push(buffer);buffer='';}
 };
 if(kindToExport==='rejects'){
    row(['File side','Source file','Physical source line','Reason','Parsed reference','Parsed second key'].map(safeCell));
    for(const [tag,side] of [['A',d.left],['B',d.right]])for(const r of side.rejects){
      const keys=r.key===undefined?['','']:JSON.parse(r.key);
      row([tag,d.summary[tag.toLowerCase()].name,r.line,r.reason,...keys].map(safeCell));
    }
 }else{
    row(['Input quality','Source A','Source B','Reference','Second key','Classification','A currency','A amount','A record count','A first source lines','B currency','B amount','B record count','B first source lines','B minus A (same currency)','A rejected count','A first rejected source lines','B rejected count','B first rejected source lines'].map(safeCell));
    const qc=d.summary.partial?'Partial: at least one rejected row':'All supplied rows parsed';
    for(const [s,key] of selected(d,kindToExport==='all'?'all':'exceptions','')){
       const r=describe(d,s,key);const a=r.a??{},b=r.b??{};
       row([qc,d.summary.a.name,d.summary.b.name,r.reference,r.key2,r.status,a.currency].map(safeCell).concat([moneyCell(a.amount||''),safeCell(a.count),safeCell(a.lines),safeCell(b.currency),moneyCell(b.amount||''),safeCell(b.count),safeCell(b.lines),moneyCell(r.delta),safeCell(r.rejectedA?.count),safeCell(r.rejectedA?.lines),safeCell(r.rejectedB?.count),safeCell(r.rejectedB?.lines)]));
    }
 }
 if(buffer)chunks.push(buffer);
 return new Blob(chunks,{type:'text/csv;charset=utf-8'});
}
export function makeBenchmark(n=100_000,padding=0){
 const a=['Ledger Ref,Amount,CCY,Description\n'],b=['Bank ref,ISO currency,Net amount,Extra note\n'];
 const p='x'.repeat(padding);
 let A='',B='';
 for(let i=0;i<n;i++){
   const ref='TX'+i,whole=i%201_023,frac=i%100;
   const dec=String(frac).padStart(2,'0');
   A+=ref+','+whole+'.'+dec+',INR,'+p+'\n';
   B+=ref+',INR,'+(whole+(i%1000===0?1:0))+'.'+dec+','+p+'\n';
   if(i%2048===2047){a.push(A);b.push(B);A='';B='';}
 }
 a.push(A);b.push(B);
 return {a:new Blob(a),b:new Blob(b),setup:{a:{map:{reference:'Ledger Ref',amount:'Amount',currency:'CCY'}},b:{map:{reference:'Bank ref',amount:'Net amount',currency:'ISO currency'}}}};
}
