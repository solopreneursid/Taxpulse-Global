// Private draft: regular non-director Class 1 NIC, exact percentage, confirmed category.
import {isoDate} from "../../public/platform/jurisdictions.mjs";
const thresholds=Object.freeze({weekly:[24200,9600,96700,48100],fortnightly:[48400,19300,193400,96200],"four-weekly":[96700,38500,386700,192400],monthly:[104800,41700,418900,208300]});
const primary=Object.freeze({A:800,B:185,C:0,H:800,J:200,M:800,V:800,Z:200,D:200,E:185,F:800,I:185,K:0,L:200,N:800,S:0});
const max=(a,b)=>a>b?a:b,min=(a,b)=>a<b?a:b;
// Basis-point numerator is in 1/10000 penny units. Truncate at tenths of a penny; round half down per band.
const round=n=>(n/1000n+4n)/10n;
export function regularNICCandidate(input){
 const keys=["date","period","category","payMinor","confirmScope"];
 if(!input||Object.keys(input).sort().join(",")!==keys.sort().join(","))throw Error("Invalid NIC input");
 isoDate(input.date);
 if(input.date<"2026-04-06"||input.date>="2027-04-06"||input.confirmScope!==true||typeof input.period!=="string"||typeof input.category!=="string"||!Object.hasOwn(thresholds,input.period)||!Object.hasOwn(primary,input.category)||!Number.isSafeInteger(input.payMinor)||input.payMinor<0||input.payMinor>99999999999)throw Error("Unsupported NIC scope");
 const [pt,st,uel,zone]=thresholds[input.period].map(BigInt),pay=BigInt(input.payMinor),cat=input.category,main=max(0n,min(pay,uel)-pt),additional=max(0n,pay-uel),secondaryThreshold="HMVZ".includes(cat)?uel:"DEFIKLNS".includes(cat)?zone:st,secondary=max(0n,pay-secondaryThreshold);
 const mainDue=round(main*BigInt(primary[cat])),additionalDue=round(additional*("CKS".includes(cat)?0n:200n)),employerDue=round(secondary*1500n);
 return {status:"draft-unreviewed",rule:"gb-class1-regular-2026-27",version:2,currency:"GBP",employeeMinor:(mainDue+additionalDue).toString(),employerMinor:employerDue.toString(),breakdown:{mainEarningsMinor:main.toString(),additionalEarningsMinor:additional.toString(),secondaryEarningsMinor:secondary.toString(),mainRateBasisPoints:primary[cat],additionalRateBasisPoints:"CKS".includes(cat)?0:200,employerRateBasisPoints:1500,mainContributionMinor:mainDue.toString(),additionalContributionMinor:additionalDue.toString()},limitations:["Confirmed category eligibility only. Regular single employment, exact percentage method; no directors, aggregation, relief eligibility determination, Employment Allowance or reporting fields. Zone eligibility must be independently confirmed."]};
}
