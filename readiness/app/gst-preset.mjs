import {csvRecords,inspectCsv} from './bulk-csv.mjs';

export const D365='dynamics-365-pr-b2b';
export const D365_LABEL='Dynamics 365 Purchase Register (B2B CSV)';
export const D365_FIELDS={
 supplier:'GSTIN of supplier',inward:'Type of inward supplies',type:'Document type',
 number:'Document number',date:'Document date',taxable:'Taxable value',total:'Total tax',
 igst:'Integrated tax',cgst:'Central tax',sgst:'State/UT tax',cess:'Cess'
};
const labels={...D365_FIELDS,recipient:'Recipient GSTIN',period:'Reporting period'};
const names={
 ...Object.fromEntries(Object.entries(D365_FIELDS).map(([k,v])=>[k,[v]])),
 sgst:['State/UT tax','State/UTGST','State/UT GST tax'],
 recipient:['GSTIN of recipient','Recipient GSTIN'],period:['Reporting period','Return period']
};
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\binr\b/g,'').replace(/[^a-z0-9]/g,'');
const exact=(header,k)=>names[k].map(normalize).includes(normalize(header));
function possibleHeader(values){
 // The exact supplier + document identity shape makes metadata rows ineligible.
 return ['supplier','number','type'].every(k=>values.some(x=>exact(x,k)));
}
function mapHeaders(values){
 const headers=values.map(x=>x.trim()),map={};
 if(headers.length<10||headers.some(x=>x.length>180||/[\x00-\x1f\x7f]/.test(x)))throw Error('The Dynamics 365 column header is invalid.');
 const populated=headers.filter(Boolean).map(normalize);
 if(new Set(populated).size!==populated.length)throw Error('The Dynamics 365 header contains duplicate column names.');
 for(const k of Object.keys(labels)){
   const indexes=headers.flatMap((x,i)=>exact(x,k)?[i]:[]);
   if(indexes.length>1||(!indexes.length&&k in D365_FIELDS))throw Error('The Dynamics 365 export needs exactly one '+labels[k]+' column. Use the manual mapper for a different layout.');
   if(indexes.length)map[k]=indexes[0];
 }
 return {headers,map};
}
const metaLabels=new Map([
 ['gstinofrecipient','recipient'],['recipientgstin','recipient'],['financialyear','fy'],
 ['taxperiod','period'],['reportingperiod','period'],['returnperiod','period']
]);
function addMetadata(metadata,values){
 for(let j=0;j<values.length;j++){
   const [label,...tail]=values[j].trim().split(':');
   const field=metaLabels.get(normalize(label));
   if(!field)continue;
   const sameCell=tail.join(':').trim(),next=values[j+1]?.trim()??'';
   const skip=(v)=>!v||v===':';
   let v=sameCell;
   if(!v){
     let k=j+1;
     while(k<values.length&&skip(values[k]?.trim()))k++;
     v=values[k]?.trim()??'';
   }
   if(!v||metaLabels.has(normalize(v)))throw Error('The Dynamics export contains an empty '+label.trim()+' value.');
   if(metadata[field]&&metadata[field].toLowerCase()!==v.toLowerCase())throw Error('The Dynamics export contains conflicting '+label.trim()+' values.');
   metadata[field]=v;
   if(!sameCell&&v===next)j++;
 }
}
const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
export function d365Period(metadata){
 const raw=metadata.period?.trim().toLowerCase();
 if(!raw){
   if(metadata.fy)throw Error('The Dynamics export has a financial year but no tax period.');
   return null;
 }
 const fy=/^(20\d{2})\s*[-–/]\s*((?:20)?\d{2})$/.exec(metadata.fy||'');
 if(metadata.fy&&(!fy||Number(fy[2].slice(-2))!==(Number(fy[1])+1)%100))throw Error('Invalid Dynamics financial year.');
 const explicit=/^(20\d{2})-(0[1-9]|1[0-2])$/.exec(raw)||/^(0[1-9]|1[0-2])(20\d{2})$/.exec(raw);
 if(explicit){
   const [year,month]=raw.includes('-')?[explicit[1],explicit[2]]:[explicit[2],explicit[1]];
   if(fy&&Number(year)-(Number(month)<4?1:0)!==Number(fy[1]))throw Error('The Dynamics tax month conflicts with the financial year.');
   return year+'-'+month;
 }
 const index=months.findIndex(m=>raw===m||raw===m.slice(0,3));
 if(index<0||!fy)throw Error('The Dynamics export needs an unambiguous tax month and financial year (for example, October and 2026-27).');
 return String(Number(fy[1])+(index<3?1:0))+'-'+String(index+1).padStart(2,'0');
}
// Used for inspection and the actual import; do not apply assumptions that the UI has not confirmed.
export async function* dynamicsRows(file,opts){
 const metadata=Object.create(null);
 let header=false;
 for await(const row of csvRecords(file,opts)){
   if(!header){
     if(row.line>20)throw Error('No Dynamics 365 table header was found in the first 20 lines.');
     if(!possibleHeader(row.values)){addMetadata(metadata,row.values);continue;}
     const m=mapHeaders(row.values);header=true;
     yield {type:'header',...m,metadata,period:d365Period(metadata),line:row.line};
   }else yield {type:'row',...row};
 }
 if(!header)throw Error('No Dynamics 365 Purchase Register header was found. Choose the exported register CSV or use the manual mapper.');
}
export async function inspectGSTBooks(file,opts){
 if(opts.preset!==D365)return {headers:await inspectCsv(file,opts),preset:'',
   line:1};
 for await(const row of dynamicsRows(file,opts))return {headers:row.headers,map:row.map,metadata:row.metadata,line:row.line,preset:D365};
}
