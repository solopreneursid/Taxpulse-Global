import {isoDate} from "./jurisdictions.mjs";
const freeze=o=>{if(o&&typeof o==="object"&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
export const baseline=freeze([{"id":"gb-england-pit-2023-v1","version":1,"start":"2023-04-06","end":"2024-04-06","status":"draft","source":"https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past","allowance":12570,"taperStart":100000,"taperDivisor":2,"bounds":[37700,125140],"rates":[20,40,45]},{"id":"gb-england-pit-2024-v1","version":1,"start":"2024-04-06","end":"2025-04-06","status":"draft","source":"https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past","allowance":12570,"taperStart":100000,"taperDivisor":2,"bounds":[37700,125140],"rates":[20,40,45]},{"id":"gb-england-pit-2025-v1","version":1,"start":"2025-04-06","end":"2026-04-06","status":"draft","source":"https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past","allowance":12570,"taperStart":100000,"taperDivisor":2,"bounds":[37700,125140],"rates":[20,40,45]},{id:"gb-england-pit-2026-v1",version:1,start:"2026-04-06",end:"2027-04-06",status:"draft",source:"https://www.gov.uk/income-tax-rates",allowance:12570,taperStart:100000,taperDivisor:2,bounds:[37700,125140],rates:[20,40,45]}]);
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validateEnglandRules(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>100)throw Error("Invalid England registry");
 const seen=new Set();let previous=null;
 for(const r of rows){
  if(!r||Object.keys(r).sort().join(",")!==["id","version","start","end","status","source","allowance","taperStart","taperDivisor","bounds","rates"].sort().join(",")||!/^gb-england-pit-\d{4}-v[1-9]\d*$/.test(r.id)||seen.has(r.id)||!integer(r.version,1,10000)||r.id!=="gb-england-pit-"+r.start.slice(0,4)+"-v"+r.version||r.status!=="draft"||!["https://www.gov.uk/income-tax-rates","https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past"].includes(r.source))throw Error("Invalid rule identity");
  isoDate(r.start);isoDate(r.end);const y=Number(r.start.slice(0,4));if(r.start!==y+"-04-06"||r.end!==(y+1)+"-04-06"||previous&&r.start<previous)throw Error("Unsupported or overlapping period");
  if(!integer(r.allowance,1,1e9)||!integer(r.taperStart,r.allowance,1e9)||r.taperDivisor!==2||!Array.isArray(r.bounds)||r.bounds.length!==2||!integer(r.bounds[0],1,1e9)||!integer(r.bounds[1],r.bounds[0]+1,1e9)||r.bounds[1]!==r.taperStart+2*r.allowance||!Array.isArray(r.rates)||r.rates.length!==3||!r.rates.every((v,i)=>integer(v,i?r.rates[i-1]:0,100)))throw Error("Unsupported tax parameters");
  seen.add(r.id);previous=r.end;
 }
 return rows;
}
export function resolveEnglandRule(date,rows=baseline){isoDate(date);validateEnglandRules(rows);const matches=rows.filter(r=>r.start<=date&&date<r.end);if(matches.length!==1)throw Error("Unsupported tax year");return matches[0];}
