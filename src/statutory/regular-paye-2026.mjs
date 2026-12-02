// Private candidate: HMRC PAYE routines v24.0, paragraphs 4–11, regular weekly/monthly England codes only.
import {isoDate} from "../../public/platform/jurisdictions.mjs";
const ceil=(a,b)=>(a+b-1n)/b;
const max=(a,b)=>a>b?a:b;
function minor(n){if(!Number.isSafeInteger(n)||n<0||n>99999999999)throw Error("Invalid minor-unit amount");return BigInt(n)}
export function regularPAYECandidate(input){
 const keys=["date","periodsPerYear","period","code","basis","currentPayMinor","payToDateMinor","priorTaxMinor","confirmScope"];
 if(!input||Object.keys(input).sort().join(",")!==keys.sort().join(","))throw Error("Invalid PAYE input");
 isoDate(input.date);if(input.date<"2026-04-06"||input.date>="2027-04-06"||input.confirmScope!==true||![12,52].includes(input.periodsPerYear)||!Number.isInteger(input.period)||input.period<1||input.period>input.periodsPerYear||!["cumulative","WM1"].includes(input.basis))throw Error("Unsupported PAYE period or scope");
 const n=BigInt(input.periodsPerYear),p=minor(input.currentPayMinor),y=minor(input.payToDateMinor),prior=minor(input.priorTaxMinor);
 if(y<p||(input.basis==="WM1"&&(y!==p||prior!==0n))||(input.basis==="cumulative"&&input.period===1&&(y!==p||prior!==0n)))throw Error("Inconsistent pay history");
 const k=input.basis==="WM1"?1n:BigInt(input.period),rates={BR:20n,D0:40n,D1:45n,NT:0n};
 let due,free=0n,taxable=y;
 if(typeof input.code!=="string")throw Error("Invalid tax code");
 if(Object.hasOwn(rates,input.code))due=(y/100n)*rates[input.code];
 else{
 const match=/^(?:([0-9]{1,6})[LMTN]|K([1-9][0-9]{0,5}))$/.exec(input.code);if(!match)throw Error("Unsupported code");
 const value=BigInt(match[1]??match[2]);if(value===0n&&input.code!=="0T")throw Error("Unsupported zero allowance code");
 if(value>0n){const q=(value-1n)/500n,rem=(value-1n)%500n+1n;free=(q*ceil(500000n,n)+ceil(rem*1000n+900n,n))*k;}
 taxable=max(0n,match[2]?y+free:y-free);const t=taxable/100n*100n;
 // Use four decimal places of pounds for accrued thresholds; round final liability down to a penny.
 const b1=377000000n*k/n,b2=1251400000n*k/n;
 const u=taxable*100n,rounded=t*100n;
 const threshold1=ceil(b1,10000n)*10000n,threshold2=ceil(b2,10000n)*10000n;
 if(u<=threshold1)due=rounded*20n/10000n;
 else if(u<=threshold2)due=(rounded*40n-b1*20n)/10000n;
 else due=(rounded*45n-b1*20n-b2*5n)/10000n;
 }
 const delta=due-prior,limit=p/2n,net=delta>limit?limit:delta;
 return {status:"draft-unreviewed",taxToDateMinor:(prior+net).toString(),deductionMinor:net.toString(),uncappedLiabilityMinor:due.toString(),allowanceAdjustmentMinor:free.toString(),taxableBeforeRoundingMinor:taxable.toString(),limitApplied:delta>limit,limitations:["Regular weekly/monthly England pay; no benefits in kind, irregular pay, week 53, regional codes, prior employment transfers, or alternative manual-table rounding. Period and prior net tax supplied by caller."]};
}
