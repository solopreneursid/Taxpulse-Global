// Fictional file pairs for a local demo of each review. No taxpayer data.
import {REVIEW_PACKS as PACKS,columnsFor} from './country-packs.mjs';
export function countryExample(id){
 const p=PACKS[id], entity='Example business',period='2026-Q3';
 const samples={
   uk:[['200.05','0','200.05','80.00','120.05','1000','400','0','0'],['200.05','0','200.05','79.99','120.06','1000','400','0','0']],
   uae:[['600.25','210.10','390.15'],['600.25','209.10','391.15']],
   au:[['10000','845','190'],['10000','844','190']],
   fr:[['F-101,invoice','F-102,invoice','F-103,invoice','F-104,credit note'],
       ['F-101,invoice,Déposée','F-102,invoice,Rejetée','F-104,credit note,Refusée','F-900,invoice,En attente']],
   us:[['OR-1-L1,sale,CA,110,8.25,marketplace','OR-2-L1,sale,CA,50,4.00,marketplace','OR-3-L2,refund,CA,-25,-2,marketplace','DIRECT-4,sale,CA,70,5.25,direct'],
       ['OR-1-L1,sale,CA,110,8.25','OR-2-L1,sale,CA,50,4.01','OR-3-L2,refund,CA,-25,-2']],
   'us-tx':[['TX-201-L1,sale,TX,100,8.00,marketplace','TX-202-L1,refund,TX,-15,-1.20,marketplace','TX-DIRECT-1,sale,TX,12,0.96,direct'],
      ['TX-201-L1,sale,TX,100,8.02','TX-202-L1,refund,TX,-15,-1.20']],
   'us-ny':[['NY-301-L1,sale,NY,80,7.10,marketplace','NY-302-L1,sale,NY,30,2.66,marketplace','NY-DIRECT-1,sale,NY,120,10.65,direct'],
      ['NY-301-L1,sale,NY,80,7.10','NY-DIRECT-1,sale,NY,120,10.65']],
   'us-fl':[['FL-401-L1,sale,FL,60,4.20,marketplace','FL-401-L1,refund,FL,-20,-1.40,marketplace','FL-DIRECT-1,sale,FL,50,3.50,direct'],
      ['FL-401-L1,sale,FL,60,4.20','FL-401-L1,refund,FL,-20,-1.39']]
 };
 const pair=['a','b'].map((side,i)=>{
   const data=p.boxes?Object.keys(p.boxes).map((key,j)=>[key,samples[id][i][j]].join(',')):samples[id][i];
   return new File([[columnsFor(p,side).join(','),...data].join('\n')],'fictional-'+id+'-'+side+'.csv',{type:'text/csv'});
 });
 return {a:pair[0],b:pair[1],options:{pack:id,entity,period,...Object.fromEntries((p.scopeFields||[]).map(f=>[f.option,f.choices[0][0]])),confirmed:true}};
}
