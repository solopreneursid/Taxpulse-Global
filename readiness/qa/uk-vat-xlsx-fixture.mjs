// Independently authored synthetic OOXML. No native Xero export or real tax data.
const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE='http://schemas.openxmlformats.org/package/2006/relationships';
const TYPES='http://schemas.openxmlformats.org/package/2006/content-types';
const XLSX='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml';
const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const bytes=new TextEncoder();
export const fixtureAmounts=['1250.50','0','1250.50','100.25','1150.25','12000','3200','0','0'];
const xml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;');
const cell=(addr,value)=>'<c r="'+addr+'" t="inlineStr"><is><t>'+xml(value)+'</t></is></c>';
const numeric=(addr,value,extra='')=>'<c r="'+addr+'"'+extra+'><v>'+xml(value)+'</v></c>';
const row=(n,c,extra='')=>'<row r="'+n+'"'+extra+'>'+c+'</row>';
function buildSheet(o){
  const labeled=o.layout==='labeled',shared=o.shared,optionalTitle=o.title;
  const rows=[];
  if(optionalTitle)rows.push(row(1,cell('A1',optionalTitle)));
  const start=optionalTitle?2:1;
  if(!labeled){
    rows.push(row(start,shared?numeric('A'+start,0,' t="s"')+numeric('B'+start,1,' t="s"')
      :cell('A'+start,'VAT box')+cell('B'+start,'Return amount (£)')+(o.extraAmount?cell('C'+start,'Amount GBP'):'') ));
  }
  const first=labeled?start:start+1;
  for(let box=1;box<=9;box++){
    const d=first+box-1;
    if(o.missingBox===box)continue;
    const number=o.duplicateBox===box?box-1:box,addr=(labeled?'C':'B')+d;
    const a=shared?numeric('A'+d,number+1,' t="s"'):cell('A'+d,labeled?'Box '+number+' – Fictional description':'BOX'+number);
    const n=(o.amounts||fixtureAmounts)[box-1];
    let v=box===o.errorBox?numeric(addr,'#VALUE!',' t="e"'):
      box===o.blankBox?'<c r="'+addr+'"/>':box===o.formulaBox?'<c r="'+addr+'"><f>1+1</f>'+(o.noCache?'':'<v>2</v>')+'</c>':
      box===o.dateBox?numeric(addr,'46270',' s="1"'):box===o.textBox?cell(addr,n):numeric(addr,n);
    if(o.extraAmount)v+=numeric((labeled?'D':'C')+d,n);
    rows.push(row(d,a+(labeled?cell('B'+d,'Source note'):'')+v,box===o.hiddenBox?' hidden="1"':''));
  }
  return header+'<worksheet xmlns="'+NS+'">'+(o.hiddenColumn?'<cols><col min="2" max="2" hidden="1"/></cols>':'')+
    (o.wrongNamespace?'<sheetData xmlns="urn:example:unrelated">':'<sheetData>')+rows.join('')+'</sheetData>'+(o.merge?'<mergeCells><mergeCell ref="B2:C2"/></mergeCells>':'')+'</worksheet>';
}
function parts(o){
  const tuple=[];
  const add=(name,text)=>tuple.push([name,text]);
  const names=o.secondGrid?['UK VAT Return','VAT Return 2']:[o.sheetName||'UK VAT Return'];
  const types=names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
  const macro=o.macro?'application/vnd.ms-excel.sheet.macroEnabled.main+xml':XLSX;
  add('[Content_Types].xml',header+'<Types xmlns="'+TYPES+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+macro+'"/>'+types.join('')+
    (o.shared?'<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>':'')+(o.dateBox?'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>':'')+'</Types>');
  add('_rels/.rels',header+'<Relationships xmlns="'+PACKAGE+'"><Relationship Id="rId1" Type="'+REL+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  add('xl/workbook.xml',header+(o.doctype?'<!DOCTYPE workbook [<!ENTITY fake "x">]>':'')+'<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><sheets>'+names.map((name,i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"'+(i===1&&o.secondHidden?' state="hidden"':'')+'/>').join('')+'</sheets></workbook>');
  add('xl/_rels/workbook.xml.rels',header+'<Relationships xmlns="'+PACKAGE+'">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+REL+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+
    (o.shared?'<Relationship Id="strings" Type="'+REL+'/sharedStrings" Target="sharedStrings.xml"/>':'')+(o.dateBox?'<Relationship Id="styles" Type="'+REL+'/styles" Target="styles.xml"/>':'')+'</Relationships>');
  if(o.shared)add('xl/sharedStrings.xml',header+'<sst xmlns="'+NS+'"><si><r><t>VAT </t></r><r><t>box</t></r></si><si><t>Amount GBP</t></si>'+Array.from({length:9},(_,i)=>'<si><t>Box '+(i+1)+'</t></si>').join('')+'</sst>');
  if(o.dateBox)add('xl/styles.xml',header+'<styleSheet xmlns="'+NS+'"><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>');
  for(let n=1;n<=names.length;n++)add('xl/worksheets/sheet'+n+'.xml',buildSheet(o));
  if(o.external)add('xl/worksheets/_rels/sheet1.xml.rels',header+'<Relationships xmlns="'+PACKAGE+'"><Relationship Id="link" Type="'+REL+'/hyperlink" Target="https://example.com/" TargetMode="External"/></Relationships>');
  if(o.extraPayload)add('custom/payload.xml','<custom>proof</custom>');
  return tuple;
}
function crc(data){
  let value=0xffffffff;
  for(const b of data){
    value^=b;
    for(let bit=0;bit<8;bit++)value=(value>>>1)^(value&1?0xedb88320:0);
  }
  return (value^0xffffffff)>>>0;
}
function block(size){
  const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
  return [bytes,(i,v)=>view.setUint16(i,v,true),(i,v)=>view.setUint32(i,v,true)];
}
function assemble(entries,o,compressed){
  const local=[],central=[];let offset=0,totalCentral=0;
  for(const [path,raw,packed] of entries){
    const name=bytes.encode(path),crc32=crc(raw);
    const size=o.oversized&&path==='xl/worksheets/sheet1.xml'?9*1024*1024:raw.length;
    const flags=0x800|(o.descriptor?8:0),method=compressed?8:0;
    const [l,p16,p32]=block(30+name.length);
    p32(0,0x04034b50);p16(4,20);p16(6,flags);p16(8,method);p16(26,name.length);l.set(name,30);
    if(!o.descriptor){p32(14,crc32);p32(18,packed.length);p32(22,size);}
    const [c,c16,c32]=block(46+name.length);
    c32(0,0x02014b50);c16(4,20);c16(6,20);c16(8,flags);c16(10,method);
    c32(16,crc32);c32(20,packed.length);c32(24,size);c16(28,name.length);c32(42,offset);c.set(name,46);
    let payload=packed;
    if(o.corrupt&&path===(o.corrupt===true?'xl/worksheets/sheet1.xml':o.corrupt)){
      payload=new Uint8Array(packed);payload[Math.min(32,payload.length-1)]^=16;
    }
    local.push(l,payload);central.push(c);
    offset+=l.length+packed.length;totalCentral+=c.length;
    if(o.descriptor){
      const [d,,put]=block(16);put(0,0x08074b50);put(4,crc32);put(8,packed.length);put(12,size);local.push(d);offset+=d.length;
    }
  }
  const [end,e16,e32]=block(22);
  e32(0,0x06054b50);e16(8,entries.length);e16(10,entries.length);e32(12,totalCentral);e32(16,offset);
  return new File([...local,...central,end],o.filename||'Fictional UK VAT Return.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export function makeUKVATFixture(options={}){
  return assemble(parts(options).map(([name,text])=>{const raw=bytes.encode(text);return [name,raw,raw];}),options,false);
}
export async function makeCompressedUKVATFixture(options={}){
  const entries=await Promise.all(parts(options).map(async([name,text])=>{
    const raw=bytes.encode(text),stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const packed=new Uint8Array(await new Response(stream).arrayBuffer());
    return [name,raw,packed];
  }));
  return assemble(entries,options,true);
}
