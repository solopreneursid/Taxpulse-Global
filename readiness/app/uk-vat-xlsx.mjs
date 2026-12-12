// UK VAT snapshots: detached OOXML read only, no formula execution, no support
// for legacy Excel, source authentication, rate logic or tax computations.
// Structure: https://learn.microsoft.com/en-us/office/open-xml/spreadsheet/structure-of-a-spreadsheetml-document
// Shared strings: https://learn.microsoft.com/en-us/office/open-xml/spreadsheet/working-with-the-shared-string-table
// ZIP: https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT
// Bounded browser inflating: https://compression.spec.whatwg.org/
const MAX_FILE=12*1024*1024,MAX_ENTRY=8*1024*1024,MAX_TOTAL=32*1024*1024,MAX_ENTRIES=200,MAX_SHEETS=12;
const decoder=new TextDecoder('utf-8',{fatal:true});
const controls=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;
const badWorkbook=message=>{throw Error(message);};
const zipError=()=>badWorkbook('The XLSX ZIP package is incomplete or corrupt.');
const xmlError=()=>badWorkbook('An XLSX XML part is malformed or uses an unsupported format.');
const unsupported=()=>badWorkbook('Use a non-macro .xlsx workbook with no external links or data connections.');
const sizeError=()=>badWorkbook('This XLSX is too large or expands beyond the workbook reading limits. Use a compact nine-box copy.');
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let x=0;x<8;x++)n=(n>>>1)^(n&1?0xedb88320:0);
  return n>>>0;
});
function crc32(bytes){
  let sum=0xffffffff;
  for(const x of bytes)sum=crcTable[(sum^x)&255]^(sum>>>8);
  return (sum^0xffffffff)>>>0;
}
function utf8(bytes,fail=xmlError){
  try{return decoder.decode(bytes);}catch{fail();}
}
function invalidPath(p){
  return !p||p.length>240||p[0]==='/'||p.includes('//')||/[\\:\x00-\x1f\x7f?#]/.test(p)||p.replace(/\/$/,'').split('/').some(x=>x==='.'||x==='..'||!x);
}
const dangerPart=name=>/(^|\/)(?:externallinks|connections(?:\.xml)?|querytables|vbaproject(?:signature)?\.bin|vbaData\.xml|activex|embeddings|macrosheets)(?:[\/.]|$)/i.test(name);
function zipIndex(bytes){
  const end=bytes.length,view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
  const bounds=(start,len,cap=end)=>{if(start<0||len<0||start+len>cap)zipError();};
  if(end<22)zipError();
  let eocd=-1;
  for(let p=end-22;p>=Math.max(0,end-65_557);p--){
    if(u32(p)===0x06054b50&&p+22+u16(p+20)===end){eocd=p;break;}
  }
  if(eocd<0||u16(eocd+4)||u16(eocd+6)||u16(eocd+8)!==u16(eocd+10))zipError();
  const count=u16(eocd+10),cdSize=u32(eocd+12),cdOffset=u32(eocd+16);
  if(count<1||count>MAX_ENTRIES)sizeError();
  if(cdOffset+cdSize!==eocd)zipError();
  function extraFields(start,len){
    const stop=start+len;
    while(start<stop){
      bounds(start,4,stop);
      const id=u16(start),size=u16(start+2);start+=4;
      bounds(start,size,stop);
      if(id===1)badWorkbook('ZIP64 XLSX packages are not supported. Save a compact .xlsx copy.');
      start+=size;
    }
  }
  const lookup=new Map(),lower=new Set(),ranges=[];
  let ptr=cdOffset,quantity=0;
  for(let i=0;i<count;i++){
    bounds(ptr,46,eocd);
    if(u32(ptr)!==0x02014b50||u16(ptr+34))zipError();
    const flags=u16(ptr+8),method=u16(ptr+10),crc=u32(ptr+16),packed=u32(ptr+20),size=u32(ptr+24);
    const nameLen=u16(ptr+28),extraLen=u16(ptr+30),commentLen=u16(ptr+32),local=u32(ptr+42);
    if(flags&~0x080e||(method!==0&&method!==8)||(method===0&&(flags&6))||(method===0&&packed!==size))badWorkbook('This XLSX uses protected or unsupported ZIP compression.');
    const nameAt=ptr+46;
    bounds(nameAt,nameLen+extraLen+commentLen,eocd);
    const rawName=bytes.subarray(nameAt,nameAt+nameLen);
    if(!(flags&0x0800)&&rawName.some(n=>n>127))zipError();
    const name=utf8(rawName,zipError);
    if(invalidPath(name)||lower.has(name.toLowerCase()))zipError();
    if(dangerPart(name))unsupported();
    lower.add(name.toLowerCase());
    extraFields(nameAt+nameLen,extraLen);
    ptr=nameAt+nameLen+extraLen+commentLen;
    quantity+=size;
    if(size>MAX_ENTRY||quantity>MAX_TOTAL||(size>1024*1024&&size>packed*240))sizeError();

    bounds(local,30,cdOffset);
    if(u32(local)!==0x04034b50||u16(local+6)!==flags||u16(local+8)!==method)zipError();
    const localNameLen=u16(local+26),localExtraLen=u16(local+28),dataOffset=local+30+localNameLen+localExtraLen;
    bounds(local+30,localNameLen+localExtraLen+packed,cdOffset);
    if(localNameLen!==nameLen||!rawName.every((v,k)=>bytes[local+30+k]===v))zipError();
    extraFields(local+30+localNameLen,localExtraLen);
    let last=dataOffset+packed;
    if(flags&8){
      // Descriptor is either the three ZIP32 members alone or signature + members.
      bounds(last,12,cdOffset);
      const matches=pos=>pos+12<=cdOffset&&u32(pos)===crc&&u32(pos+4)===packed&&u32(pos+8)===size;
      if(matches(last))last+=12;
      else if(u32(last)===0x08074b50&&matches(last+4))last+=16;
      else zipError();
    }else if(u32(local+14)!==crc||u32(local+18)!==packed||u32(local+22)!==size)zipError();
    if(name.endsWith('/')&&(packed||size))zipError();
    ranges.push([local,last]);
    lookup.set(name,{dataOffset,packed,size,method,crc});
  }
  if(ptr!==eocd)zipError();
  ranges.sort((a,b)=>a[0]-b[0]);
  if(ranges[0][0]!==0)zipError();
  for(let i=1;i<ranges.length;i++)if(ranges[i][0]<ranges[i-1][1])zipError();
  async function read(name){
    const f=lookup.get(name);
    if(!f||name.endsWith('/'))badWorkbook('The XLSX workbook is missing a required package part.');
    const input=bytes.subarray(f.dataOffset,f.dataOffset+f.packed);
    let content=input;
    if(f.method===8){
      let decompressor;
      try{decompressor=new DecompressionStream('deflate-raw');}catch{
        badWorkbook('This browser cannot decompress XLSX safely. Export the nine boxes to the CSV template instead.');
      }
      const reader=new Blob([input]).stream().pipeThrough(decompressor).getReader();
      content=new Uint8Array(f.size);
      let written=0;
      try{
        while(true){
          const {done,value}=await reader.read();
          if(done)break;
          if(written+value.byteLength>f.size){
            await reader.cancel().catch(()=>{});
            sizeError();
          }
          content.set(value,written);written+=value.byteLength;
        }
      }catch(e){
        if(e?.message?.startsWith('This XLSX is too large'))throw e;
        zipError();
      }finally{reader.releaseLock();}
      if(written!==f.size)zipError();
    }
    if(crc32(content)!==f.crc)zipError();
    return content;
  }
  return {names:[...lookup.keys()],read};
}

// XML subset for OOXML packages. This code never constructs browser DOM,
// evaluates markup, resolves entities externally, or accesses URLs.
const entities={amp:'&',lt:'<',gt:'>',apos:"'",quot:'"'};
function unescapeXml(s){
  if(controls.test(s))xmlError();
  if(!s.includes('&'))return s;
  let end=0,out='';
  for(let at=s.indexOf('&');at!==-1;at=s.indexOf('&',end)){
    out+=s.slice(end,at);
    const stop=s.indexOf(';',at+1);
    if(stop<0||stop-at>12)xmlError();
    const key=s.slice(at+1,stop);
    if(Object.hasOwn(entities,key))out+=entities[key];
    else if(/^#(?:\d{1,8}|x[0-9a-fA-F]{1,6})$/.test(key)){
      const cp=key[1]==='x'?Number.parseInt(key.slice(2),16):Number(key.slice(1));
      if(!((cp===9||cp===10||cp===13)||(cp>=32&&cp<=0xd7ff)||(cp>=0xe000&&cp<=0xfffd)||(cp>=0x10000&&cp<=0x10ffff)))xmlError();
      const letter=String.fromCodePoint(cp);
      if(controls.test(letter))xmlError();
      out+=letter;
    }else xmlError();
    end=stop+1;
  }
  return out+s.slice(end);
}
const localName=n=>n.slice(n.lastIndexOf(':')+1);
const validQName=/^[A-Za-z_][A-Za-z0-9_.-]*(?::[A-Za-z_][A-Za-z0-9_.-]*)?$/;
function boundNamespace(qname,attrs,stack,attribute=false){
  const at=qname.indexOf(':'),prefix=at>=0?qname.slice(0,at):'';
  if(!prefix&&attribute)return '';
  if(prefix==='xml')return 'http://www.w3.org/XML/1998/namespace';
  const key=prefix?'xmlns:'+prefix:'xmlns';
  if(Object.hasOwn(attrs,key)){
    if(prefix&&!attrs[key])xmlError();
    return attrs[key];
  }
  for(let index=stack.length-1;index>=0;index--){
    const parent=stack[index];
    if(Object.hasOwn(parent.attrs,key)){
      if(prefix&&!parent.attrs[key])xmlError();
      return parent.attrs[key];
    }
  }
  if(prefix)xmlError();
  return '';
}
function parseXml(s){
  const stack=[];
  let root=null,at=0,count=0,declared=false;
  const nameToken=/[A-Za-z_][A-Za-z0-9_.:-]*/y;
  const whitespace=/[\t\r\n ]*/y;
  const textFrom=(begin,end)=>{
    const raw=s.slice(begin,end);
    if(raw.includes(']]>'))xmlError();
    if(stack.length){
      if(raw.length>262_144)xmlError();
      const cur=stack.at(-1);
      cur.text+=unescapeXml(raw);
      if(cur.text.length>262_144)xmlError();
    }else if(raw.trim())xmlError();
  };
  function space(){
    whitespace.lastIndex=at;const m=whitespace.exec(s);
    at+=m[0].length;return m[0].length;
  }
  function token(){
    nameToken.lastIndex=at;
    const match=nameToken.exec(s);
    if(!match||match[0].length>100||!validQName.test(match[0]))xmlError();
    at+=match[0].length;return match[0];
  }
  while(at<s.length){
    const found=s.indexOf('<',at);
    if(found<0){textFrom(at,s.length);break;}
    textFrom(at,found);
    if(s.startsWith('<!--',found)){
      const stop=s.indexOf('-->',found+4);
      if(stop<0||s.slice(found+4,stop).includes('--'))xmlError();
      at=stop+3;continue;
    }
    if(s.startsWith('<?xml ',found)){
      const stop=s.indexOf('?>',found+6);
      if(root||declared||found!==0||stop<0||stop-found>160)xmlError();
      const head=s.slice(found+5,stop);
      if(!/^\s+version\s*=\s*["']1\.0["'](?:\s+encoding\s*=\s*["']utf-8["'])?(?:\s+standalone\s*=\s*["'](?:yes|no)["'])?\s*$/i.test(head))xmlError();
      declared=true;at=stop+2;continue;
    }
    if(s.startsWith('<!',found)||s.startsWith('<?',found))xmlError();
    if(s.startsWith('</',found)){
      at=found+2;
      const name=token();space();
      if(s[at++]!=='>'||stack.pop()?.name!==name)xmlError();
      continue;
    }
    if(++count>110_000||stack.length>=42)sizeError();
    at=found+1;
    const name=token(),attrs=Object.create(null);
    let selfClosing=false;
    for(let a=0;;a++){
      const spaced=space();
      if(s[at]==='>'){at++;break;}
      if(s[at]==='/'&&s[at+1]==='>'){selfClosing=true;at+=2;break;}
      if(a>=60||!spaced)xmlError();
      const key=token();space();
      if(s[at++]!=='=')xmlError();
      space();
      const quote=s[at++];
      if(quote!=='"'&&quote!=="'")xmlError();
      const stop=s.indexOf(quote,at);
      if(stop<0||stop-at>4096||Object.hasOwn(attrs,key))xmlError();
      const raw=s.slice(at,stop);
      if(raw.includes('<'))xmlError();
      attrs[key]=unescapeXml(raw);at=stop+1;
    }
    const attributeNamespaces=Object.create(null);
    for(const key of Object.keys(attrs)){
      if(key!=='xmlns'&&!key.startsWith('xmlns:'))attributeNamespaces[key]=boundNamespace(key,attrs,stack,true);
    }
    const node={name,tag:localName(name),namespace:boundNamespace(name,attrs,stack),attributeNamespaces,attrs,text:'',children:[]};
    if(stack.length)stack.at(-1).children.push(node);
    else if(root)xmlError();
    else root=node;
    if(!selfClosing)stack.push(node);
  }
  if(stack.length||!root)xmlError();
  return root;
}
const children=(node,name)=>node.children.filter(x=>x.tag===name&&x.namespace===node.namespace);
function singleton(node,tag,needed=false){
  const out=children(node,tag);
  if(out.length>1||(needed&&!out.length))xmlError();
  return out[0];
}
const ns=node=>node.namespace;
const sheetNS=new Set(['http://schemas.openxmlformats.org/spreadsheetml/2006/main','http://purl.oclc.org/ooxml/spreadsheetml/main']);
const pkgRelNS='http://schemas.openxmlformats.org/package/2006/relationships';
const contentNS='http://schemas.openxmlformats.org/package/2006/content-types';
const relationshipKind=type=>{
  if(typeof type!=='string'||(!type.startsWith('http://schemas.openxmlformats.org/officeDocument/2006/relationships/')&&!type.startsWith('http://purl.oclc.org/ooxml/officeDocument/relationships/')))return '';
  return type.split('/').at(-1);
};
function relationships(node){
  if(node.tag!=='Relationships'||ns(node)!==pkgRelNS)xmlError();
  const relations=new Map();
  for(const child of node.children){
    if(child.tag!=='Relationship'||ns(child)!==pkgRelNS)xmlError();
    const {Id,Type,Target,TargetMode}=child.attrs;
    if(!Id||relations.has(Id)||!Type||!Target)xmlError();
    if(TargetMode&&TargetMode!=='Internal')unsupported();
    if(/[\\:\x00-\x1f\x7f#?]/.test(Target)||Target.startsWith('//')||/%(?:2f|5c|00)/i.test(Target)||/externallink|macro|vba|activex|oleobject|connections|querytable/i.test(Type))unsupported();
    relations.set(Id,{kind:relationshipKind(Type),target:Target});
  }
  return relations;
}
function resolvePath(path,target){
  let text;
  try{text=decodeURIComponent(target);}catch{xmlError();}
  if(!text||/[\\:\x00-\x1f\x7f#?]/.test(text)||text.startsWith('//'))unsupported();
  const from=text.startsWith('/')?[]:path.split('/').slice(0,-1);
  for(const token of text.replace(/^\//,'').split('/')){
    if(!token)xmlError();
    if(token==='..'){
      if(!from.length)xmlError();
      from.pop();
    }else if(token!=='.')from.push(token);
  }
  const result=from.join('/');
  if(invalidPath(result)||dangerPart(result))unsupported();
  return result;
}
function uniqueRelation(rels,kind,required=false){
  const hits=[...rels.values()].filter(x=>x.kind===kind);
  if(hits.length>1||(required&&!hits.length))xmlError();
  return hits[0];
}
function markedWorkbook(contents,path){
  if(contents.tag!=='Types'||ns(contents)!==contentNS)xmlError();
  let matches=0;
  for(const c of contents.children){
    if((c.tag!=='Default'&&c.tag!=='Override')||ns(c)!==contentNS)xmlError();
    const {PartName,ContentType}=c.attrs;
    if(!ContentType)xmlError();
    if(/macro|externalLink|vba|activex|oleObject|connections|queryTable/i.test(ContentType))unsupported();
    if(PartName==='/'+path){
      if(ContentType!=='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml')unsupported();
      matches++;
    }
  }
  if(matches!==1)unsupported();
}

const numberField=/^[1-9]\d*$/;
function indexValue(v,max,allowZero=false){
  if(typeof v!=='string'||v.length>8||!(allowZero?/^(?:0|[1-9]\d*)$/:numberField).test(v))xmlError();
  const n=Number(v);
  if(n>max)sizeError();
  return n;
}
function textRuns(n){
  let text='';
  for(const sub of n.children){
    if(ns(sub)!==ns(n))xmlError();
    if(sub.tag==='t'){
      if(sub.children.length)xmlError();
      text+=sub.text;
    }else if(sub.tag==='r'){
      const node=singleton(sub,'t',true);
      if(node.children.length)xmlError();
      text+=node.text;
    }else if(sub.tag!=='rPh'&&sub.tag!=='phoneticPr')xmlError();
    if(text.length>32_000)sizeError();
  }
  return text;
}
function sharedStrings(node){
  if(node.tag!=='sst'||!sheetNS.has(ns(node)))xmlError();
  const items=children(node,'si');
  if(items.length>30_000)sizeError();
  return items.map(textRuns);
}
function styleFormats(node){
  if(node.tag!=='styleSheet'||!sheetNS.has(ns(node)))xmlError();
  const custom=new Map();
  const formats=singleton(node,'numFmts');
  if(formats){
    for(const n of children(formats,'numFmt')){
      const id=indexValue(n.attrs.numFmtId,65_535,true);
      if(custom.has(id)||!n.attrs.formatCode)xmlError();
      custom.set(id,n.attrs.formatCode);
    }
  }
  const slots=singleton(node,'cellXfs',true);
  return children(slots,'xf').map(n=>{
    const id=indexValue(n.attrs.numFmtId||'0',65_535,true);
    if(id===9||id===10||id===12||id===13||id===14||id===15||id===16||id===17||id===18||id===19||id===20||id===21||id===22||
      (id>=27&&id<=36)||(id>=45&&id<=47)||(id>=50&&id<=58))return false;
    const pattern=custom.get(id);
    if(id>=164&&!pattern)return false;
    if(!pattern)return true;
    const stripped=pattern.replace(/"(?:[^"]|"")*"|\\.|_.|\*./g,'');
    if(/\[(?:[hms]+)\]/i.test(stripped))return false;
    return !/[ymdhs%\/]/i.test(stripped.replace(/\[[^\]]*\]/g,''));
  });
}
function colValue(letters){
  let n=0;
  for(const char of letters)n=n*26+char.charCodeAt(0)-64;
  return n;
}
function coords(v){
  if(typeof v!=='string')xmlError();
  const m=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(v);
  if(!m)xmlError();
  const result={col:colValue(m[1]),row:Number(m[2])};
  if(result.col>16384||result.row>1_048_576)xmlError();
  return result;
}
const isTrue=v=>v==='1'||v==='true';
function worksheet(node,strings){
  if(node.tag!=='worksheet'||!sheetNS.has(ns(node)))xmlError();
  const root=singleton(node,'sheetData',true),rows=new Map(),hiddenCols=[],merged=[];
  let cells=0;
  const colHeader=singleton(node,'cols');
  if(colHeader){
    for(const n of children(colHeader,'col')){
      const min=indexValue(n.attrs.min,16384),max=indexValue(n.attrs.max,16384);
      if(max<min)xmlError();
      if(isTrue(n.attrs.hidden))hiddenCols.push([min,max]);
    }
  }
  const ranges=singleton(node,'mergeCells');
  if(ranges)for(const n of children(ranges,'mergeCell')){
    if(merged.length>=2_000)sizeError();
    const [a,b,more]=(n.attrs.ref||'').split(':');
    if(!a||!b||more!==undefined)xmlError();
    const start=coords(a),end=coords(b);
    if(start.row>end.row||start.col>end.col)xmlError();
    merged.push({start,end});
  }
  for(const row of children(root,'row')){
    if(rows.size>=5_000)sizeError();
    const number=indexValue(row.attrs.r,1_048_576);
    if(rows.has(number))xmlError();
    const fields=new Map();
    for(const cell of children(row,'c')){
      if(++cells>45_000)sizeError();
      const cellRef=cell.attrs.r,{col,row:foundRow}=coords(cellRef);
      if(foundRow!==number||fields.has(col))xmlError();
      const type=cell.attrs.t||'n';
      const formula=!!singleton(cell,'f'), val=singleton(cell,'v'), inline=singleton(cell,'is');
      if(val?.children.length)xmlError();
      let text=val?.text??'';
      if(type==='s'&&text){
        const index=indexValue(text.trim(),29_999,true);
        if(index>=strings.length)xmlError();
        text=strings[index];
      }else if(type==='inlineStr'&&inline){
        if(val)xmlError();
        text=textRuns(inline);
      }else if(inline)xmlError();
      const style=indexValue(cell.attrs.s||'0',65_535,true);
      fields.set(col,{cell:cellRef,col,row:number,type,text,formula,style});
    }
    rows.set(number,{hidden:isTrue(row.attrs.hidden),fields});
  }
  return {rows,hiddenCols,merged};
}
function tableText(cell){
  if(!cell||cell.formula||!['n','s','str','inlineStr'].includes(cell.type))return '';
  return cell.text.trim().replace(/[\t \u00a0]+/g,' ');
}
function box(cell,verbose=false){
  const label=tableText(cell);
  const by=/^box ?([1-9])(?:$|[ \t:–—-])/i.exec(label);
  if(by&&(verbose||label.replace(/ /g,'').length===4))return Number(by[1]);
  if(!verbose&&/^[1-9]$/.test(label))return Number(label);
  return null;
}
function isVatLabel(s){
  const v=s.trim().replace(/^[\t ]+/,'');
  return /^(?:(?:uk|mtd)\s+)*vat return(?:$|[\s():–—-])/i.test(v);
}
const boxHeaders=new Set(['box','box number','vat box','vat box number']);
const amountHeaders=new Set(['amount','return amount','reported amount','vat amount','amount gbp','amount (gbp)','amount (£)','return amount (gbp)','return amount (£)']);
function hidden(sheet,row,col){
  return sheet.rows.get(row)?.hidden||sheet.hiddenCols.some(([min,max])=>col>=min&&col<=max);
}
function isMerged(sheet,row,col){
  return sheet.merged.some(({start,end})=>row>=start.row&&row<=end.row&&col>=start.col&&col<=end.col);
}
function rowWindow(r,from,to){
  const set=[];
  for(let i=from;i<=to;i++)set.push(r.get(i));
  return set;
}
function boxSequence(records,label,verbose){
  return records.map(row=>box(row?.fields.get(label),verbose));
}
function visibleCandidates(sheet,name){
  if(!isVatLabel(name)&&![...sheet.rows.entries()].some(([i,r])=>i<=30&&!r.hidden&&[...r.fields.values()].some(c=>!hidden(sheet,c.row,c.col)&&isVatLabel(tableText(c)))))return [];
  const result=[],headerBands=[];
  const ordered=[...sheet.rows.entries()].sort((a,b)=>a[0]-b[0]);
  for(const [start,r] of ordered){
    if(r.hidden)continue;
    const keys=[],amounts=[];
    for(const c of r.fields.values()){
      const label=tableText(c).toLowerCase();
      if(boxHeaders.has(label)&&!hidden(sheet,start,c.col))keys.push(c.col);
      if(amountHeaders.has(label)&&!hidden(sheet,start,c.col))amounts.push(c.col);
    }
    for(const label of keys){
      const records=rowWindow(sheet.rows,start+1,start+9);
      const labels=boxSequence(records,label,false);
      // An explicit header and at least one box start a candidate, even
      // when a missing/duplicate value would make that candidate unusable.
      if(!labels.some(Boolean))continue;
      const amountCols=amounts.filter(col=>col>label);
      if(!amountCols.length)continue;
      headerBands.push([start+1,start+9,label]);
      const next=sheet.rows.get(start+10)?.fields.get(label);
      result.push({sheet,start:start+1,label,records,labels,amounts:amountCols,extra:!!box(next)});
    }
  }
  // A second supported shape has nine consecutive “Box N: …” labels and
  // one amount column to the right. Ambiguous columns are never selected.
  for(const [start,r] of ordered){
    if(r.hidden)continue;
    for(const c of r.fields.values()){
      if(!box(c,true)||hidden(sheet,start,c.col)||headerBands.some(([a,b,col])=>start>=a&&start<=b&&c.col===col))continue;
      const before=sheet.rows.get(start-1)?.fields.get(c.col);
      if(box(before,true))continue;
      const records=rowWindow(sheet.rows,start,start+8);
      const labels=boxSequence(records,c.col,true);
      if(labels.every(Boolean)){
        const amountCols=new Set();
        for(const line of records)for(const e of line.fields.values()){
          if(e.col>c.col&&!hidden(sheet,e.row,e.col)&&(e.formula||['e','b','d'].includes(e.type)||(/^[£+\u2212\-\d]/.test(e.text.trim())&&/[\d]/.test(e.text))))amountCols.add(e.col);
        }
        const next=sheet.rows.get(start+9)?.fields.get(c.col);
        result.push({sheet,start,label:c.col,records,labels,amounts:[...amountCols],extra:!!box(next,true)});
      }
    }
  }
  return result;
}
function amountString(value,numeric,where){
  const s=value.trim().replace(/^\u2212/,'-');
  const m=(numeric?/^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d{1,3}))?$/:/^([+-]?)(\d+)(?:\.(\d+))?$/).exec(s);
  if(!m||s.length>55)badWorkbook(where+' is not a plain decimal amount. Use the confirmed amount in the CSV template.');
  const index=m[2].length+Number(m[4]||0),digits=m[2]+(m[3]||'');
  if(!/[1-9]/.test(digits))return '0';
  if(index<-60||index>60)badWorkbook(where+' exceeds the supported exact precision. Use the confirmed amount in the CSV template.');
  const whole=(index<=0?'0':digits.slice(0,index).padEnd(index,'0')).replace(/^0+(?=\d)/,'');
  const tail=(index<0?'0'.repeat(-index)+digits:digits.slice(index)).replace(/0+$/,'');
  if(whole.length>16||tail.length>6)badWorkbook(where+' exceeds 16 whole or 6 fractional digits. No rounding was applied. Use the confirmed amount in the CSV template.');
  return (m[1]==='-'?'-':'')+whole+(tail?'.'+tail:'');
}
function extractCandidate(candidate,formats){
  const {sheet,name,start,label,records,labels,extra,amounts}=candidate;
  if(extra||labels.includes(null)||new Set(labels).size!==9)badWorkbook('The VAT grid is missing a box or repeats a box. Supply exactly one BOX1 through BOX9.');
  if(amounts.length!==1)badWorkbook('The VAT grid does not identify exactly one amount column. Use one labeled amount column or the CSV template.');
  const col=amounts[0],items=[];
  for(let i=0;i<9;i++){
    const row=start+i,entry=records[i]?.fields.get(col),reference='BOX'+labels[i];
    if(hidden(sheet,row,label)||hidden(sheet,row,col)||isMerged(sheet,row,label)||isMerged(sheet,row,col))badWorkbook('The VAT grid contains a hidden or merged box row or column. Use a visible, unmerged copy.');
    const where=reference+(entry?' ('+entry.cell+')':'');
    if(entry?.formula)badWorkbook(where+' uses a formula. Use confirmed literal values in a separate review-only copy or the CSV template.');
    if(!entry||!entry.text.trim())badWorkbook(where+' has no amount. An empty cell is not zero.');
    if(!['n','s','str','inlineStr'].includes(entry.type)||(entry.type==='n'&&formats[entry.style]!==true))badWorkbook(where+' is an error, a date or a non-amount cell. Supply the confirmed amount as a literal.');
    const amount=amountString(entry.text,entry.type==='n',where),cell=entry.cell;
    items.push({reference,amount,cell,source:"'"+name.replaceAll("'","''")+"'!"+cell});
  }
  items.sort((a,b)=>a.reference.localeCompare(b.reference));
  return items;
}
// Only files are returned. Scope/period/currency are declarations in the
// Country Review app, never inferred from workbook brands or number formats.
export async function readUKVATWorkbook(file){
  if(!file||typeof file.arrayBuffer!=='function'||typeof file.size!=='number'||!file.size)badWorkbook('Choose a non-empty UK VAT .xlsx workbook.');
  if(file.size>MAX_FILE)sizeError();
  if(typeof file.name==='string'&&!/\.xlsx$/i.test(file.name))badWorkbook('Only non-macro .xlsx workbooks are supported. Use the CSV template for other formats.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes.length!==file.size||bytes.length>MAX_FILE)zipError();
  const zip=zipIndex(bytes),readParts=new Set();
  const readXml=async name=>{
    const data=await zip.read(name);readParts.add(name);return parseXml(utf8(data));
  };
  const rels=new Map();
  for(const name of zip.names.filter(x=>x.endsWith('.rels'))){
    if(rels.size>=36)sizeError();
    rels.set(name,relationships(await readXml(name)));
  }
  const packageRoot=rels.get('_rels/.rels');
  if(!packageRoot)xmlError();
  const workbookPath=resolvePath('',uniqueRelation(packageRoot,'officeDocument',true).target);
  markedWorkbook(await readXml('[Content_Types].xml'),workbookPath);
  const wb=await readXml(workbookPath);
  if(wb.tag!=='workbook'||!sheetNS.has(ns(wb)))xmlError();
  if(singleton(wb,'externalReferences'))unsupported();
  const names=workbookPath.split('/'),filename=names.pop();
  const relPath=[...names,'_rels',filename+'.rels'].join('/');
  const links=rels.get(relPath);
  if(!links)xmlError();
  const shared=uniqueRelation(links,'sharedStrings'),styles=uniqueRelation(links,'styles');
  const strings=shared?sharedStrings(await readXml(resolvePath(workbookPath,shared.target))):[];
  const formats=styles?styleFormats(await readXml(resolvePath(workbookPath,styles.target))):[true];
  if(!formats.length)xmlError();
  const refs=children(singleton(wb,'sheets',true),'sheet');
  if(!refs.length||refs.length>MAX_SHEETS)sizeError();
  const usedNames=new Set(),usedTargets=new Set(),candidates=[];
  for(const s of refs){
    const name=s.attrs.name;
    if(!name||name.length>31||controls.test(name)||/[\\/*?:\[\]\n\r\t]/.test(name)||usedNames.has(name.toLowerCase()))xmlError();
    usedNames.add(name.toLowerCase());
    const ids=Object.entries(s.attrs).filter(([k])=>localName(k)==='id'&&
      ['http://schemas.openxmlformats.org/officeDocument/2006/relationships','http://purl.oclc.org/ooxml/officeDocument/relationships'].includes(s.attributeNamespaces[k]));
    if(ids.length!==1)xmlError();
    const link=links.get(ids[0][1]);
    if(!link)xmlError();
    const target=resolvePath(workbookPath,link.target);
    if(usedTargets.has(target))xmlError();
    usedTargets.add(target);
    if(s.attrs.state&&s.attrs.state!=='visible')continue;
    if(link.kind!=='worksheet')continue;
    const data=worksheet(await readXml(target),strings);
    for(const candidate of visibleCandidates(data,name))candidates.push({...candidate,name});
  }
  if(candidates.length!==1)badWorkbook(candidates.length?'More than one possible VAT box grid was found. Supply one visible return grid only.':
    'No supported VAT Return grid found. Use a VAT Return sheet with Box and Amount headers, or a labeled nine-box summary.');
  const items=extractCandidate(candidates[0],formats);
  for(const name of zip.names)if(!name.endsWith('/')&&!readParts.has(name))await zip.read(name);
  const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
  const lines=['reference,amount,workbook_source',...items.map(({reference,amount,source})=>[reference,amount,source].map(quote).join(','))];
  const csv=new File([lines.join('\r\n')+'\r\n'],'UK VAT workpaper.csv',{type:'text/csv;charset=utf-8'});
  return {file:csv,sheetName:candidates[0].name,positions:items.map(({reference,cell})=>({reference,cell})),warnings:[
    'These are literal values from one recognized workbook grid. Confirm the entity, VAT period and currency against the original.',
    'Supported layout verified with fictional examples. Native Xero workbook compatibility has not been qualified.'
  ]};
}
