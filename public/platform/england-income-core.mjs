// Shared draft statutory arithmetic. No public release authorization.
const pound=n=>BigInt(n)*100n;
const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b;
function band(base,lo,hi,rate){const slice=max(0n,min(base,hi)-lo);return {taxableMinor:slice.toString(),ratePercent:rate,numerator:slice*BigInt(rate)}}
function roundHalfDown(n){return (n+49n)/100n}
// HMRC payroll fixtures disregard digits beyond the third decimal pound before penny rounding.
function payrollNI(bs){const tenthsOfPenny=bs.reduce((s,b)=>s+b.numerator,0n)/10n;return (tenthsOfPenny+4n)/10n}
function asMoney(x){return {currency:"GBP",minor:x.toString()}}
function bands(base,thresholds,rates){const result=[];let lo=0n;for(let i=0;i<rates.length;i++){const hi=thresholds[i]??base;result.push(band(base,lo,hi,rates[i]));lo=hi}return result}
function total(bs){return roundHalfDown(bs.reduce((s,b)=>s+b.numerator,0n))}
function explain(bs){return bs.map(({taxableMinor,ratePercent,numerator})=>({taxableMinor,ratePercent,unroundedTaxNumerator:numerator.toString(),denominator:100}))}

export function annualIncomeTaxMinor(gross){if(typeof gross!=="bigint"||gross<0n)throw Error("Invalid gross income");const allowance=max(0n,pound(12570)-max(0n,gross-pound(100000))/2n),taxable=max(0n,gross-allowance);const bs=bands(taxable,[pound(37700),pound(125140)],[20,40,45]);return {allowance,taxable,incomeTax:total(bs),bands:explain(bs)};}
