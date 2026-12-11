// Invented identifiers and amounts for manual and automated checks, not taxpayer records.
export const exampleColumns=['Supplier GSTIN','Document type','Document number','Document date','Document value','Taxable value','IGST','CGST','SGST','Cess','Recipient GSTIN','Reporting period'];
const recipient='27ZZZZZ0000Z1Z0',supplier='29ZZZZZ1111Z1Z0';
export function gstExample(mode){
 const rows=[['0007',100,118],['A-9',200,236],['0080',300,354],['DUP',50,59],['DUP',50,59]];
 const inv=([inum,txval,val])=>({inum,dt:'01-10-2026',val,typ:'R',items:[{txval,igst:txval*18/100,cgst:0,sgst:0,cess:0}]});
 const docdata=b2b=>({b2b:[{ctin:supplier,inv:b2b.map(inv)}],cdnr:[{ctin:supplier,nt:[{ntnum:'CN-1',typ:'C',dt:'05-10-2026',val:118,txval:100,igst:18}]}]});
 const statement=(list)=>JSON.stringify({data:{gstin:recipient,rtnprd:'102026',docdata:docdata(list)}});
 const line=(number,type,date,gross,taxable)=>[supplier,type,number,date,gross,taxable,taxable*18/100,0,0,0,recipient,'102026'].join(',');
 const books=[exampleColumns.join(','),line('0007','INV','2026-10-01',118,100),line('A-9','INV','2026-10-01',235,200),line('NEW','INV','2026-10-01',118,100),line('DUP','INV','2026-10-01',59,50),line('CN-1','CRN','2026-10-05',118,100)].join('\n');
 return {recipient,period:'2026-10',headers:exampleColumns,
   a:new File([statement(rows)],'example-gstr-2b.json',{type:'application/json'}),
   b:mode==='revision'?new File([statement([rows[0],['A-9',200,235],rows[3],rows[4],['NEW',100,118]])],'example-revised-gstr-2b.json',{type:'application/json'}):new File([books],'example-purchase-register.csv',{type:'text/csv'})};
}
