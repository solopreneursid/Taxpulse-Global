import {annualIncomeTaxMinor} from "./england-income-core.mjs";
import {regularNICCandidate} from "./england-regular-nic.mjs";
// Development-only rule snapshot. Never use as an approved public release.
export const rule = Object.freeze({
  jurisdiction:"GB-ENG", year:"2026-27", effectiveFrom:"2026-04-06", effectiveThrough:"2027-04-05",
  currency:"GBP", status:"draft", checkedOn:"2026-12-03",
  source:"https://www.gov.uk/income-tax-rates"
});
const max=100000000000n;
const minimum=(a,b)=>a<b?a:b;
export function parseIncome(raw){
  if(typeof raw!=="string")throw new Error("Enter a valid income.");
  const s=raw.trim();
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s)||s.length>18)throw new Error("Enter a non-negative amount with up to two decimal places.");
  const [whole,fraction=""]=s.replaceAll(",","").split(".");
  const value=BigInt(whole)*100n+BigInt(fraction.padEnd(2,"0"));
  if(value>max)throw new Error("Income exceeds the supported range.");
  return value;
}
export function calculateIncomeTax({jurisdiction,year,period,income}){
 if(jurisdiction!==rule.jurisdiction||year!==rule.year)throw Error("This tax scope is not available.");
 if(period!=="annual"&&period!=="monthly")throw Error("Choose a valid income period.");
 if(typeof income!=="bigint"||income<0n||income>max)throw Error("Invalid income.");
 const gross=income*(period==="monthly"?12n:1n);
 if(gross>max)throw Error("Annual income exceeds the supported range.");
 const r=annualIncomeTaxMinor(gross,rule.effectiveFrom),tax=r.incomeTax,afterTax=gross-tax;
 const breakdown=r.bands.filter(b=>BigInt(b.taxableMinor)>0n).map(b=>({rate:BigInt(b.ratePercent),amount:BigInt(b.taxableMinor),tax:(BigInt(b.unroundedTaxNumerator)+49n)/100n}));
 let employeeNI=0n,employerNI=0n;
 // Allocate annual salary into 12 monthly payments differing by at most one penny.
 for(let month=0n;month<12n;month++){
  const pay=gross/12n+(month<gross%12n?1n:0n);
  const ni=regularNICCandidate({date:rule.effectiveFrom,period:"monthly",category:"A",payMinor:Number(pay),confirmScope:true});
  employeeNI+=BigInt(ni.employeeMinor);employerNI+=BigInt(ni.employerMinor);
 }
 const net=afterTax-employeeNI;
 return {gross,allowance:minimum(r.allowance,gross),taxable:r.taxable,tax,afterTax,monthlyAfterTax:(afterTax+6n)/12n,effectiveRateHundredths:gross===0n?0n:(tax*10000n+gross/2n)/gross,breakdown,employeeNI,employerNI,net,monthlyNet:(net+6n)/12n};
}
