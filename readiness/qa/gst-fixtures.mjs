// Entirely invented data. Expectations were calculated from the ledger entries,
// not from the parser or the generated report. Shared by Node and browser QA.
export const recipient='27ZZZZZ0000Z1Z0';
export const supplier='29ZZZZZ1111Z1Z0';
export const period='2026-10';
const other='24ZZZZZ1111Z1Z0';
export const headers=['Supplier GSTIN','Document type','Document number','Document date','Document value','Taxable value','IGST','CGST','SGST','Cess','Recipient GSTIN','Reporting period'];
export const mapping=Object.fromEntries(['supplier','type','number','date','gross','taxable','igst','cgst','sgst','cess','recipient','period'].map((k,i)=>[k,headers[i]]));
const portalFile=(docdata,name)=>new File([JSON.stringify({gstin:recipient,rtnprd:'102026',docdata})],name);
const csvFile=(rows,name)=>new File([[headers.join(','),...rows].join('\r\n')],name);
const row=(gstin,type,id,gross,taxable,igst=0,cgst=0,sgst=0,cess=0)=>[gstin,type,id,'2026-10-01',gross,taxable,igst,cgst,sgst,cess,recipient,'102026'].join(',');
const inv=(inum,val,txval,igst,updates={})=>({inum,typ:'R',dt:'01-10-2026',val,txval,igst,...updates});

export function ledgerFixture(){
 const invoice={inum:'0007',typ:'R',dt:'01-10-2026',val:'131.050003',items:[
   {txval:'40.000001',iamt:'10.00',csamt:'2.05'},{txval:'60.000002',igst:'15.00',cess:'4.00'}]};
 const amendment=inv('ADJ-1',51.92,44,7.92,{oinum:'SEP-7',oidt:'01-09-2026'});
 const evidence={
   b2b:[{ctin:supplier,inv:[invoice,inv('QA-DUP',23.6,20,3.6),inv('QA-DUP',0,'unreadable',0),inv('QA-PORTAL',11.8,10,1.8)]},
     {ctin:other,inv:[inv('0007',118,100,18)]}],
   cdnr:[{ctin:supplier,nt:[{ntnum:'CN-1',typ:'C',dt:'01-10-2026',val:-118,txval:-100,iamt:-18},
     {ntnum:'DN-1',typ:'D',dt:'01-10-2026',val:59,txval:50,camt:4.5,samt:4.5}]}],
   b2ba:[{ctin:supplier,inv:[amendment]}],
   isd:[{outside:'Scope only; not part of the control totals'}]
 };
 return {
   a:portalFile(evidence,'QA-PRIVATE-MARKER-statement.json'),
   b:csvFile([
    row(supplier,'INV','0007','131.050003','100.000003',25,0,0,'6.05'),
    row(other,'INV','0007',118,100,18),
    row(supplier,'CRN','CN-1',-118,-100,-18),
    row(supplier,'DBN','DN-1',59,50,0,9,0),
    row(supplier,'INV','QA-DUP',23.6,20,3.6),
    row(supplier,'INV','QA-BOOK',35.4,30,5.4),
    row(supplier,'INV','QA-BAD',0,'not-a-number')
   ],'QA-PRIVATE-MARKER-register.csv'),
   c:portalFile({...evidence,b2ba:[{ctin:supplier,inv:[{...amendment,oinum:'SEP-8',val:53.10,igst:9.10}]}]},'QA-PRIVATE-MARKER-revised.json')
 };
}
export function capacityFixture(){
 // Exercise both ceilings simultaneously. Use benign extra document metadata
 // and an ignored CSV note column to approach the byte limit with valid rows.
 const count=50_000, statements=[],csv=[[...headers,'Export note'].join(',')];
 const moreJson='j'.repeat(378),moreCsv='c'.repeat(415);
 for(let i=1;i<=count;i++){
   const number='QA-SCALE-'+String(i).padStart(5,'0');
   statements.push({...inv(number,118,100,18),memo:moreJson});
   csv.push(row(supplier,'INV',number,i%100===0?117:118,100,18)+','+moreCsv);
 }
 return {a:portalFile({b2b:[{ctin:supplier,inv:statements}]},'QA-50k-statement.json'),
   b:new File([csv.join('\n')],'QA-50k-register.csv')};
}
