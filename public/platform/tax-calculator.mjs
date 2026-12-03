// Development-only rule snapshot. Never use as an approved public release.
export const rule = Object.freeze({
  jurisdiction:"GB-ENG", year:"2026-27", effectiveFrom:"2026-04-06", effectiveThrough:"2027-04-05",
  currency:"GBP", status:"draft", checkedOn:"2026-12-03",
  source:"https://www.gov.uk/income-tax-rates",
  allowance:1257000n, taperStart:10000000n,
  bands:Object.freeze([Object.freeze({ceiling:3770000n,rate:20n}),Object.freeze({ceiling:12514000n,rate:40n}),Object.freeze({ceiling:null,rate:45n})])
});
const max=100000000000n;
const minimum=(a,b)=>a<b?a:b;
const positive=n=>n>0n?n:0n;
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
  if(jurisdiction!==rule.jurisdiction||year!==rule.year)throw new Error("This tax scope is not available.");
  if(period!=="annual"&&period!=="monthly")throw new Error("Choose a valid income period.");
  if(typeof income!=="bigint"||income<0n||income>max)throw new Error("Invalid income.");
  const gross=income*(period==="monthly"?12n:1n);
  if(gross>max)throw new Error("Annual income exceeds the supported range.");
  const allowance=positive(rule.allowance-positive(gross-rule.taperStart)/2n);
  const taxable=positive(gross-allowance);
  let lower=0n,weighted=0n;
  const breakdown=[];
  for(const band of rule.bands){
    const upper=band.ceiling===null?taxable:minimum(taxable,band.ceiling);
    const amount=positive(upper-lower);
    const tax=(amount*band.rate+50n)/100n;
    weighted+=amount*band.rate;
    if(amount>0n)breakdown.push({rate:band.rate,amount,tax});
    if(upper>=taxable)break;
    lower=upper;
  }
  const tax=(weighted+50n)/100n;
  const afterTax=gross-tax;
  return {gross,allowance:minimum(allowance,gross),taxable,tax,afterTax,monthlyAfterTax:(afterTax+6n)/12n,effectiveRateHundredths:gross===0n?0n:(tax*10000n+gross/2n)/gross,breakdown};
}
