// Fictional file pairs for a local demo of each review. No taxpayer data.
import {PACKS,columnsFor} from './country-packs.mjs';
export function countryExample(id){
 const p=PACKS[id], entity='Example business',period='2026-Q3';
 const samples={
   uk:[['200.05','0','200.05','80.00','120.05','1000','400','0','0'],['200.05','0','200.05','79.99','120.06','1000','400','0','0']],
   uae:[['600.25','210.10','390.15'],['600.25','209.10','391.15']],
   au:[['10000','845','190'],['10000','844','190']],
   fr:[['F-101,invoice','F-102,invoice','F-103,invoice','F-104,credit note'],
       ['F-101,invoice,Déposée','F-102,invoice,Rejetée','F-104,credit note,Refusée','F-900,invoice,En attente']],
   us:[['OR-1-L1,sale,CA,110,8.25,marketplace','OR-2-L1,sale,CA,50,4.00,marketplace','OR-3-L2,refund,CA,-25,-2,marketplace','DIRECT-4,sale,CA,70,5.25,direct'],
       ['OR-1-L1,sale,CA,110,8.25','OR-2-L1,sale,CA,50,4.01','OR-3-L2,refund,CA,-25,-2']]
 };
 const pair=['a','b'].map((side,i)=>{
   const data=p.boxes?Object.keys(p.boxes).map((key,j)=>[key,samples[id][i][j]].join(',')):samples[id][i];
   return new File([[columnsFor(p,side).join(','),...data].join('\n')],'fictional-'+id+'-'+side+'.csv',{type:'text/csv'});
 });
 return {a:pair[0],b:pair[1],options:{pack:id,entity,period,...Object.fromEntries((p.scopeFields||[]).map(f=>[f.option,f.choices[0][0]])),confirmed:true}};
}
