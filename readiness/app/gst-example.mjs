import {D365,D365_FIELDS} from './gst-preset.mjs';

// Invented identifiers and amounts for manual and automated checks, not taxpayer records.
export const exampleColumns=['Supplier GSTIN','Document type','Document number','Document date','Document value','Taxable value','IGST','CGST','SGST','Cess','Recipient GSTIN','Reporting period'];
const recipient='27ZZZZZ0000Z1Z0',supplier='29ZZZZZ1111Z1Z0';
export function gstExample(mode,preset=''){
 const rows=[['0007',100,118],['A-9',200,236],['0080',300,354],['DUP',50,59],['DUP',50,59]];
 const inv=([inum,txval,val])=>({inum,dt:'01-10-2026',val,typ:'R',items:[{txval,igst:txval*18/100,cgst:0,sgst:0,cess:0}]});
 const d=mode==='books'&&preset===D365;
 const docdata=b2b=>({b2b:[{ctin:supplier,inv:b2b.map(inv)}],cdnr:d?[]:[{ctin:supplier,nt:[{ntnum:'CN-1',typ:'C',dt:'05-10-2026',val:118,txval:100,igst:18}]}]});
 const statement=(list)=>JSON.stringify({data:{gstin:recipient,rtnprd:'102026',docdata:docdata(list)}});
 const line=(number,type,date,gross,taxable)=>[supplier,type,number,date,gross,taxable,taxable*18/100,0,0,0,recipient,'102026'].join(',');
 const books=[exampleColumns.join(','),line('0007','INV','2026-10-01',118,100),line('A-9','INV','2026-10-01',235,200),line('NEW','INV','2026-10-01',118,100),line('DUP','INV','2026-10-01',59,50),line('CN-1','CRN','2026-10-05',118,100)].join('\n');
 const dynamicsHeader=[D365_FIELDS.supplier+' *','Trade/Legal name',...Object.values(D365_FIELDS).slice(1).map(k=>k+(k==='Taxable value'||k==='Total tax'?' (₹) *':' *'))];
 const dynamicsRow=(id,n,tax=18)=>[supplier,'Example Supplier','B2B','Invoice',id,'01/10/2026',n,tax,tax,0,0,0].join(',');
 const dynamicsBooks=[['GSTIN of recipient *',recipient,'','Financial year *','2026-27'].join(','),
   ['Tax period *','October'].join(','),dynamicsHeader.join(','),dynamicsRow('0007',100),dynamicsRow('A-9',200,35),dynamicsRow('NEW',100),dynamicsRow('DUP',50,9)].join('\n');
 return {recipient,period:'2026-10',headers:exampleColumns,
   a:new File([statement(rows)],'example-gstr-2b.json',{type:'application/json'}),
   b:mode==='revision'?new File([statement([rows[0],['A-9',200,235],rows[3],rows[4],['NEW',100,118]])],'example-revised-gstr-2b.json',{type:'application/json'}):new File([d?dynamicsBooks:books],d?'example-dynamics-purchase-register.csv':'example-purchase-register.csv',{type:'text/csv'})};
}
