// Draft 2026–27 directors NIC, fixed category A or M; standard annual and weekly alternative method.
import {isoDate} from "../../public/platform/jurisdictions.mjs";
import {regularNICCandidate} from "./regular-nic-2026.mjs";
const ceil=(a,b)=>(a+b-1n)/b,max=(a,b)=>a>b?a:b,min=(a,b)=>a<b?a:b;
const round=n=>(n/1000n+4n)/10n;
const amount=n=>{if(!Number.isSafeInteger(n)||n<0||n>99999999999)throw Error("Invalid director pay or contributions");return BigInt(n)};
export function directorNICCandidate(input){
 const keys=["date","category","appointmentWeek","payWeek","method","finalPay","payMinor","earningsToDateMinor","employeePaidMinor","employerPaidMinor","confirmScope"];
 if(!input||Object.keys(input).sort().join(",")!==keys.sort().join(","))throw Error("Invalid director input");
 isoDate(input.date);const {category,appointmentWeek,payWeek,method,finalPay}=input;
 if(input.date<"2026-04-06"||input.date>="2027-04-06"||input.confirmScope!==true||!["A","M"].includes(category)||!Number.isInteger(appointmentWeek)||appointmentWeek<1||appointmentWeek>52||!Number.isInteger(payWeek)||payWeek<appointmentWeek||payWeek>52||!["annual","weekly-alternative"].includes(method)||typeof finalPay!=="boolean"||(method==="weekly-alternative"&&payWeek===52&&!finalPay))throw Error("Unsupported director scope");
 const pay=amount(input.payMinor),earnings=amount(input.earningsToDateMinor),paidE=amount(input.employeePaidMinor),paidS=amount(input.employerPaidMinor);
 if(pay>earnings||(payWeek===appointmentWeek&&(pay!==earnings||paidE!==0n||paidS!==0n)))throw Error("Inconsistent earnings history");
 if(method==="weekly-alternative"&&!finalPay){const v=regularNICCandidate({date:input.date,period:"weekly",category,payMinor:input.payMinor,confirmScope:true});return {status:"draft-unreviewed",method,employeeMinor:v.employeeMinor,employerMinor:v.employerMinor,annualReconciliation:false};}
 const weeks=BigInt(53-appointmentWeek),threshold=n=>ceil(BigInt(n)*weeks,52n)*100n;
 const pt=threshold(12570),uel=threshold(50270),st=category==="M"?uel:threshold(5000);
 const e=round(max(0n,min(earnings,uel)-pt)*800n)+round(max(0n,earnings-uel)*200n),s=round(max(0n,earnings-st)*1500n);
 return {status:"draft-unreviewed",method,employeeMinor:(e-paidE).toString(),employerMinor:(s-paidS).toString(),employeeToDateMinor:e.toString(),employerToDateMinor:s.toString(),annualReconciliation:method==="weekly-alternative",thresholds:{primaryMinor:pt.toString(),upperMinor:uel.toString(),secondaryMinor:st.toString()},limitations:["Fixed category A or M throughout, independently confirmed appointment week and cumulative amounts, no prior employment transfer, reappointment, multiple directorships, irregular alternative payments or week 53. Negative delta is a reconciliation, not an automatic refund instruction."]};
}
